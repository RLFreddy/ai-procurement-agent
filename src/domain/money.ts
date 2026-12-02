/** IGV (Peruvian VAT) rate, in percent. */
export const IGV_PERCENT = 18;

/** Soles → integer cents, half-up. Goes through decimal text so 1.005 becomes 101, not 100. */
export function toCents(amount: number): number {
  return Math.round(Number(`${amount.toFixed(6)}e2`));
}

/** Integer division rounded half-up (non-negative inputs). */
export function divideHalfUp(numerator: number, denominator: number): number {
  return Math.floor((2 * numerator + denominator) / (2 * denominator));
}

/** IGV on a subtotal in cents. */
export function igvCents(subtotalCents: number): number {
  return divideHalfUp(subtotalCents * IGV_PERCENT, 100);
}

/** Removes IGV from a price that includes it. */
export function withoutIgv(cents: number): number {
  return divideHalfUp(cents * 100, 100 + IGV_PERCENT);
}

const pen = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatPen(cents: number): string {
  return `S/ ${pen.format(cents / 100)}`;
}
