import type { Offer } from "./pricing";
import type { RequestItem, SupplierId } from "./types";

export type Allocation = { offer: Offer; packs: number; units: number; costCents: number };

export type ItemPlan = {
  item: RequestItem;
  allocations: Allocation[];
  coveredUnits: number;
  shortfall: number;
  totalCents: number;
  warnings: string[];
};

/** A partial purchase: packs per offer (by index) and its comparison keys. */
type State = {
  packs: number[];
  costCents: number;
  units: number;
  suppliers: number;
  deliveryHours: number;
};

/** Lexicographic: lower cost, then less overbuy, then fewer suppliers, then faster delivery. */
function isBetter(a: State, b: State): boolean {
  if (a.costCents !== b.costCents) return a.costCents < b.costCents;
  if (a.units !== b.units) return a.units < b.units;
  if (a.suppliers !== b.suppliers) return a.suppliers < b.suppliers;
  return a.deliveryHours < b.deliveryHours;
}

/** Pack counts worth trying for one offer: 0, then minOrder..max. */
function packOptions(offer: Offer, quantity: number): number[] {
  const { packSize, stockPacks, minOrderPacks } = offer.line;
  const enough = Math.max(Math.ceil(quantity / packSize), minOrderPacks);
  const max = Math.min(stockPacks ?? enough, enough);
  const options = [0];
  for (let packs = minOrderPacks; packs <= max; packs++) options.push(packs);
  return options;
}

/**
 * Exact minimum-cost purchase for one item. Dynamic programming over units covered
 * (capped at the requested quantity), adding one offer at a time.
 */
export function optimizeItem(
  item: RequestItem,
  offers: Offer[],
  deliveryHours: Record<SupplierId, number>,
): ItemPlan {
  const quantity = item.quantity;
  let states: (State | undefined)[] = [];
  states[0] = { packs: [], costCents: 0, units: 0, suppliers: 0, deliveryHours: 0 };

  offers.forEach((offer, index) => {
    const next: (State | undefined)[] = [];
    const usedBefore = (state: State) =>
      state.packs.some((p, i) => p > 0 && offers[i].supplierId === offer.supplierId);

    states.forEach((state) => {
      if (!state) return;
      for (const packs of packOptions(offer, quantity)) {
        const units = state.units + packs * offer.line.packSize;
        const candidate: State = {
          packs: [...state.packs, packs],
          costCents: state.costCents + packs * offer.packPriceCents,
          units,
          suppliers: state.suppliers + (packs > 0 && !usedBefore(state) ? 1 : 0),
          deliveryHours:
            packs > 0
              ? Math.max(state.deliveryHours, deliveryHours[offer.supplierId])
              : state.deliveryHours,
        };
        const key = Math.min(units, quantity);
        const current = next[key];
        if (!current || isBetter(candidate, current)) next[key] = candidate;
        if (units >= quantity) break; // more packs only cost more
      }
    });
    states = next;
  });

  let best: State | undefined;
  for (let key = Math.min(quantity, states.length - 1); key >= 0 && !best; key--) {
    best = states[key];
  }
  const chosen = best ?? { packs: [], costCents: 0, units: 0 };

  const allocations: Allocation[] = offers
    .map((offer, i) => {
      const packs = chosen.packs[i] ?? 0;
      return {
        offer,
        packs,
        units: packs * offer.line.packSize,
        costCents: packs * offer.packPriceCents,
      };
    })
    .filter((a) => a.packs > 0)
    .sort((a, b) => a.offer.supplierId.localeCompare(b.offer.supplierId));

  const coveredUnits = Math.min(chosen.units, quantity);
  return {
    item,
    allocations,
    coveredUnits,
    shortfall: quantity - coveredUnits,
    totalCents: chosen.costCents,
    warnings: allocations
      .filter((a) => a.offer.line.stockPacks === null)
      .map((a) => `Stock no indicado por ${a.offer.supplierId}; se asumió suficiente`),
  };
}
