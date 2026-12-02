import { explainItem } from "./explain";
import { type ItemPlan, optimizeItem } from "./optimize";
import { buildOrders, type PurchaseOrder } from "./orders";
import { toOffer } from "./pricing";
import type { Match, QuoteLine, RequestItem, Supplier, SupplierId } from "./types";

export type PurchasePlan = {
  plans: ItemPlan[];
  explanations: Record<string, string>;
  orders: PurchaseOrder[];
};

/** Deterministic part of the pipeline: only `accept` matches become offers. */
export function planPurchase(input: {
  request: RequestItem[];
  suppliers: Supplier[];
  lines: QuoteLine[];
  matches: Match[];
}): PurchasePlan {
  const deliveryHours = Object.fromEntries(
    input.suppliers.map((s) => [s.id, s.deliveryHours]),
  ) as Record<SupplierId, number>;
  const lineById = new Map(input.lines.map((l) => [l.lineId, l]));
  const explanations: Record<string, string> = {};

  const plans = input.request.map((item) => {
    const candidates = input.matches
      .filter((m) => m.requestItemId === item.id && lineById.has(m.lineId))
      .map((match) => ({ match, offer: toOffer(lineById.get(match.lineId) as QuoteLine) }));

    const accepted = candidates.filter((c) => c.match.verdict === "accept").map((c) => c.offer);
    const plan = optimizeItem(item, accepted, deliveryHours);
    const chosen = new Set(plan.allocations.map((a) => a.offer.line.lineId));
    explanations[item.id] = explainItem(
      plan,
      candidates.filter((c) => !chosen.has(c.offer.line.lineId)),
    );
    return plan;
  });

  return { plans, explanations, orders: buildOrders(plans, input.suppliers) };
}
