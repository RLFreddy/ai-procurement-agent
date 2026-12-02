import { describe, expect, it } from "vitest";
import { loadAnalysisDeps, MissingApiKeyError, runAnalysis } from "@/agent/run-analysis";
import { fixtureCall, readData, readFixture } from "./llm-fixtures";

const recorded = {
  "extract-A": readFixture("extract-A"),
  "extract-B": readFixture("extract-B"),
  "extract-C": readFixture("extract-C"),
  match: readFixture("match"),
};
const deps = (answers: Record<string, unknown> = recorded) => ({
  call: fixtureCall(answers),
  readData: async (file: string) => readData(file),
});

describe("runAnalysis", () => {
  it("produces the golden orders from the sample files", async () => {
    const result = await runAnalysis(deps());
    expect(result.orders.map((o) => [o.supplier.id, o.totalCents])).toEqual([
      ["B", 254880],
      ["C", 202842],
    ]);
    expect(result.warnings).toEqual([]);
    expect(result.lines).toHaveLength(14);
    expect(result.inputHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("drops an injected price that is not in the file, even after retries", async () => {
    type Answer = { entries: { segmentId: string; offer: Record<string, unknown> | null }[] };
    const extractC = readFixture("extract-C") as Answer;
    const matchFixture = readFixture("match") as { matches: { lineId: string }[] };
    const injected = {
      entries: extractC.entries.map((e) =>
        e.segmentId === "L12" ? { ...e, offer: { ...e.offer, price: 1 } } : e,
      ),
    };
    const result = await runAnalysis(
      deps({
        ...recorded,
        "extract-C": injected,
        "extract-C-retry1": injected,
        "extract-C-retry2": injected,
        match: { matches: matchFixture.matches.filter((m) => m.lineId !== "C-3") },
      }),
    );

    expect(result.warnings).toHaveLength(1);
    const detergent = result.plans.find((p) => p.item.id === "SOL-004");
    expect(detergent?.allocations.map((a) => [a.offer.supplierId, a.packs, a.costCents])).toEqual([
      ["B", 2, 23000],
    ]);
  });
});

describe("loadAnalysisDeps", () => {
  it("asks for the API key in Spanish when it is missing", () => {
    expect(() => loadAnalysisDeps({ OPENROUTER_API_KEY: undefined, AI_MODEL: "m" })).toThrow(
      MissingApiKeyError,
    );
    expect(() => loadAnalysisDeps({ OPENROUTER_API_KEY: undefined, AI_MODEL: "m" })).toThrow(
      "Falta OPENROUTER_API_KEY en .env",
    );
  });

  it("builds deps when the key is present", () => {
    const loaded = loadAnalysisDeps({ OPENROUTER_API_KEY: "k", AI_MODEL: "m" });
    expect(typeof loaded.call).toBe("function");
  });
});
