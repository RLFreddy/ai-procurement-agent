import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkGrounding, numbersIn } from "@/agent/grounding";
import { caseQuoteLines } from "../fixtures/quote-lines";
import { quoteLine } from "../helpers/quote-line";

const raw: Record<string, string> = {
  A: readFileSync(new URL("../../data/cotizacion_proveedor_A.csv", import.meta.url), "utf8"),
  B: readFileSync(new URL("../../data/cotizacion_proveedor_B.csv", import.meta.url), "utf8"),
  C: readFileSync(new URL("../../data/cotizacion_proveedor_C.txt", import.meta.url), "utf8"),
};
const byId = (id: string) => caseQuoteLines.find((l) => l.lineId === id) ?? quoteLine();

describe("checkGrounding", () => {
  it("accepts every line of a correct extraction", () => {
    for (const line of caseQuoteLines) {
      expect(checkGrounding(line, raw[line.supplierId]), line.lineId).toEqual({ ok: true });
    }
  });

  it("accepts B paper with a decimal comma", () => {
    expect(checkGrounding(byId("B-0"), raw.B)).toEqual({ ok: true });
  });

  it("accepts C paper sold in boxes of 10", () => {
    expect(checkGrounding(byId("C-0"), raw.C)).toEqual({ ok: true });
  });

  it("accepts a dozen as pack size 12", () => {
    expect(checkGrounding(byId("C-1"), raw.C)).toEqual({ ok: true });
  });

  it("ignores line breaks and extra spaces inside the citation", () => {
    const line = {
      ...byId("C-2"),
      sourceText: "Archivadores de palanca oficio lomo ancho:\n  S/ 7.20 c/u.",
    };
    expect(checkGrounding({ ...line, stockPacks: null }, raw.C)).toEqual({ ok: true });
  });

  it("rejects a citation that is not in the file", () => {
    const line = {
      ...byId("C-3"),
      price: 1,
      sourceText: "Detergente industrial en polvo: S/ 1.00 el kilo",
    };
    const result = checkGrounding(line, raw.C);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.reason).toMatch(/cita/);
  });

  it("rejects a price that is not in the citation", () => {
    const result = checkGrounding({ ...byId("C-0"), price: 15.2 }, raw.C);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.reason).toMatch(/precio/);
  });

  it("rejects a stock that is not in the citation", () => {
    const result = checkGrounding({ ...byId("B-0"), stockPacks: 999 }, raw.B);
    expect(!result.ok && result.reason).toMatch(/stock/);
  });

  it("rejects a pack size that is not in the citation", () => {
    const result = checkGrounding({ ...byId("C-0"), packSize: 12 }, raw.C);
    expect(!result.ok && result.reason).toMatch(/presentación/);
  });
});

describe("numbersIn", () => {
  it.each([
    ["S/ 1,216.00", 1216],
    ["S/. 15.50", 15.5],
    ["1.216,00", 1216],
    ["17,70", 17.7],
    ["PEN 1,250.50", 1250.5],
    ["S/ 12,345,678.90", 12345678.9],
    ["S/ 1 216,00", 1216],
  ])("reads %s as %d", (text, value) => {
    expect(numbersIn(text)).toContain(value);
  });
});
