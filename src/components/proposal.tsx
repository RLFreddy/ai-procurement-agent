import { Badge } from "@/components/ui/badge";
import { formatPen } from "@/domain/money";
import type { ItemPlan } from "@/domain/optimize";
import { strings, UNIT_LABELS } from "@/ui/strings";

export function Proposal({
  plans,
  explanations,
}: {
  plans: ItemPlan[];
  explanations: Record<string, string>;
}) {
  const s = strings.proposal;
  return (
    <ul className="space-y-4">
      {plans.map((plan) => (
        <li key={plan.item.id} className="rounded-lg border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-medium">
              {plan.item.id} · {plan.item.product}
            </h3>
            <div className="flex items-center gap-2">
              {plan.shortfall > 0 ? (
                <Badge variant="destructive">
                  {s.uncovered(plan.shortfall, UNIT_LABELS[plan.item.unit])}
                </Badge>
              ) : (
                <Badge variant="secondary">{s.covered}</Badge>
              )}
              <span className="text-sm text-muted-foreground">
                {s.itemTotal}: <span className="tabular-nums">{formatPen(plan.totalCents)}</span>
              </span>
            </div>
          </div>
          <p className="mt-2 text-sm leading-relaxed">{explanations[plan.item.id]}</p>
          {plan.warnings.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-xs text-muted-foreground">
              {plan.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}
