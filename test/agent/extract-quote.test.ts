import { describe, expect, it } from "vitest";
import { extractQuote } from "@/agent/extract-quote";
import { fixtureCall, readData, readFixture, request } from "./llm-fixtures";

const files = {
  A: "cotizacion_proveedor_A.csv",
  B: "cotizacion_proveedor_B.csv",
  C: "cotizacion_proveedor_C.txt",
} as const;

const extract = (supplierId: "A" | "B" | "C", answer = readFixture(`extract-${supplierId}`)) =>
  extractQuote(fixtureCall({ [`extract-${supplierId}`]: answer }), {
    supplierId,
    rawText: readData(files[supplierId]),
    request,
  });

describe("extractQuote", () => {
  it("reads every line of the three quotes", async () => {
    const [a, b, c] = await Promise.all([extract("A"), extract("B"), extract("C")]);
    expect([a.lines.length, b.lines.length, c.lines.length]).toEqual([5, 5, 4]);
    expect([...a.warnings, ...b.warnings, ...c.warnings]).toEqual([]);
  });

  it("assigns line ids and the supplier in code", async () => {
    const { lines } = await extract("B");
    expect(lines.map((l) => l.lineId)).toEqual(["B-0", "B-1", "B-2", "B-3", "B-4"]);
    expect(lines.every((l) => l.supplierId === "B")).toBe(true);
  });

  it("keeps pack sizes and IGV flags", async () => {
    const [a, b, c] = await Promise.all([extract("A"), extract("B"), extract("C")]);
    const paperC = c.lines.find((l) => l.requestItemId === "SOL-001");
    expect(paperC).toMatchObject({ packSize: 10, includesIgv: false });
    expect(b.lines[0].includesIgv).toBe(true);
    expect(a.lines.find((l) => l.supplierSku === "PA-205")?.packSize).toBe(12);
  });

  it("drops a line whose citation is not in the file", async () => {
    const answer = readFixture("extract-C") as { lines: Record<string, unknown>[] };
    const invented = {
      ...answer.lines[3],
      price: 1,
      sourceText: "Detergente industrial en polvo: S/ 1.00 el kilo",
    };
    const { lines, warnings } = await extract("C", { lines: [...answer.lines, invented] });
    expect(lines).toHaveLength(4);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/cita/);
  });

  it("drops a line that breaks the rules (zero price)", async () => {
    const answer = readFixture("extract-A") as { lines: Record<string, unknown>[] };
    const broken = { ...answer.lines[0], price: 0 };
    const { lines, warnings } = await extract("A", { lines: [broken, ...answer.lines.slice(1)] });
    expect(lines).toHaveLength(4);
    expect(warnings).toHaveLength(1);
  });

  it("clears an unknown request item id", async () => {
    const answer = readFixture("extract-A") as { lines: Record<string, unknown>[] };
    const odd = { ...answer.lines[0], requestItemId: "SOL-999" };
    const { lines } = await extract("A", { lines: [odd, ...answer.lines.slice(1)] });
    expect(lines[0].requestItemId).toBeNull();
  });
});
