import { describe, expect, it } from "vitest";
import { MAX_UPLOAD_BYTES, MAX_UPLOADS, quoteSupplier, readUploads } from "@/domain/input-files";

const bytes = (text: string) => new TextEncoder().encode(text);
const upload = (name: string, text = "x;1\n") => ({ name, bytes: bytes(text) });

describe("quoteSupplier", () => {
  it("reads the supplier code from a quote file name", () => {
    expect(quoteSupplier("cotizacion_proveedor_A.csv")).toBe("A");
    expect(quoteSupplier("cotizacion_proveedor_P01.txt")).toBe("P01");
  });

  it("returns null for any other name", () => {
    expect(quoteSupplier("proveedores.csv")).toBeNull();
    expect(quoteSupplier("cotizacion_proveedor_A.pdf")).toBeNull();
    expect(quoteSupplier("../cotizacion_proveedor_A.csv")).toBeNull();
  });
});

describe("readUploads", () => {
  it("accepts the three kinds of input file and returns their text", () => {
    const result = readUploads([
      upload("solicitud_compra.csv", "a,b\n"),
      upload("proveedores.csv"),
      upload("cotizacion_proveedor_D.txt", "Detergente: S/ 4.00 el kilo"),
    ]);
    expect(result.ok && [...result.files.keys()]).toEqual([
      "solicitud_compra.csv",
      "proveedores.csv",
      "cotizacion_proveedor_D.txt",
    ]);
    expect(result.ok && result.files.get("cotizacion_proveedor_D.txt")).toBe(
      "Detergente: S/ 4.00 el kilo",
    );
  });

  it("accepts no uploads: the analysis then uses the sample files", () => {
    expect(readUploads([])).toEqual({ ok: true, files: new Map() });
  });

  it.each([
    ["notas.pdf"],
    ["../../etc/passwd"],
    ["cotizacion_proveedor_D.exe"],
    ["cotizacion_proveedor_d.txt"],
    ["data/proveedores.csv"],
  ])("rejects the unknown file name %s", (name) => {
    const result = readUploads([upload(name)]);
    expect(!result.ok && result.error).toMatch(/nombre no reconocido/);
  });

  it("rejects a file over the size limit", () => {
    const result = readUploads([upload("proveedores.csv", "a".repeat(MAX_UPLOAD_BYTES + 1))]);
    expect(!result.ok && result.error).toMatch(/proveedores\.csv.*máximo/);
  });

  it("rejects more files than the limit", () => {
    const many = Array.from({ length: MAX_UPLOADS + 1 }, (_, i) =>
      upload(`cotizacion_proveedor_P${i}.txt`),
    );
    const result = readUploads(many);
    expect(!result.ok && result.error).toMatch(/Máximo/);
  });

  it("rejects the same file name twice", () => {
    const result = readUploads([upload("proveedores.csv"), upload("proveedores.csv")]);
    expect(!result.ok && result.error).toMatch(/repetido/);
  });

  it("rejects a file that is not text", () => {
    const binary = {
      name: "cotizacion_proveedor_D.txt",
      bytes: new Uint8Array([0x25, 0x50, 0, 0xff, 0xfe]),
    };
    const result = readUploads([binary]);
    expect(!result.ok && result.error).toMatch(/no es un archivo de texto/);
  });

  it("rejects an empty file", () => {
    const result = readUploads([upload("cotizacion_proveedor_D.txt", "  \n")]);
    expect(!result.ok && result.error).toMatch(/vacío/);
  });
});
