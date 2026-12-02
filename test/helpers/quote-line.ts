import type { QuoteLine } from "@/domain/types";

/** Builds a QuoteLine for tests; override only what the test cares about. */
export function quoteLine(overrides: Partial<QuoteLine> = {}): QuoteLine {
  return {
    lineId: "A-0",
    supplierId: "A",
    supplierSku: null,
    requestItemId: "SOL-001",
    description: "test line",
    packSize: 1,
    baseUnit: "paquete",
    price: 10,
    includesIgv: false,
    stockPacks: null,
    minOrderPacks: 1,
    sourceText: "test line",
    ...overrides,
  };
}
