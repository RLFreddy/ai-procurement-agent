import { describe, expect, it } from "vitest";
import { matchProducts } from "@/agent/match-products";
import type { Match } from "@/domain/types";
import { caseQuoteLines } from "../fixtures/quote-lines";
import { fixtureCall, readFixture, request } from "./llm-fixtures";

const match = (answer = readFixture("match")) =>
  matchProducts(fixtureCall({ match: answer }), { request, lines: caseQuoteLines });

const verdictOf = (matches: Match[], lineId: string) =>
  matches.find((m) => m.lineId === lineId)?.verdict;

describe("matchProducts", () => {
  it("judges each line against the request", async () => {
    const matches = await match();
    expect(matches).toHaveLength(14);
    expect(verdictOf(matches, "A-1")).toBe("reject"); // 70 g paper
    expect(verdictOf(matches, "B-2")).toBe("reject"); // permanent marker
    expect(verdictOf(matches, "B-1")).toBe("accept"); // whiteboard marker
  });

  it("marks a line the model skipped as doubtful", async () => {
    const answer = readFixture("match") as { matches: Match[] };
    const matches = await match({ matches: answer.matches.filter((m) => m.lineId !== "C-3") });
    expect(matches.find((m) => m.lineId === "C-3")).toEqual({
      lineId: "C-3",
      requestItemId: "SOL-004",
      verdict: "doubtful",
      reason: "Sin evaluación del modelo",
    });
  });

  it("ignores matches for unknown lines or items", async () => {
    const answer = readFixture("match") as { matches: Match[] };
    const extra: Match[] = [
      { lineId: "Z-9", requestItemId: "SOL-001", verdict: "accept", reason: "x" },
      { lineId: "A-0", requestItemId: "SOL-999", verdict: "accept", reason: "x" },
    ];
    const matches = await match({ matches: [...extra, ...answer.matches] });
    expect(matches).toHaveLength(14);
    expect(matches.some((m) => m.lineId === "Z-9" || m.requestItemId === "SOL-999")).toBe(false);
  });
});
