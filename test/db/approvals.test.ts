import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/connection";
import { decideOrder, getLatestRun, getOrder, saveRun } from "@/db/queries";
import { approvals, llmCache, orders, runs } from "@/db/schema";
import { parseRequest, parseSuppliers } from "@/domain/parse-inputs";
import { planPurchase } from "@/domain/plan-purchase";
import { caseMatches } from "../fixtures/matches";
import { caseQuoteLines } from "../fixtures/quote-lines";
import { TEST_DATABASE_URL } from "./setup";

const { db, close } = createDb(TEST_DATABASE_URL);
afterAll(close);

const data = (file: string) => readFileSync(new URL(`../../data/${file}`, import.meta.url), "utf8");
const plan = planPurchase({
  request: parseRequest(data("solicitud_compra.csv")),
  suppliers: parseSuppliers(data("proveedores.csv")),
  lines: caseQuoteLines,
  matches: caseMatches,
});

const newRun = {
  inputHash: "test-hash",
  model: "test-model",
  promptVersion: "test",
  status: "completed" as const,
  result: { note: "test" },
};

beforeEach(async () => {
  // approvals rows are immutable by design; the test DB is reset with TRUNCATE (not DELETE).
  await db.execute(sql`TRUNCATE ${approvals}, ${orders}, ${runs}, ${llmCache}`);
});

describe("runs and orders", () => {
  it("saves a run and reads it back with its orders", async () => {
    const { runId, orderIds } = await saveRun(db, newRun, plan.orders);
    expect(orderIds).toHaveLength(2);

    const view = await getLatestRun(db);
    expect(view?.run.id).toBe(runId);
    expect(view?.orders.map((o) => [o.supplierId, o.totalCents])).toEqual([
      ["B", 254880],
      ["C", 202842],
    ]);
    expect(view?.orders[0].supplier.name).toBe("Comercial Lima Norte E.I.R.L.");
    expect(view?.orders[0].approval).toBeNull();
  });

  it("returns null when there is no run yet", async () => {
    expect(await getLatestRun(db)).toBeNull();
  });
});

describe("getOrder", () => {
  it("returns one order with its decision", async () => {
    const { orderIds } = await saveRun(db, newRun, plan.orders);
    await decideOrder(db, { orderId: orderIds[1], decision: "rejected", decidedBy: "Ana" });
    const order = await getOrder(db, orderIds[1]);
    expect(order?.supplierId).toBe("C");
    expect(order?.approval?.decision).toBe("rejected");
  });

  it("returns null for an unknown order", async () => {
    expect(await getOrder(db, randomUUID())).toBeNull();
  });
});

describe("decideOrder", () => {
  it("stores exactly one decision when two arrive at the same time", async () => {
    const { orderIds } = await saveRun(db, newRun, plan.orders);
    const decide = (decidedBy: string) =>
      decideOrder(db, { orderId: orderIds[0], decision: "approved", decidedBy });

    const results = await Promise.all([decide("Ana"), decide("Luis")]);

    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok)).toEqual([{ ok: false, reason: "already_decided" }]);
    expect(await db.select().from(approvals)).toHaveLength(1);

    const view = await getLatestRun(db);
    expect(view?.orders[0].approval?.decision).toBe("approved");
  });

  it("reports an unknown order", async () => {
    const result = await decideOrder(db, {
      orderId: randomUUID(),
      decision: "rejected",
      decidedBy: "Ana",
    });
    expect(result).toEqual({ ok: false, reason: "not_found" });
  });

  it("refuses to update or delete a decision", async () => {
    const { orderIds } = await saveRun(db, newRun, plan.orders);
    await decideOrder(db, { orderId: orderIds[0], decision: "approved", decidedBy: "Ana" });

    // Drizzle wraps the Postgres error; the database message is on `cause`.
    const dbMessage = (query: Promise<unknown>) =>
      query.then(
        () => "no error",
        (error: { cause?: Error }) => error.cause?.message,
      );
    expect(await dbMessage(db.execute(sql`UPDATE approvals SET decided_by = 'x'`))).toBe(
      "approvals are immutable",
    );
    expect(await dbMessage(db.execute(sql`DELETE FROM approvals`))).toBe("approvals are immutable");
  });
});
