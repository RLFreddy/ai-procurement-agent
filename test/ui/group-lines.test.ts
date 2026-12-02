import { describe, expect, it } from "vitest";
import type { Match } from "@/domain/types";
import { groupLines } from "@/ui/group-lines";
import { request } from "../agent/llm-fixtures";
import { caseQuoteLines } from "../fixtures/quote-lines";

describe("groupLines", () => {
  it("shows a line under the item the evaluation judged, even if the reading left it without one", () => {
    // Real run 2026-12-01: B's permanent marker was read without an item, then rejected as SOL-002.
    const lines = caseQuoteLines.map((l) =>
      l.lineId === "B-2" ? { ...l, requestItemId: null } : l,
    );
    const matches: Match[] = [
      { lineId: "B-2", requestItemId: "SOL-002", verdict: "reject", reason: "permanente" },
    ];
    const { byItem, unmatched } = groupLines(request, lines, matches);
    expect(byItem.get("SOL-002")?.map((l) => l.lineId)).toContain("B-2");
    expect(unmatched).toEqual([]);
  });

  it("keeps a line nobody placed under any item apart", () => {
    const lines = caseQuoteLines.map((l) =>
      l.lineId === "B-2" ? { ...l, requestItemId: null } : l,
    );
    const { byItem, unmatched } = groupLines(request, lines, []);
    expect(unmatched.map((l) => l.lineId)).toEqual(["B-2"]);
    expect(byItem.get("SOL-001")).toHaveLength(4);
  });
});
