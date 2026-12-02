import { describe, expect, it } from "vitest";
import { strings } from "@/ui/strings";

describe("strings.inputs.kind", () => {
  it("names each input file by what it is", () => {
    expect(strings.inputs.kind("request")).toBe("Solicitud de compra");
    expect(strings.inputs.kind("suppliers")).toBe("Lista de proveedores");
    expect(strings.inputs.kind("quote", "Distribuidora Rimac S.A.C.")).toBe(
      "Cotización de Distribuidora Rimac S.A.C.",
    );
  });
});

describe("strings.orders.title", () => {
  it("shows how many orders there are, so the section number is not read as a count", () => {
    expect(strings.orders.title(2)).toBe("4. Órdenes de compra (2)");
  });
});
