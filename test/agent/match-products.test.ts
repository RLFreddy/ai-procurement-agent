import { describe, expect, it } from "vitest";
import { matchProducts, requestAttributes } from "@/agent/match-products";
import type { Match, QuoteLine } from "@/domain/types";
import { caseQuoteLines } from "../fixtures/quote-lines";
import { fixtureCall, readFixture, request } from "./llm-fixtures";

type Status = "match" | "contradicts" | "not_stated";
type Judgment = {
  lineId: string;
  requestItemId: string;
  checks: { attributeId: string; evidence: string; reason: string; status: Status }[];
};

const line = (lineId: string) => caseQuoteLines.find((l) => l.lineId === lineId) as QuoteLine;

/**
 * A judgment for one line; every attribute of the item is a match unless overridden. Matches and
 * contradictions cite the line's quote text as evidence; not_stated cites nothing.
 */
function judge(lineId: string, itemId: string, overrides: Record<number, Status> = {}): Judgment {
  const item = request.find((i) => i.id === itemId);
  const attributes = item ? requestAttributes(item) : [];
  return {
    lineId,
    requestItemId: itemId,
    checks: attributes.map((a, k) => {
      const status = overrides[k] ?? "match";
      return {
        attributeId: a.id,
        evidence: status === "not_stated" ? "" : line(lineId).sourceText,
        reason: `motivo ${k}`,
        status,
      };
    }),
  };
}
const run = (answers: Record<string, unknown>, lines: QuoteLine[] = caseQuoteLines) =>
  matchProducts(fixtureCall(answers), { request, lines });
const one = async (judgment: Judgment | { matches: Judgment[] }, lineId: string) => {
  const matches = await run({ match: "matches" in judgment ? judgment : { matches: [judgment] } }, [
    line(lineId),
  ]);
  return matches[0];
};
const verdictOf = (matches: Match[], lineId: string) =>
  matches.find((m) => m.lineId === lineId)?.verdict;

