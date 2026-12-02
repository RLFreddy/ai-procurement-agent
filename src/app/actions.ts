"use server";

import { refresh } from "next/cache";
import { PROMPT_VERSION } from "@/agent/prompts";
import {
  InputFileError,
  loadAnalysisDeps,
  MissingApiKeyError,
  runAnalysis,
} from "@/agent/run-analysis";
import { db } from "@/db/client";
import { decideOrder, getCached, putCached, saveRun } from "@/db/queries";
import { MAX_UPLOADS, readUploads } from "@/domain/input-files";
import { env } from "@/env";
import { strings } from "@/ui/strings";
import { DecideOrderSchema } from "./action-schemas";

export type ActionResult = { ok: true } | { ok: false; error: string };

// No login in this prototype (see DECISIONS): anyone who can open the page can decide.
// Inputs are still validated here because server actions are reachable by direct POST.

export async function runAnalysisAction(formData?: FormData): Promise<ActionResult> {
  try {
    // Uploaded files are untrusted input: checked here, kept in memory, never written to disk.
    const sent = (formData?.getAll("files") ?? []).filter((f) => f instanceof File);
    const uploads = readUploads(
      await Promise.all(
        sent
          .slice(0, MAX_UPLOADS + 1)
          .map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })),
      ),
    );
    if (!uploads.ok) return { ok: false, error: uploads.error };

    const deps = loadAnalysisDeps(
      env,
      { get: (key) => getCached(db, key), put: (key, value) => putCached(db, key, value) },
      uploads.files,
    );
    const { inputHash, orders, inputs, ...result } = await runAnalysis(deps);
    await saveRun(
      db,
      {
        inputHash,
        model: env.AI_MODEL,
        promptVersion: PROMPT_VERSION,
        status: "completed",
        result: {
          ...result,
          inputs: inputs.map((file) => ({ ...file, uploaded: uploads.files.has(file.name) })),
        },
      },
      orders,
    );
    refresh();
    return { ok: true };
  } catch (error) {
    if (error instanceof MissingApiKeyError || error instanceof InputFileError) {
      return { ok: false, error: error.message };
    }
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
