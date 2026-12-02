import { igvCents } from "./money";
import type { ItemPlan } from "./optimize";
import type { Supplier, Unit } from "./types";

export type OrderLine = {
  requestItemId: string;
  description: string;
  packs: number;
  packSize: number;
  unit: Unit;
  packPriceCents: number;
  lineTotalCents: number;
};

export type PurchaseOrder = {
  supplier: Supplier;
  lines: OrderLine[];
  subtotalCents: number;
  igvCents: number;
  totalCents: number;
};

/** One order per supplier that has at least one allocation; IGV once on each subtotal. */
export function buildOrders(plans: ItemPlan[], suppliers: Supplier[]): PurchaseOrder[] {
  return [...suppliers]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((supplier) => {
      const lines: OrderLine[] = plans.flatMap((plan) =>
        plan.allocations
          .filter((a) => a.offer.supplierId === supplier.id)
          .map((a) => ({
            requestItemId: plan.item.id,
            description: a.offer.line.description,
            packs: a.packs,
            packSize: a.offer.line.packSize,
            unit: plan.item.unit,
            packPriceCents: a.offer.packPriceCents,
            lineTotalCents: a.costCents,
          })),
      );
      const subtotalCents = lines.reduce((sum, l) => sum + l.lineTotalCents, 0);
      const igv = igvCents(subtotalCents);
      return { supplier, lines, subtotalCents, igvCents: igv, totalCents: subtotalCents + igv };
    })
    .filter((order) => order.lines.length > 0);
}
