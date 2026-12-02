import { CheckIcon, CircleHelpIcon, XIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatPen, toCents } from "@/domain/money";
import { toOffer, unitPriceCents } from "@/domain/pricing";
import type { Match, QuoteLine, RequestItem, Supplier, Verdict } from "@/domain/types";
import { groupLines } from "@/ui/group-lines";
import { strings, UNIT_LABELS } from "@/ui/strings";

const VERDICT_VARIANT: Record<Verdict, "default" | "destructive" | "outline"> = {
  accept: "default",
  reject: "destructive",
  doubtful: "outline",
};

// An icon next to the word, so the verdict does not depend on colour.
const VERDICT_ICON: Record<Verdict, typeof CheckIcon> = {
  accept: CheckIcon,
  reject: XIcon,
  doubtful: CircleHelpIcon,
};

function VerdictBadge({ verdict }: { verdict: Verdict }) {
  const Icon = VERDICT_ICON[verdict];
  return (
    <Badge variant={VERDICT_VARIANT[verdict]}>
      <Icon aria-hidden="true" />
      {strings.verdicts[verdict]}
    </Badge>
  );
}

function OfferRow({
  line,
  match,
  supplier,
}: {
  line: QuoteLine;
  match?: Match;
  supplier?: Supplier;
}) {
  const s = strings.offers;
  return (
    <TableRow className="align-top">
      <TableCell className="font-medium">
        {line.supplierId}
        <div className="text-xs text-muted-foreground">{supplier?.name}</div>
      </TableCell>
      <TableCell className="max-w-72 whitespace-normal">
        {line.description}
        <details className="mt-1 text-xs text-muted-foreground">
          <summary className="cursor-pointer py-1 select-none">{s.details}</summary>
          {match && (
            <p className="mt-1">
              <span className="font-medium">{s.reason}:</span> {match.reason}
            </p>
          )}
          <blockquote className="mt-1 border-l-2 pl-2 font-mono">{line.sourceText}</blockquote>
        </details>
      </TableCell>
      <TableCell className="whitespace-nowrap">
        {formatPen(toCents(line.price))}
        {s.perPack(line.packSize)}
        <div className="text-xs text-muted-foreground">
          {line.includesIgv ? s.withIgv : s.withoutIgv}
        </div>
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {formatPen(Math.round(unitPriceCents(toOffer(line))))}
      </TableCell>
      <TableCell className="text-right">
        {line.stockPacks === null ? (
          <span className="text-muted-foreground">{s.stockUnknown}</span>
        ) : (
          s.packs(line.stockPacks, line.packSize)
        )}
      </TableCell>
      <TableCell>{match ? <VerdictBadge verdict={match.verdict} /> : "—"}</TableCell>
    </TableRow>
  );
}

function Header() {
  const s = strings.offers;
  return (
    <TableHeader>
      <TableRow>
        <TableHead>{s.supplier}</TableHead>
        <TableHead>{s.product}</TableHead>
        <TableHead>{s.written}</TableHead>
        <TableHead className="text-right">{s.perUnit}</TableHead>
        <TableHead className="text-right">{s.stock}</TableHead>
        <TableHead>{s.verdict}</TableHead>
      </TableRow>
    </TableHeader>
  );
}

export function OffersTable(props: {
  request: RequestItem[];
  suppliers: Supplier[];
  lines: QuoteLine[];
  matches: Match[];
}) {
  const supplierById = new Map(props.suppliers.map((s) => [s.id, s]));
  const matchByLine = new Map(props.matches.map((m) => [m.lineId, m]));
  const { byItem, unmatched } = groupLines(props.request, props.lines, props.matches);

  return (
    <div className="space-y-6">
      {props.request.map((item) => {
        const lines = byItem.get(item.id) ?? [];
        return (
          <div key={item.id}>
            <h3 className="font-medium">
              {item.id} · {item.product}{" "}
              <span className="font-normal text-muted-foreground">
                — {item.spec} · {item.quantity} {UNIT_LABELS[item.unit]}
              </span>
            </h3>
            {lines.length === 0 ? (
              <p className="text-sm text-muted-foreground">{strings.offers.noOffers}</p>
            ) : (
              <Table>
                <Header />
                <TableBody>
                  {lines.map((line) => (
                    <OfferRow
                      key={line.lineId}
                      line={line}
                      match={matchByLine.get(line.lineId)}
                      supplier={supplierById.get(line.supplierId)}
                    />
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        );
      })}
      {unmatched.length > 0 && (
        <div>
          <h3 className="font-medium">{strings.offers.unmatched}</h3>
          <Table>
            <Header />
            <TableBody>
              {unmatched.map((line) => (
                <OfferRow
                  key={line.lineId}
                  line={line}
                  supplier={supplierById.get(line.supplierId)}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
