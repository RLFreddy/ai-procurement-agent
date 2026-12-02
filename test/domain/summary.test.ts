import { describe, expect, it } from "vitest";
import { summarizeRun } from "@/domain/summary";

describe("summarizeRun", () => {
  it("counts covered items, orders still to decide and the total of all orders", () => {
    const plans = [{ shortfall: 0 }, { shortfall: 0 }, { shortfall: 3 }];
    const orders = [
      { totalCents: 254880, approval: null },
      { totalCents: 202842, approval: { decision: "approved" } },
    ];

    expect(summarizeRun(plans, orders)).toEqual({
      items: 3,
      covered: 2,
      orders: 2,
      toDecide: 1,
      totalCents: 457722,
    });
  });

  it("is all zeros when nothing can be bought", () => {
    expect(summarizeRun([{ shortfall: 5 }], [])).toEqual({
      items: 1,
      covered: 0,
      orders: 0,
      toDecide: 0,
      totalCents: 0,
    });
  });
});
