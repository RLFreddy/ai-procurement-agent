import { describe, expect, it } from "vitest";
import { DecideOrderSchema } from "@/app/action-schemas";

const valid = {
  orderId: "0b8f2b3e-5c1a-4f7e-9a3d-2f6e8c1b7a90",
  decision: "approved",
  decidedBy: "  Freddy Rojas ",
};

describe("DecideOrderSchema", () => {
  it("accepts a decision and trims the name", () => {
    const parsed = DecideOrderSchema.parse(valid);
    expect(parsed.decidedBy).toBe("Freddy Rojas");
  });

  it("rejects a name made only of spaces", () => {
    expect(DecideOrderSchema.safeParse({ ...valid, decidedBy: "   " }).success).toBe(false);
  });

  it("rejects an order id that is not a uuid", () => {
    expect(DecideOrderSchema.safeParse({ ...valid, orderId: "123" }).success).toBe(false);
  });

  it("rejects an unknown decision", () => {
    expect(DecideOrderSchema.safeParse({ ...valid, decision: "maybe" }).success).toBe(false);
  });

  it("treats an empty note as no note", () => {
    expect(DecideOrderSchema.parse({ ...valid, note: "  " }).note).toBeUndefined();
  });
});
