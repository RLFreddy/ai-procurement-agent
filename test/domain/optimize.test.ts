import { describe, expect, it } from "vitest";
import { optimizeItem } from "@/domain/optimize";
import type { Offer } from "@/domain/pricing";
import type { RequestItem, SupplierId } from "@/domain/types";
import { quoteLine } from "../helpers/quote-line";

const delivery: Record<SupplierId, number> = { A: 72, B: 24, C: 48 };

function item(quantity: number): RequestItem {
  return { id: "SOL-X", product: "x", spec: "", quantity, unit: "unidad" };
}

function offer(
  supplierId: SupplierId,
  packPriceCents: number,
  packSize: number,
  stockPacks: number | null,
): Offer {
  return {
    supplierId,
    packPriceCents,
    line: quoteLine({ lineId: `${supplierId}-0`, supplierId, packSize, stockPacks }),
  };
}

const bought = (plan: ReturnType<typeof optimizeItem>) =>
  plan.allocations.map((a) => [a.offer.supplierId, a.packs, a.costCents]);

describe("optimizeItem", () => {
  it("splits paper between B (stock-limited) and C closed boxes", () => {
    const plan = optimizeItem(
      item(200),
      [offer("A", 1550, 1, 500), offer("B", 1500, 1, 120), offer("C", 15200, 10, null)],
      delivery,
    );
    expect(bought(plan)).toEqual([
      ["B", 120, 180000],
      ["C", 8, 121600],
    ]);
    expect(plan.totalCents).toBe(301600);
    expect(plan.shortfall).toBe(0);
    expect(plan.warnings).toEqual(["Stock no indicado por C; se asumió suficiente"]);
  });

  it("buys markers from B in packs of 4", () => {
    const plan = optimizeItem(
      item(120),
      [offer("A", 3000, 12, 40), offer("B", 700, 4, 50)],
      delivery,
    );
    expect(bought(plan)).toEqual([["B", 30, 21000]]);
  });

  it("takes all of C's 40 files and the rest from B", () => {
    const plan = optimizeItem(
      item(60),
      [offer("A", 780, 1, 300), offer("B", 750, 1, 100), offer("C", 720, 1, 40)],
      delivery,
    );
    expect(bought(plan)).toEqual([
      ["B", 20, 15000],
      ["C", 40, 28800],
    ]);
  });

  it("buys detergent by the kilo from C", () => {
    const plan = optimizeItem(
      item(50),
      [offer("A", 6600, 15, 20), offer("B", 11500, 25, 10), offer("C", 430, 1, null)],
      delivery,
    );
    expect(bought(plan)).toEqual([["C", 50, 21500]]);
  });

  it("rounds up to a closed box", () => {
    const plan = optimizeItem(item(5), [offer("C", 15200, 10, null)], delivery);
    expect(plan.allocations[0]).toMatchObject({ packs: 1, units: 10, costCents: 15200 });
    expect(plan.shortfall).toBe(0);
  });

  it("reports the shortfall when stock is not enough", () => {
    const plan = optimizeItem(item(60), [offer("C", 720, 1, 40)], delivery);
    expect(plan.coveredUnits).toBe(40);
    expect(plan.shortfall).toBe(20);
  });

  it("reports the whole quantity as shortfall with no offers", () => {
    const plan = optimizeItem(item(60), [], delivery);
    expect(plan.allocations).toEqual([]);
    expect(plan.shortfall).toBe(60);
    expect(plan.totalCents).toBe(0);
  });

  it("breaks a price tie with the faster delivery", () => {
    const plan = optimizeItem(
      item(10),
      [offer("A", 500, 1, null), offer("B", 500, 1, null)],
      delivery,
    );
    expect(bought(plan)).toEqual([["B", 10, 5000]]);
  });

  it("prefers less overbuy at the same cost", () => {
    // 10 units: one box of 12 or ten singles, both cost 1000
    const plan = optimizeItem(
      item(10),
      [offer("A", 1000, 12, null), offer("C", 100, 1, null)],
      delivery,
    );
    expect(bought(plan)).toEqual([["C", 10, 1000]]);
  });

  it("respects the minimum order", () => {
    const min = offer("A", 100, 1, null);
    min.line = { ...min.line, minOrderPacks: 20 };
    const plan = optimizeItem(item(10), [min, offer("B", 150, 1, null)], delivery);
    expect(bought(plan)).toEqual([["B", 10, 1500]]);
  });
});
