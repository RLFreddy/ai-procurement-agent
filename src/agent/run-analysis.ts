import "server-only";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { ItemPlan } from "@/domain/optimize";
import type { PurchaseOrder } from "@/domain/orders";
import { parseRequest, parseSuppliers } from "@/domain/parse-inputs";
import { planPurchase } from "@/domain/plan-purchase";
import type { Match, QuoteLine, RequestItem, Supplier } from "@/domain/types";
import type { Env } from "@/env";
import { extractQuote } from "./extract-quote";
import { matchProducts } from "./match-products";
import { createStructuredCall, type LlmCache, type StructuredCall } from "./structured-call";

export const REQUEST_FILE = "solicitud_compra.csv";
export const SUPPLIERS_FILE = "proveedores.csv";
/** A supplier's quote is the file named after its code: cotizacion_proveedor_<code>.csv or .txt. */
const QUOTE_FILE = /^cotizacion_proveedor_([A-Z0-9]+)\.(csv|txt)$/;

/** One input file as it was read, kept with the result so the UI can show what was analysed. */
export type InputFile = {
  kind: "request" | "suppliers" | "quote";
  name: string;
  text: string;
  /** Only for quotes. */
  supplierId: string | null;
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
  /** Quote lines or files that could not be read, in Spanish. */
  warnings: string[];
  inputs: InputFile[];
};

export type AnalysisDeps = {
  call: StructuredCall;
  /** File names in the input folder. */
  listData: () => Promise<string[]>;
  readData: (file: string) => Promise<string>;
};

const DATA_DIR = path.join(process.cwd(), "data");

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
    listData: () => readdir(DATA_DIR),
    readData: (file) => readFile(path.join(DATA_DIR, file), "utf8"),
  };
}

/** The fixed workflow: read files → LLM extracts (one call per supplier) → LLM matches → code plans. */
export async function runAnalysis(deps: AnalysisDeps): Promise<AnalysisResult> {
  const [requestCsv, suppliersCsv, files] = await Promise.all([
    deps.readData(REQUEST_FILE),
    deps.readData(SUPPLIERS_FILE),
    deps.listData(),
  ]);
  const request = parseRequest(requestCsv);
  const suppliers = parseSuppliers(suppliersCsv);

  // Suppliers come from proveedores.csv; each one's quote is found by its file name.
  const warnings: string[] = [];
  const quoteFiles = new Map<string, string>();
  for (const file of [...files].sort()) {
    const supplierId = QUOTE_FILE.exec(file)?.[1];
    if (!supplierId) continue;
    if (!suppliers.some((s) => s.id === supplierId)) {
      warnings.push(
        `${file}: el proveedor ${supplierId} no está en ${SUPPLIERS_FILE}; no se leyó.`,
      );
    } else if (quoteFiles.has(supplierId)) {
      warnings.push(`${file}: el proveedor ${supplierId} ya tiene otra cotización; no se leyó.`);
    } else {
      quoteFiles.set(supplierId, file);
    }
  }
  for (const s of suppliers) {
    if (!quoteFiles.has(s.id)) {
      warnings.push(`Proveedor ${s.id}: no se encontró su archivo de cotización.`);
    }
  }

  const quotes = await Promise.all(
    [...quoteFiles].map(async ([supplierId, name]) => ({
      supplierId,
      name,
      text: await deps.readData(name),
    })),
  );
  const inputs: InputFile[] = [
    { kind: "request", name: REQUEST_FILE, text: requestCsv, supplierId: null },
    { kind: "suppliers", name: SUPPLIERS_FILE, text: suppliersCsv, supplierId: null },
    ...quotes.map((q) => ({ kind: "quote" as const, ...q })),
  ];
  const inputHash = createHash("sha256")
    .update(inputs.flatMap((f) => [f.name, f.text]).join("\u0000"))
    .digest("hex");

  const extracted = await Promise.all(
    quotes.map((quote) =>
      extractQuote(deps.call, {
        supplierId: quote.supplierId,
        rawText: quote.text,
        isTable: quote.name.endsWith(".csv"),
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
    warnings: [...warnings, ...extracted.flatMap((e) => e.warnings)],
    inputs,
  };
}
