import { formatPen } from "@/domain/money";
import type { RunSummary as Summary } from "@/domain/summary";
import { strings } from "@/ui/strings";

/** The result in three numbers, before the detail. */
export function RunSummary({ summary }: { summary: Summary }) {
  const s = strings.summary;
  const facts = [
    { label: s.covered, value: s.outOf(summary.covered, summary.items) },
    { label: s.toDecide, value: s.outOf(summary.toDecide, summary.orders) },
    { label: s.total, value: formatPen(summary.totalCents) },
  ];
  return (
    <dl className="grid gap-3 sm:grid-cols-3">
      {facts.map((fact) => (
        <div key={fact.label} className="rounded-lg border p-4">
          <dt className="text-xs text-muted-foreground">{fact.label}</dt>
          <dd className="mt-1 text-xl font-semibold tabular-nums">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}
