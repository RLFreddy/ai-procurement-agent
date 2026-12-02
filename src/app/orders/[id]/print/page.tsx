import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OrderStatus } from "@/components/order-card";
import { OrderLines } from "@/components/order-lines";
import { PrintButton } from "@/components/print-button";
import { db } from "@/db/client";
import { getOrder } from "@/db/queries";
import { formatDateTime, strings } from "@/ui/strings";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function PrintableOrder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = UUID.test(id) ? await getOrder(db, id) : null;
  if (!order) notFound();
  const { supplier } = order;
  const s = strings.orders;

  return (
    <article className="space-y-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">
            {strings.print.title} · {s.order(order.supplierId)}
          </h1>
          <p className="font-mono text-xs text-muted-foreground">{order.id}</p>
        </div>
        <OrderStatus order={order} />
      </header>
      <section className="text-sm">
        <p className="font-medium">{supplier.name}</p>
        <p>
          {s.contact}: {supplier.contact} · {supplier.email}
        </p>
        <p>
          {s.payment}: {supplier.paymentTerms} · {s.delivery(supplier.deliveryHours)}
        </p>
      </section>
      <OrderLines
        lines={order.lines}
        subtotalCents={order.subtotalCents}
        igvCents={order.igvCents}
        totalCents={order.totalCents}
      />
      {order.approval?.decision === "approved" ? (
        <p className="text-sm">
          {s.status.approved}{" "}
          {s.decidedBy(order.approval.decidedBy, formatDateTime(order.approval.decidedAt))}
        </p>
      ) : (
        <p className="text-sm font-medium text-destructive">{strings.print.notApproved}</p>
      )}
    </article>
  );
}

export default function PrintOrderPage(props: PageProps<"/orders/[id]/print">) {
  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 p-8">
      <nav className="flex gap-2 print:hidden">
        <Link href="/" className="text-sm underline underline-offset-4">
          {strings.print.back}
        </Link>
        <PrintButton />
      </nav>
      <Suspense>
        <PrintableOrder params={props.params} />
      </Suspense>
    </main>
  );
}
