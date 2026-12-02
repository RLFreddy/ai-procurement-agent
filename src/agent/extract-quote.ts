import "server-only";
import { z } from "zod";
import { type QuoteLine, QuoteLineSchema, type RequestItem, type SupplierId } from "@/domain/types";
import { checkGrounding } from "./grounding";
import { EXTRACTION_SYSTEM, extractionPrompt, extractionSchema } from "./prompts";
import { lineNumber, type Segment, splitSegments } from "./segments";
import type { StructuredCall } from "./structured-call";

/** Retries only re-ask the lines that failed; after this many, a failing line is dropped. */
export const MAX_RETRIES = 2;

/** A money amount written in the text ("S/ 152.00", "US$ 10"). Such a line cannot be "not an offer". */
const WRITTEN_PRICE = /(S\/|US\$|\$)\s*\d/;

type ExtractedOffer = z.infer<ReturnType<typeof extractionSchema>>["entries"][number]["offer"];
type Checked = { ok: true; line: QuoteLine | null } | { ok: false; problem: string };

/**
 * Reads one supplier quote with the LLM. Code numbers the lines, requires one answer per line,
 * validates every offer (schema, unit of the chosen item, numbers written on the line) and asks
 * again only for the lines that failed.
 */
export async function extractQuote(
  call: StructuredCall,
  input: { supplierId: SupplierId; rawText: string; isTable: boolean; request: RequestItem[] },
): Promise<{ lines: QuoteLine[]; warnings: string[] }> {
  const segments = splitSegments(input.rawText);
  const itemIds = input.request.map((i) => i.id);
  if (segments.length === 0 || itemIds.length === 0) return { lines: [], warnings: [] };

  const schema = extractionSchema(
    segments.map((s) => s.id) as [string, ...string[]],
    itemIds as [string, ...string[]],
  );
  const accepted = new Map<string, QuoteLine | null>();
  const problems = new Map(segments.map((s) => [s.id, "El modelo no respondió por esta línea."]));

  for (let attempt = 0; attempt <= MAX_RETRIES && problems.size > 0; attempt++) {
    const only =
      attempt === 0 ? undefined : [...problems].map(([id, problem]) => ({ id, problem }));
    const { entries } = await call({
      name:
        attempt === 0
          ? `extract-${input.supplierId}`
          : `extract-${input.supplierId}-retry${attempt}`,
      system: EXTRACTION_SYSTEM,
      prompt: extractionPrompt({ ...input, segments, only }),
      schema,
    });
    const answered = new Set<string>();
    for (const { segmentId, offer } of entries) {
      if (!problems.has(segmentId) || answered.has(segmentId)) continue;
      answered.add(segmentId);
      const index = segments.findIndex((s) => s.id === segmentId);
      const checked = checkOffer(offer, segments[index], index, input);
      if (checked.ok) {
        accepted.set(segmentId, checked.line);
        problems.delete(segmentId);
      } else {
        problems.set(segmentId, checked.problem);
      }
    }
  }

  const lines = segments
    .flatMap((s) => {
      const line = accepted.get(s.id);
      return line ? [line] : [];
    })
    .map((line, k) => ({ ...line, lineId: `${input.supplierId}-${k}` }));
  const warnings = [...problems].map(
    ([id, problem]) =>
      `Proveedor ${input.supplierId}, línea ${lineNumber(id)}: no se pudo leer. ${problem}`,
  );
  return { lines, warnings };
}

function checkOffer(
  offer: ExtractedOffer,
  segment: Segment,
  index: number,
  input: { supplierId: SupplierId; rawText: string; isTable: boolean; request: RequestItem[] },
): Checked {
  if (offer === null) {
    if (input.isTable && index > 0) {
      return { ok: false, problem: "Es una fila de la tabla de precios: debe leerse como oferta." };
    }
    if (WRITTEN_PRICE.test(segment.text)) {
      return { ok: false, problem: "La línea tiene un precio escrito: debe leerse como oferta." };
    }
    return { ok: true, line: null };
  }
  const parsed = QuoteLineSchema.safeParse({
    ...offer,
    lineId: segment.id,
    supplierId: input.supplierId,
    sourceText: segment.text,
  });
  if (!parsed.success) {
    return { ok: false, problem: `Datos inválidos (${z.prettifyError(parsed.error)}).` };
  }
  const item = input.request.find((i) => i.id === parsed.data.requestItemId);
  if (item && item.unit !== parsed.data.baseUnit) {
    return {
      ok: false,
      problem: `La unidad "${parsed.data.baseUnit}" no es la del producto ${item.id} ("${item.unit}").`,
    };
  }
  const grounding = checkGrounding(parsed.data, input.rawText);
  return grounding.ok ? { ok: true, line: parsed.data } : { ok: false, problem: grounding.reason };
}
