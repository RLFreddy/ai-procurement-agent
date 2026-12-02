import { describe, expect, it } from "vitest";
import { extractQuote } from "@/agent/extract-quote";
import type { StructuredCall, StructuredRequest } from "@/agent/structured-call";
import { fixtureCall, readData, readFixture, request } from "./llm-fixtures";

const files = {
  A: "cotizacion_proveedor_A.csv",
  B: "cotizacion_proveedor_B.csv",
  C: "cotizacion_proveedor_C.txt",
} as const;

type Entry = { segmentId: string; offer: Record<string, unknown> | null };
type Answer = { entries: Entry[] };
const fixture = (id: "A" | "B" | "C") => readFixture(`extract-${id}`) as Answer;

/** Answers from the given map and remembers every request, to check what was retried. */
function spyCall(answers: Record<string, unknown>) {
  const requests: StructuredRequest<unknown>[] = [];
  const inner = fixtureCall(answers);
  const call: StructuredCall = (req) => {
    requests.push(req as StructuredRequest<unknown>);
    return inner(req);
  };
  return { call, requests };
}

const extract = (supplierId: "A" | "B" | "C", answers?: Record<string, unknown>) => {
  const spy = spyCall(answers ?? { [`extract-${supplierId}`]: fixture(supplierId) });
  const run = extractQuote(spy.call, {
    supplierId,
    rawText: readData(files[supplierId]),
    isTable: files[supplierId].endsWith(".csv"),
    request,
  });
  return run.then((result) => ({ ...result, requests: spy.requests }));
};

/** Replaces the offer of one segment in a recorded answer. */
const withOffer = (answer: Answer, segmentId: string, patch: Record<string, unknown> | null) => ({
  entries: answer.entries.map((e) =>
    e.segmentId === segmentId
      ? { ...e, offer: patch === null ? null : { ...e.offer, ...patch } }
      : e,
  ),
});
const offerOf = (answer: Answer, segmentId: string) =>
  answer.entries.find((e) => e.segmentId === segmentId)?.offer;

describe("extractQuote", () => {
  it("reads every product line of the three quotes in one call each", async () => {
    const [a, b, c] = await Promise.all([extract("A"), extract("B"), extract("C")]);
    expect([a.lines.length, b.lines.length, c.lines.length]).toEqual([5, 5, 4]);
    expect([...a.warnings, ...b.warnings, ...c.warnings]).toEqual([]);
    expect([a.requests.length, b.requests.length, c.requests.length]).toEqual([1, 1, 1]);
  });

  it("assigns ids, supplier and the cited text in code", async () => {
    const { lines } = await extract("B");
    expect(lines.map((l) => l.lineId)).toEqual(["B-0", "B-1", "B-2", "B-3", "B-4"]);
    expect(lines.every((l) => l.supplierId === "B")).toBe(true);
    expect(lines[0].sourceText).toBe(
      "1;Hojas bond tamaño A4 de 75 g/m2;paquete 500 hojas;17,70;120",
    );
  });

  it("keeps pack sizes and IGV flags", async () => {
    const [a, b, c] = await Promise.all([extract("A"), extract("B"), extract("C")]);
    expect(c.lines.find((l) => l.requestItemId === "SOL-001")).toMatchObject({
      packSize: 10,
      includesIgv: false,
    });
    expect(b.lines[0].includesIgv).toBe(true);
    expect(a.lines.find((l) => l.supplierSku === "PA-205")?.packSize).toBe(12);
  });

  it("asks again only for the line that failed, with the problem, and keeps the fix", async () => {
    const answer = fixture("C");
    const invented = withOffer(answer, "L12", { price: 1 }); // 1 is not written on line 12
    const fixed = { entries: [{ segmentId: "L12", offer: offerOf(answer, "L12") }] };
    const { lines, warnings, requests } = await extract("C", {
      "extract-C": invented,
      "extract-C-retry1": fixed,
    });
    expect(lines).toHaveLength(4);
    expect(warnings).toEqual([]);
    expect(requests).toHaveLength(2);
    expect(requests[1].prompt).toMatch(/Answer only for: L12\b/);
    expect(requests[1].prompt).toMatch(/precio/);
  });

  it("drops the line with a warning when two retries still fail", async () => {
    const invented = withOffer(fixture("C"), "L12", { price: 1 });
    const { lines, warnings, requests } = await extract("C", {
      "extract-C": invented,
      "extract-C-retry1": invented,
      "extract-C-retry2": invented,
    });
    expect(requests).toHaveLength(3);
    expect(lines).toHaveLength(3);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/línea 12.*precio/);
  });

  it("retries a table row the model skipped", async () => {
    const answer = fixture("B");
    const skipped = { entries: answer.entries.filter((e) => e.segmentId !== "L3") };
    const row = { entries: answer.entries.filter((e) => e.segmentId === "L3") };
    const { lines, warnings } = await extract("B", {
      "extract-B": skipped,
      "extract-B-retry1": row,
    });
    expect(lines).toHaveLength(5);
    expect(warnings).toEqual([]);
  });

  it("does not accept 'not an offer' for a table row", async () => {
    const notOffer = withOffer(fixture("B"), "L3", null);
    const { lines, warnings } = await extract("B", {
      "extract-B": notOffer,
      "extract-B-retry1": notOffer,
      "extract-B-retry2": notOffer,
    });
    expect(lines).toHaveLength(4);
    expect(warnings[0]).toMatch(/línea 3/);
  });

  it("does not accept 'not an offer' for a text line with a price", async () => {
    // Real run 2026-12-01: in 3 of 10 runs the model answered null for every line of the email.
    const allNull = {
      entries: fixture("C").entries.map((e) => ({ segmentId: e.segmentId, offer: null })),
    };
    const { lines, warnings, requests } = await extract("C", {
      "extract-C": allNull,
      "extract-C-retry1": fixture("C"),
    });
    expect(lines).toHaveLength(4);
    expect(warnings).toEqual([]);
    expect(requests[1].prompt).toMatch(/Answer only for: L9, L10, L11, L12\./);
  });

  it("rejects a unit that is not the unit of the chosen requested item", async () => {
    // Real run 2026-12-01: B's lever arch file (unit) was assigned to the detergent (kg).
    const wrongItem = withOffer(fixture("B"), "L5", { requestItemId: "SOL-004" });
    const { lines, warnings } = await extract("B", {
      "extract-B": wrongItem,
      "extract-B-retry1": wrongItem,
      "extract-B-retry2": wrongItem,
    });
    expect(lines).toHaveLength(4);
    expect(warnings[0]).toMatch(/unidad/);
  });

  it("drops a line that breaks the rules (zero price)", async () => {
    const broken = withOffer(fixture("A"), "L2", { price: 0 });
    const { lines, warnings } = await extract("A", {
      "extract-A": broken,
      "extract-A-retry1": broken,
      "extract-A-retry2": broken,
    });
    expect(lines).toHaveLength(4);
    expect(warnings).toHaveLength(1);
  });
});
