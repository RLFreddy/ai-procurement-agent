"use server";

import { refresh } from "next/cache";
import { PROMPT_VERSION } from "@/agent/prompts";
import { loadAnalysisDeps, MissingApiKeyError, runAnalysis } from "@/agent/run-analysis";
import { db } from "@/db/client";
import { decideOrder, getCached, putCached, saveRun } from "@/db/queries";
import { env } from "@/env";
import { strings } from "@/ui/strings";
import { DecideOrderSchema } from "./action-schemas";

export type ActionResult = { ok: true } | { ok: false; error: string };

// No login in this prototype (see DECISIONS): anyone who can open the page can decide.
// Inputs are still validated here because server actions are reachable by direct POST.

export async function runAnalysisAction(): Promise<ActionResult> {
  try {
    const deps = loadAnalysisDeps(env, {
      get: (key) => getCached(db, key),
      put: (key, value) => putCached(db, key, value),
    });
    const { inputHash, orders, ...result } = await runAnalysis(deps);
    await saveRun(
      db,
      {
        inputHash,
        model: env.AI_MODEL,
        promptVersion: PROMPT_VERSION,
        status: "completed",
        result,
      },
      orders,
    );
    refresh();
    return { ok: true };
  } catch (error) {
    if (error instanceof MissingApiKeyError) return { ok: false, error: error.message };
    console.error("Analysis failed:", error);
    return { ok: false, error: strings.errors.analysisFailed };
  }
}

export async function decideOrderAction(input: unknown): Promise<ActionResult> {
  const parsed = DecideOrderSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? strings.errors.invalidInput,
    };
  }
  const result = await decideOrder(db, parsed.data);
  if (!result.ok) {
    return {
      ok: false,
      error:
        result.reason === "already_decided"
          ? strings.errors.alreadyDecided
          : strings.errors.orderNotFound,
    };
  }
  refresh();
  return { ok: true };
}