describe("matchProducts", () => {
  it("judges the sample lines like the golden table", async () => {
    const matches = await run({ match: readFixture("match") });
    expect(matches).toHaveLength(14);
    expect(verdictOf(matches, "A-1")).toBe("reject"); // 70 g paper
    expect(verdictOf(matches, "B-2")).toBe("reject"); // permanent marker
    expect(verdictOf(matches, "B-1")).toBe("accept"); // whiteboard marker
    expect(verdictOf(matches, "A-2")).toBe("doubtful"); // does not say whiteboard
    expect(verdictOf(matches, "C-1")).toBe("doubtful");
  });

  it("computes the verdict in code from the attribute checks", async () => {
    expect((await one(judge("B-1", "SOL-002"), "B-1")).verdict).toBe("accept");
    const notStated = await one(judge("B-1", "SOL-002", { 2: "not_stated" }), "B-1");
    expect(notStated).toMatchObject({ verdict: "doubtful", requestItemId: "SOL-002" });
    expect(notStated.reason).toMatch(/borrable en seco/);
    const contradicts = await one(
      judge("B-1", "SOL-002", { 1: "contradicts", 2: "not_stated" }),
      "B-1",
    );
    expect(contradicts.verdict).toBe("reject");
    expect(contradicts.reason).toMatch(/Punta gruesa/);
  });

  it("treats a match whose evidence is not in the quote text as not stated", async () => {
    const invented = judge("B-1", "SOL-002");
    invented.checks[2].evidence = "borrable en seco"; // not written on B's line
    const result = await one(invented, "B-1");
    expect(result.verdict).toBe("doubtful");
    expect(result.reason).toMatch(/borrable en seco/);
  });

  it("does not let an invented quote reject a line either", async () => {
    const invented = judge("B-1", "SOL-002", { 1: "contradicts" });
    invented.checks[1].evidence = "punta fina";
    expect((await one(invented, "B-1")).verdict).toBe("doubtful");
  });

  it("finds the evidence regardless of case, accents and spaces", async () => {
    const loose = judge("B-1", "SOL-002");
    loose.checks[0].evidence = "PLUMON   pizarra ACRÍLICA";
    expect((await one(loose, "B-1")).verdict).toBe("accept");
  });

  describe("evidence that does not support the claim", () => {
    // Final review 2026-12-01: a plain substring test let "500" (the stock column) prove
    // "paquete de 500 hojas" on a pack of 100 sheets.
    const csvRow = "PA-175;Papel bond A4 75gr paquete 100 hojas;paquete;4,20;500";
    const paper = { ...line("A-0"), sourceText: csvRow, description: csvRow };
    const paperJudgment = (evidence: string[], status: Status[] = ["match", "match", "match"]) => ({
      matches: [
        {
          lineId: paper.lineId,
          requestItemId: "SOL-001",
          checks: evidence.map((e, k) => ({
            attributeId: `SOL-001.${k}`,
            evidence: e,
            reason: "r",
            status: status[k],
          })),
        },
      ],
    });
    const verdict = async (judgment: unknown) =>
      (await run({ match: judgment }, [paper]))[0].verdict;

    it("needs a word, not a bare number from another column", async () => {
      expect(await verdict(paperJudgment(["Papel bond A4", "75gr", "500"]))).toBe("doubtful");
    });

    it("needs whole words of at least three characters", async () => {
      expect(await verdict(paperJudgment(["Papel bond A4", "75gr", "a"]))).toBe("doubtful");
      expect(await verdict(paperJudgment(["pel bond", "75gr", "paquete 100 hojas"]))).toBe(
        "doubtful",
      );
    });

    it("needs the number of the attribute in the evidence of a match", async () => {
      expect(await verdict(paperJudgment(["Papel bond A4", "Papel bond A4", "paquete"]))).toBe(
        "doubtful",
      );
    });

    it("still accepts a quote that states every attribute", async () => {
      const full = { ...paper, sourceText: "Papel bond A4 75gr, paquete de 500 hojas" };
      const judgment = paperJudgment(["Papel bond A4", "75gr", "paquete de 500 hojas"]);
      expect((await run({ match: judgment }, [full]))[0].verdict).toBe("accept");
    });
  });

  it("rejects when the model returns both a match and a contradiction for one attribute", async () => {
    const both = judge("B-1", "SOL-002");
    both.checks.push({ ...both.checks[1], status: "contradicts" });
    expect((await one(both, "B-1")).verdict).toBe("reject");
  });

  it("treats an attribute the model did not check as not stated", async () => {
    const partial = judge("B-1", "SOL-002");
    partial.checks = partial.checks.slice(0, 2);
    expect((await one(partial, "B-1")).verdict).toBe("doubtful");
  });

  it("marks doubtful a line the model places under a different item than the reading", async () => {
    const result = await one(judge("B-3", "SOL-004"), "B-3"); // B-3 was read as SOL-003
    expect(result).toMatchObject({ verdict: "doubtful", requestItemId: "SOL-003" });
    expect(result.reason).toMatch(/SOL-004/);
  });

  it("rejects a line read without an item when the item the model chose is contradicted", async () => {
    // Real run 2026-12-01: B's permanent marker was read without an item; the matcher chose
    // SOL-002 but found it is not a whiteboard marker. That is a reject, not a doubt.
    const unassigned = { ...line("B-2"), requestItemId: null };
    const matches = await run(
      { match: { matches: [judge("B-2", "SOL-002", { 0: "contradicts" })] } },
      [unassigned],
    );
    expect(matches[0]).toMatchObject({ verdict: "reject", requestItemId: "SOL-002" });
  });

  it("rejects a line the model says is none of the requested items", async () => {
    const result = await one({ lineId: "B-3", requestItemId: "none", checks: [] }, "B-3");
    expect(result).toMatchObject({ verdict: "reject", requestItemId: "SOL-003" });
  });

  it("asks again for lines the model skipped, then marks the rest doubtful", async () => {
    const answer = readFixture("match") as { matches: Judgment[] };
    const withoutC3 = { matches: answer.matches.filter((m) => m.lineId !== "C-3") };
    const fixed = await run({
      match: withoutC3,
      "match-retry1": { matches: answer.matches.filter((m) => m.lineId === "C-3") },
    });
    expect(verdictOf(fixed, "C-3")).toBe("accept");

    const missing = await run({
      match: withoutC3,
      "match-retry1": { matches: [] },
      "match-retry2": { matches: [] },
    });
    expect(missing.find((m) => m.lineId === "C-3")).toEqual({
      lineId: "C-3",
      requestItemId: "SOL-004",
      verdict: "doubtful",
      reason: "Sin evaluación del modelo",
    });
  });
});
