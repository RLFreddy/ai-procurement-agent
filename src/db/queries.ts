import "server-only";
import { desc, eq, inArray } from "drizzle-orm";
import type { PurchaseOrder } from "@/domain/orders";
import type { Db } from "./connection";
import { approvals, llmCache, orders, runs } from "./schema";

export type NewRun = Omit<typeof runs.$inferInsert, "id" | "createdAt">;
export type Approval = typeof approvals.$inferSelect;
export type OrderView = typeof orders.$inferSelect & { approval: Approval | null };
export type RunView = { run: typeof runs.$inferSelect; orders: OrderView[] };

export type DecideInput = {
  orderId: string;
  decision: "approved" | "rejected";
  decidedBy: string;
  note?: string;
};
export type DecideResult = { ok: true } | { ok: false; reason: "already_decided" | "not_found" };

/** Saves a run and its draft orders in one transaction. */
export async function saveRun(
  db: Db,
  run: NewRun,
  drafts: PurchaseOrder[],
): Promise<{ runId: string; orderIds: string[] }> {
  return db.transaction(async (tx) => {
    const [saved] = await tx.insert(runs).values(run).returning({ id: runs.id });
    if (drafts.length === 0) return { runId: saved.id, orderIds: [] };
    const rows = await tx
      .insert(orders)
      .values(
        drafts.map((o) => ({
          runId: saved.id,
          supplierId: o.supplier.id,
          supplier: o.supplier,
          lines: o.lines,
          subtotalCents: o.subtotalCents,
          igvCents: o.igvCents,
          totalCents: o.totalCents,
        })),
      )
      .returning({ id: orders.id });
    return { runId: saved.id, orderIds: rows.map((r) => r.id) };
  });
}

/** The most recent run with its orders (by supplier id) and their decisions. */
export async function getLatestRun(db: Db): Promise<RunView | null> {
  const [run] = await db.select().from(runs).orderBy(desc(runs.createdAt)).limit(1);
  if (!run) return null;

  const orderRows = await db
    .select()
    .from(orders)
    .where(eq(orders.runId, run.id))
    .orderBy(orders.supplierId);
  const decisions = orderRows.length
    ? await db
        .select()
        .from(approvals)
        .where(
          inArray(
            approvals.orderId,
            orderRows.map((o) => o.id),
          ),
        )
    : [];
  const byOrder = new Map(decisions.map((d) => [d.orderId, d]));

  return { run, orders: orderRows.map((o) => ({ ...o, approval: byOrder.get(o.id) ?? null })) };
}

/** One order with its decision (for the print page). */
export async function getOrder(db: Db, orderId: string): Promise<OrderView | null> {
  const [row] = await db
    .select({ order: orders, approval: approvals })
    .from(orders)
    .leftJoin(approvals, eq(approvals.orderId, orders.id))
    .where(eq(orders.id, orderId))
    .limit(1);
  return row ? { ...row.order, approval: row.approval } : null;
}

function pgErrorCode(error: unknown): string | undefined {
  const e = error as { code?: string; cause?: { code?: string } };
  return e?.cause?.code ?? e?.code;
}

/**
 * Records a person's decision. The primary key on order_id makes a second decision fail,
 * even when two requests arrive at the same moment.
 */
export async function decideOrder(db: Db, input: DecideInput): Promise<DecideResult> {
  try {
    await db.insert(approvals).values({
      orderId: input.orderId,
      decision: input.decision,
      decidedBy: input.decidedBy,
      note: input.note ?? null,
    });
    return { ok: true };
  } catch (error) {
    const code = pgErrorCode(error);
    if (code === "23505") return { ok: false, reason: "already_decided" };
    if (code === "23503") return { ok: false, reason: "not_found" };
    throw error;
  }
}

export async function getCached(db: Db, key: string): Promise<unknown | null> {
  const [row] = await db.select().from(llmCache).where(eq(llmCache.key, key)).limit(1);
  return row?.response ?? null;
}

export async function putCached(db: Db, key: string, response: unknown): Promise<void> {
  await db.insert(llmCache).values({ key, response }).onConflictDoNothing();
}
