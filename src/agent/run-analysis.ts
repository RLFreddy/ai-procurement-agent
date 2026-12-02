import "server-only";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { ItemPlan } from "@/domain/optimize";
import type { PurchaseOrder } from "@/domain/orders";
import { parseRequest, parseSuppliers } from "@/domain/parse-inputs";
import { planPurchase } from "@/domain/plan-purchase";
import type { Match, QuoteLine, RequestItem, Supplier, SupplierId } from "@/domain/types";
import type { Env } from "@/env";
import { extractQuote } from "./extract-quote";
import { matchProducts } from "./match-products";
import { createStructuredCall, type LlmCache, type StructuredCall } from "./structured-call";

export const DATA_FILES = {
  request: "solicitud_compra.csv",
  suppliers: "proveedores.csv",
  quotes: {
    A: "cotizacion_proveedor_A.csv",
    B: "cotizacion_proveedor_B.csv",
    C: "cotizacion_proveedor_C.txt",
  } satisfies Record<SupplierId, string>,
};

export type AnalysisResult = {
  inputHash: string;
  request: RequestItem[];
  suppliers: Supplier[];
  lines: QuoteLine[];
  matches: Match[];
  plans: ItemPlan[];
  explanations: Record<string, string>;
  orders: PurchaseOrder[];
  /** Quote lines that could not be read, in Spanish. */
  warnings: string[];
};

export type AnalysisDeps = {
  call: StructuredCall;
  readData: (file: string) => Promise<string>;
};

export class MissingApiKeyError extends Error {
  constructor() {
    super("Falta OPENROUTER_API_KEY en .env");
    this.name = "MissingApiKeyError";
  }
}

/** Real dependencies: OpenRouter (with optional cache) and the files in data/. */
export function loadAnalysisDeps(
  config: Pick<Env, "OPENROUTER_API_KEY" | "AI_MODEL">,
  cache?: LlmCache,
): AnalysisDeps {
  if (!config.OPENROUTER_API_KEY) throw new MissingApiKeyError();
  return {
    call: createStructuredCall({
      apiKey: config.OPENROUTER_API_KEY,
      model: config.AI_MODEL,
      cache,
    }),
    readData: (file) => readFile(path.join(process.cwd(), "data", file), "utf8"),
  };
}

/** The fixed workflow: read files → LLM extracts (×3) → LLM matches → code plans. */
export async function runAnalysis(deps: AnalysisDeps): Promise<AnalysisResult> {
  const supplierIds = Object.keys(DATA_FILES.quotes) as SupplierId[];
  const [requestCsv, suppliersCsv, ...quotes] = await Promise.all([
    deps.readData(DATA_FILES.request),
    deps.readData(DATA_FILES.suppliers),
    ...supplierIds.map((id) => deps.readData(DATA_FILES.quotes[id])),
  ]);
  const inputHash = createHash("sha256")
    .update([requestCsv, suppliersCsv, ...quotes].join("\u0000"))
    .digest("hex");

  const request = parseRequest(requestCsv);
  const suppliers = parseSuppliers(suppliersCsv);

  const extracted = await Promise.all(
    supplierIds.map((supplierId, i) =>
      extractQuote(deps.call, {
        supplierId,
        rawText: quotes[i],
        isTable: DATA_FILES.quotes[supplierId].endsWith(".csv"),
        request,
      }),
    ),
  );
  const lines = extracted.flatMap((e) => e.lines);
  const matches = await matchProducts(deps.call, { request, lines });
  const plan = planPurchase({ request, suppliers, lines, matches });

  return {
    inputHash,
    request,
    suppliers,
    lines,
    matches,
    ...plan,
    warnings: extracted.flatMap((e) => e.warnings),
  };
}
