import { PrinterIcon } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { OrderView } from "@/db/queries";
import { formatPen } from "@/domain/money";
import { formatDateTime, strings } from "@/ui/strings";
import { DecideDialog } from "./decide-dialog";
import { OrderLines } from "./order-lines";

export function OrderStatus({ order }: { order: OrderView }) {
  const s = strings.orders.status;
  if (!order.approval) return <Badge variant="outline">{s.draft}</Badge>;
  return order.approval.decision === "approved" ? (
    <Badge>{s.approved}</Badge>
  ) : (
    <Badge variant="destructive">{s.rejected}</Badge>
  );
}

export function OrderCard({ order }: { order: OrderView }) {
  const s = strings.orders;
  const { supplier, approval } = order;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          {s.order(order.supplierId)} · {supplier.name}
          <OrderStatus order={order} />
          <span className="ml-auto tabular-nums">{formatPen(order.totalCents)}</span>
        </CardTitle>
        <CardDescription>
          {s.contact}: {supplier.contact} ({supplier.email}) · {s.payment}: {supplier.paymentTerms}{" "}
          · {s.delivery(supplier.deliveryHours)}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <OrderLines
          lines={order.lines}
          subtotalCents={order.subtotalCents}
          igvCents={order.igvCents}
          totalCents={order.totalCents}
        />
      </CardContent>
      <CardFooter className="flex flex-wrap items-center gap-2">
        {approval ? (
          <p className="text-sm text-muted-foreground">
            {s.status[approval.decision]}{" "}
            {s.decidedBy(approval.decidedBy, formatDateTime(approval.decidedAt))}
            {approval.note ? ` — “${approval.note}”` : ""}
          </p>
        ) : (
          <>
            <DecideDialog orderId={order.id} supplierId={order.supplierId} decision="approved" />
            <DecideDialog orderId={order.id} supplierId={order.supplierId} decision="rejected" />
          </>
        )}
        <Button
          variant="ghost"
          className="ml-auto"
          nativeButton={false}
          render={<Link href={`/orders/${order.id}/print`} />}
        >
          <PrinterIcon />
          {s.print}
        </Button>
      </CardFooter>
    </Card>
  );
}
