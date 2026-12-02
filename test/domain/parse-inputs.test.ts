import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseRequest, parseSuppliers } from "@/domain/parse-inputs";

const data = (file: string) => readFileSync(new URL(`../../data/${file}`, import.meta.url), "utf8");

describe("parseRequest", () => {
  const items = parseRequest(data("solicitud_compra.csv"));

  it("reads the four requested items", () => {
    expect(items).toHaveLength(4);
    expect(items[0]).toEqual({
      id: "SOL-001",
      product: "Papel bond A4",
      spec: "75 g/m², paquete de 500 hojas",
      quantity: 200,
      unit: "paquete",
    });
    expect(items[1]).toMatchObject({
      spec: "Punta gruesa, borrable en seco, colores surtidos",
      quantity: 120,
      unit: "unidad",
    });
    expect(items[3]).toMatchObject({ id: "SOL-004", quantity: 50, unit: "kg" });
  });

  it("rejects an unknown unit and names the row", () => {
    const csv = "codigo,producto,especificacion,cantidad,unidad\nSOL-009,Lejía,Galón,4,litro\n";
    expect(() => parseRequest(csv)).toThrow(/SOL-009/);
  });
});

describe("parseSuppliers", () => {
  it("reads the three suppliers with delivery in hours", () => {
    const suppliers = parseSuppliers(data("proveedores.csv"));
    expect(suppliers).toHaveLength(3);
    expect(suppliers[1]).toEqual({
      id: "B",
      name: "Comercial Lima Norte E.I.R.L.",
      contact: "Lucía Paredes",
      email: "cotizaciones@comercial-limanorte.example.com",
      deliveryHours: 24,
      paymentTerms: "Contado",
    });
    expect(suppliers.map((s) => s.deliveryHours)).toEqual([72, 24, 48]);
  });

  const header = "id,razon_social,contacto,correo,plazo_entrega,forma_pago\n";
  const row = (id: string) => `${id},Empresa ${id},Ana,ana@empresa.example.com,24 horas,Contado\n`;

  it("accepts any short supplier code, not only A, B and C", () => {
    expect(parseSuppliers(header + row("D") + row("P01")).map((s) => s.id)).toEqual(["D", "P01"]);
  });

  it("rejects a supplier code that is not a short code", () => {
    expect(() => parseSuppliers(header + row("../x"))).toThrow(/Proveedores/);
  });

  it("names the missing columns in plain Spanish", () => {
    expect(() => parseSuppliers("id,razon_social\nA,Solo dos columnas\n")).toThrow(
      "Proveedores: faltan las columnas contacto, correo, plazo_entrega, forma_pago.",
    );
    expect(() => parseRequest("codigo,producto\nSOL-001,Papel\n")).toThrow(
      "Solicitud de compra: faltan las columnas especificacion, cantidad, unidad.",
    );
  });

  it("rejects a list without rows", () => {
    expect(() => parseSuppliers(header)).toThrow("Proveedores: no tiene filas.");
  });

  it("rejects two suppliers with the same code", () => {
    expect(() => parseSuppliers(header + row("A") + row("A"))).toThrow(/A.*repetido/);
  });
});
