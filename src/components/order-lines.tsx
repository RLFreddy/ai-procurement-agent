import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatPen } from "@/domain/money";
import type { OrderLine } from "@/domain/orders";
import { strings, UNIT_LABELS } from "@/ui/strings";

/** Order lines with subtotal, IGV and total. Shared by the order card and the print page. */
export function OrderLines(props: {
  lines: OrderLine[];
  subtotalCents: number;
  igvCents: number;
  totalCents: number;
}) {
  const s = strings.orders;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{s.item}</TableHead>
          <TableHead>{s.description_}</TableHead>
          <TableHead className="text-right">{s.quantity}</TableHead>
          <TableHead className="text-right">{s.packPrice}</TableHead>
          <TableHead className="text-right">{s.lineTotal}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {props.lines.map((line) => (
          <TableRow key={`${line.requestItemId}-${line.description}`}>
            <TableCell>{line.requestItemId}</TableCell>
            <TableCell className="whitespace-normal">{line.description}</TableCell>
            <TableCell className="text-right whitespace-nowrap">
              {line.packs}
              {line.packSize > 1 && (
                <span className="text-muted-foreground">
                  {" "}
                  ({line.packs * line.packSize} {UNIT_LABELS[line.unit]})
                </span>
              )}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {formatPen(line.packPriceCents)}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {formatPen(line.lineTotalCents)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell colSpan={4} className="text-right">
            {s.subtotal}
          </TableCell>
          <TableCell className="text-right tabular-nums">
            {formatPen(props.subtotalCents)}
          </TableCell>
        </TableRow>
        <TableRow>
          <TableCell colSpan={4} className="text-right">
            {s.igv}
          </TableCell>
          <TableCell className="text-right tabular-nums">{formatPen(props.igvCents)}</TableCell>
        </TableRow>
        <TableRow>
          <TableCell colSpan={4} className="text-right font-semibold">
            {s.total}
          </TableCell>
          <TableCell className="text-right tabular-nums font-semibold">
            {formatPen(props.totalCents)}
          </TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );
}
