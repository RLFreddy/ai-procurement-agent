export type RunSummary = {
  items: number;
  covered: number;
  orders: number;
  toDecide: number;
  totalCents: number;
};

/** The headline numbers of one analysis, shown above the detail. */
export function summarizeRun(
  plans: { shortfall: number }[],
  orders: { totalCents: number; approval: object | null }[],
): RunSummary {
  return {
    items: plans.length,
    covered: plans.filter((plan) => plan.shortfall === 0).length,
    orders: orders.length,
    toDecide: orders.filter((order) => order.approval === null).length,
    totalCents: orders.reduce((sum, order) => sum + order.totalCents, 0),
  };
}
