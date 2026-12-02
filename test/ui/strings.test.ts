import { describe, expect, it } from "vitest";
import { strings } from "@/ui/strings";

describe("strings.orders.title", () => {
  it("shows how many orders there are, so the section number is not read as a count", () => {
    expect(strings.orders.title(2)).toBe("3. Órdenes de compra (2)");
  });
});
