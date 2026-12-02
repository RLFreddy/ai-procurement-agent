import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { confusion, runsFrom, wilson } from "../../scripts/stats";
import { request } from "../agent/llm-fixtures";

describe("wilson", () => {
  it("gives the 95 % interval for k successes in n runs", () => {
    const [low, high] = wilson(25, 25);
    expect(low).toBeCloseTo(0.867, 2);
    expect(high).toBe(1);
  });
});

describe("confusion", () => {
  it("counts expected against got and lists false accepts", () => {
    const result = confusion([
      { id: "a", expected: "accept", got: "accept" },
      { id: "b", expected: "doubtful", got: "accept" },
      { id: "c", expected: "reject", got: "doubtful" },
      { id: "d", expected: "reject", got: "reject" },
    ]);
    expect(result.matrix.doubtful.accept).toBe(1);
    expect(result.matrix.reject.doubtful).toBe(1);
    expect(result.correct).toBe(2);
    expect(result.falseAccepts).toEqual(["b"]);
    expect(result.shouldNotAccept).toBe(3);
  });
});

describe("confusion over several runs", () => {
  it("counts each case once for false accepts, since runs of one case are not independent", () => {
    const run = (got: "accept" | "reject") => [
      { id: "a", expected: "reject" as const, got },
      { id: "b", expected: "reject" as const, got: "reject" as const },
    ];
    const result = confusion([...run("accept"), ...run("accept"), ...run("reject")]);
    expect(result.falseAccepts).toEqual(["a"]);
    expect(result.shouldNotAccept).toBe(2);
  });

  it("has no interval for zero trials", () => {
    expect(wilson(0, 0)).toEqual([0, 1]);
  });
});

describe("matching eval cases", () => {
  type Case = { id: string; item: string; text: string; expected: string };
  const cases = JSON.parse(
    readFileSync(new URL("../../evals/matching-cases.json", import.meta.url), "utf8"),
  ) as Case[];

  it("are unique, name a requested item and a verdict", () => {
    const items = new Set(request.map((i) => i.id));
    expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length);
    for (const c of cases) {
      expect(items.has(c.item), c.id).toBe(true);
      expect(["accept", "doubtful", "reject"], c.id).toContain(c.expected);
      expect(c.text.length, c.id).toBeGreaterThan(5);
    }
  });

  it("cover every verdict and every requested item", () => {
    expect(new Set(cases.map((c) => c.expected)).size).toBe(3);
    expect(new Set(cases.map((c) => c.item)).size).toBe(request.length);
  });
});

describe("runsFrom", () => {
  it("defaults to one run", () => {
    expect(runsFrom(["node", "script"])).toBe(1);
  });

  it("reads the number after --runs", () => {
    expect(runsFrom(["node", "script", "--runs", "3"])).toBe(3);
  });

  it.each([[["--runs"]], [["--runs", "abc"]], [["--runs", "0"]], [["--runs", "2.5"]]])(
    "rejects %j instead of running zero times",
    (args) => {
      expect(() => runsFrom(["node", "script", ...args])).toThrow(/--runs/);
    },
  );
});
