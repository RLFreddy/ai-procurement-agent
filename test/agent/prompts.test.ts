import { describe, expect, it } from "vitest";
import { extractionPrompt, matchingPrompt } from "@/agent/prompts";
import { splitSegments } from "@/agent/segments";
import { quoteLine } from "../helpers/quote-line";
import { request } from "./llm-fixtures";

describe("matchingPrompt", () => {
  const line = quoteLine({
    lineId: "B-0",
    requestItemId: "SOL-001",
    description: "Hojas bond tamaño A4 de 75 g/m2",
    packSize: 1,
    baseUnit: "paquete",
    sourceText: "1;Hojas bond tamaño A4 de 75 g/m2;paquete 500 hojas;17,70;120",
  });
  const prompt = matchingPrompt({ request, lines: [line] });

  it("shows the judge the cited quote text and the presentation", () => {
    // Real run 2026-12-01: the description dropped "500 hojas", so the judge marked valid paper
    // as doubtful. The cited text is already verified against the file, so it is safe to show.
    expect(prompt).toContain("1;Hojas bond tamaño A4 de 75 g/m2;paquete 500 hojas;17,70;120");
    expect(prompt).toContain("1 paquete per pack");
  });

  it("does not show the description written while reading, so evidence is copied from the quote", () => {
    // Real run 2026-12-01: the judge copied "paquetes de 500 hojas cada uno" from C's description,
    // the quote says "(500 hojas cada paquete)", so the evidence was not found and C's paper fell to
    // doubtful.
    const reworded = quoteLine({ ...line, description: "Papel bond reescrito por el modelo" });
    expect(matchingPrompt({ request, lines: [reworded] })).not.toContain("reescrito");
  });

  it("lets the judge choose the item: it does not show the item chosen while reading", () => {
    expect(prompt).not.toMatch(/B-0[^\n]*SOL-001/);
    expect(prompt).toContain("SOL-002.2 borrable en seco");
  });

  it("includes the glossary notes for words in the request or the offers", () => {
    expect(prompt).toMatch(/Glossary:[\s\S]*dry-erase/);
  });
});

describe("extractionPrompt", () => {
  it("numbers the quote lines and can restrict the answer to some of them", () => {
    const segments = splitSegments("a;b\n1;2\n3;4");
    const prompt = extractionPrompt({
      supplierId: "A",
      segments,
      request,
      only: [{ id: "L3", problem: "falta el precio" }],
    });
    expect(prompt).toContain("L2: 1;2");
    expect(prompt).toMatch(/Answer only for: L3\b/);
    expect(prompt).toContain("L3: falta el precio");
  });
});
