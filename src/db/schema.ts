import { sql } from "drizzle-orm";
import { check, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { OrderLine } from "@/domain/orders";
import type { Supplier } from "@/domain/types";

export const runs = pgTable("runs", {
  id: uuid().primaryKey().defaultRandom(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  inputHash: text().notNull(),
  model: text().notNull(),
  promptVersion: text().notNull(),
  status: text({ enum: ["completed", "failed"] }).notNull(),
  /** Lines, matches, plans, explanations and warnings of the analysis. */
  result: jsonb().notNull(),
});

export const orders = pgTable("orders", {
  id: uuid().primaryKey().defaultRandom(),
  runId: uuid()
    .notNull()
    .references(() => runs.id),
  supplierId: text().notNull(),
  /** Supplier data as it was when the order was drafted. */
  supplier: jsonb().$type<Supplier>().notNull(),
  lines: jsonb().$type<OrderLine[]>().notNull(),
  subtotalCents: integer().notNull(),
  igvCents: integer().notNull(),
  totalCents: integer().notNull(),
  emailSentAt: timestamp({ withTimezone: true }),
});

/** One decision per order (primary key). A trigger makes rows immutable. */
export const approvals = pgTable(
  "approvals",
  {
    orderId: uuid()
      .primaryKey()
      .references(() => orders.id),
    decision: text({ enum: ["approved", "rejected"] }).notNull(),
    decidedBy: text().notNull(),
    decidedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    note: text(),
  },
  (t) => [check("approvals_decision_check", sql`${t.decision} in ('approved', 'rejected')`)],
);

export const llmCache = pgTable("llm_cache", {
  key: text().primaryKey(),
  response: jsonb().notNull(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});
