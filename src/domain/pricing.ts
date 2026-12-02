import { toCents, withoutIgv } from "./money";
import type { QuoteLine, SupplierId } from "./types";

/** A quote line with its pack price normalized to cents without IGV. */
export type Offer = { line: QuoteLine; packPriceCents: number; supplierId: SupplierId };

export function toOffer(line: QuoteLine): Offer {
  const cents = toCents(line.price);
  return {
    line,
    supplierId: line.supplierId,
    packPriceCents: line.includesIgv ? withoutIgv(cents) : cents,
  };
}

/** Price per request unit, without IGV. Unrounded; for display and comparison only. */
export function unitPriceCents(offer: Offer): number {
  return offer.packPriceCents / offer.line.packSize;
}
