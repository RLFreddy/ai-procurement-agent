import { describe, expect, it } from "vitest";
import { toOffer, unitPriceCents } from "@/domain/pricing";
import { quoteLine } from "../helpers/quote-line";

describe("toOffer", () => {
  it("removes IGV from prices that include it", () => {
    const withIgv = (price: number) =>
      toOffer(quoteLine({ supplierId: "B", price, includesIgv: true })).packPriceCents;
    expect(withIgv(17.7)).toBe(1500);
    expect(withIgv(8.26)).toBe(700);
    expect(withIgv(8.85)).toBe(750);
    expect(withIgv(135.7)).toBe(11500);
  });

  it("keeps prices that already exclude IGV", () => {
    expect(toOffer(quoteLine({ price: 15.5 })).packPriceCents).toBe(1550);
    expect(toOffer(quoteLine({ supplierId: "C", price: 152 })).packPriceCents).toBe(15200);
  });

  it("carries the supplier id", () => {
    expect(toOffer(quoteLine({ supplierId: "C" })).supplierId).toBe("C");
  });
});

describe("unitPriceCents", () => {
  it("divides the pack price by the pack size", () => {
    expect(unitPriceCents(toOffer(quoteLine({ price: 152, packSize: 10 })))).toBe(1520);
    expect(
      unitPriceCents(toOffer(quoteLine({ price: 8.26, includesIgv: true, packSize: 4 }))),
    ).toBe(175);
  });
});
