import { describe, expect, it } from "vitest";
import { formatPen, igvCents, toCents } from "@/domain/money";

describe("toCents", () => {
  it("converts soles to integer cents without float drift", () => {
    expect(toCents(17.7)).toBe(1770);
    expect(toCents(4.3)).toBe(430);
    expect(toCents(1.005)).toBe(101);
  });

  it("rounds half a cent up", () => {
    expect(toCents(0.005)).toBe(1);
  });
});

describe("igvCents", () => {
  it("is 18 % of the subtotal, rounded half-up", () => {
    expect(igvCents(216000)).toBe(38880);
    expect(igvCents(171900)).toBe(30942);
  });
});

describe("formatPen", () => {
  it("formats cents as soles", () => {
    expect(formatPen(254880)).toBe("S/ 2,548.80");
    expect(formatPen(700)).toBe("S/ 7.00");
  });
});
