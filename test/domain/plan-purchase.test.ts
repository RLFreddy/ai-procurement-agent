import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseRequest, parseSuppliers } from "@/domain/parse-inputs";
import { planPurchase } from "@/domain/plan-purchase";
import type { Match } from "@/domain/types";
import { caseMatches } from "../fixtures/matches";
import { caseQuoteLines } from "../fixtures/quote-lines";

const data = (file: string) => readFileSync(new URL(`../../data/${file}`, import.meta.url), "utf8");
const request = parseRequest(data("solicitud_compra.csv"));
const suppliers = parseSuppliers(data("proveedores.csv"));

const run = (matches: Match[] = caseMatches) =>
  planPurchase({ request, suppliers, lines: caseQuoteLines, matches });

describe("planPurchase (golden result)", () => {
  const result = run();
  const order = (id: string) => result.orders.find((o) => o.supplier.id === id);

  it("drafts one order for B and one for C, none for A", () => {
    expect(result.orders.map((o) => o.supplier.id)).toEqual(["B", "C"]);
  });

  it("totals order B", () => {
    expect(order("B")).toMatchObject({
      subtotalCents: 216000,
      igvCents: 38880,
      totalCents: 254880,
    });
    expect(order("B")?.lines.map((l) => [l.requestItemId, l.packs, l.packPriceCents])).toEqual([
      ["SOL-001", 120, 1500],
      ["SOL-002", 30, 700],
      ["SOL-003", 20, 750],
    ]);
  });

  it("totals order C", () => {
    expect(order("C")).toMatchObject({
      subtotalCents: 171900,
      igvCents: 30942,
      totalCents: 202842,
    });
    expect(order("C")?.lines.map((l) => [l.requestItemId, l.packs, l.packPriceCents])).toEqual([
      ["SOL-001", 8, 15200],
      ["SOL-003", 40, 720],
      ["SOL-004", 50, 430],
    ]);
  });

  it("covers every item", () => {
    expect(result.plans.map((p) => p.shortfall)).toEqual([0, 0, 0, 0]);
  });

  it("explains the paper split with prices", () => {
    const text = result.explanations["SOL-001"];
    expect(text).toContain("S/ 15.00");
    expect(text).toContain("120");
    expect(text).toContain("S/ 15.20");
  });

  it("explains why a line is not bought", () => {
    expect(result.explanations["SOL-001"]).toContain("Es de 70 g");
    expect(result.explanations["SOL-002"]).toContain("No indica que sea para pizarra");
  });
});

describe("planPurchase with doubtful lines", () => {
  it("never buys a doubtful line, leaving the item uncovered", () => {
    const matches = caseMatches.map((m) =>
      m.lineId === "B-1" ? { ...m, verdict: "doubtful" as const } : m,
    );
    const markers = run(matches).plans.find((p) => p.item.id === "SOL-002");
    expect(markers?.allocations).toEqual([]);
    expect(markers?.shortfall).toBe(120);
  });

  it("buys from A when its markers are accepted instead", () => {
    const matches = caseMatches.map((m) => {
      if (m.lineId === "B-1") return { ...m, verdict: "doubtful" as const };
      if (m.lineId === "A-2") return { ...m, verdict: "accept" as const };
      return m;
    });
    const markers = run(matches).plans.find((p) => p.item.id === "SOL-002");
    expect(markers?.allocations.map((a) => [a.offer.supplierId, a.packs])).toEqual([["A", 10]]);
    expect(markers?.totalCents).toBe(30000);
  });
});

describe("planPurchase stock notes", () => {
  const text = run().explanations;

  it("says when a supplier's whole stock is bought", () => {
    expect(text["SOL-001"]).toContain(
      "B: 120 paquetes a S/ 15.00 por paquete sin IGV (todo su stock disponible).",
    );
  });

  it("says when a supplier gave no stock", () => {
    expect(text["SOL-004"]).toContain("C: 50 kg a S/ 4.30 por kg sin IGV (stock no indicado).");
  });

  it("adds no note when only part of the stock is bought", () => {
    expect(text["SOL-003"]).toContain("B: 20 unidades a S/ 7.50 por unidad sin IGV.");
  });
});
