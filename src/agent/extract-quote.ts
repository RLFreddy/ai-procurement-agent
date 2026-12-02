import "server-only";
import { z } from "zod";
import { type QuoteLine, QuoteLineSchema, type RequestItem, type SupplierId } from "@/domain/types";
import { checkGrounding } from "./grounding";
import { EXTRACTION_SYSTEM, ExtractionSchema, extractionPrompt } from "./prompts";
import type { StructuredCall } from "./structured-call";

/**
 * Reads one supplier quote with the LLM. Code assigns ids, validates every rule and
 * drops any line whose citation or numbers are not in the file.
 */
export async function extractQuote(
  call: StructuredCall,
  input: { supplierId: SupplierId; rawText: string; request: RequestItem[] },
): Promise<{ lines: QuoteLine[]; warnings: string[] }> {
  const { lines: raw } = await call({
    name: `extract-${input.supplierId}`,
    system: EXTRACTION_SYSTEM,
    prompt: extractionPrompt(input),
    schema: ExtractionSchema,
  });

  const knownItems = new Set(input.request.map((i) => i.id));
  const lines: QuoteLine[] = [];
  const warnings: string[] = [];

  raw.forEach((candidate, index) => {
    const label = `Proveedor ${input.supplierId}, "${candidate.description}"`;
    const parsed = QuoteLineSchema.safeParse({
      ...candidate,
      lineId: `${input.supplierId}-${index}`,
      supplierId: input.supplierId,
      requestItemId:
        candidate.requestItemId && knownItems.has(candidate.requestItemId)
          ? candidate.requestItemId
          : null,
    });
    if (!parsed.success) {
      warnings.push(
        `${label}: línea descartada, datos inválidos (${z.prettifyError(parsed.error)}).`,
      );
      return;
    }
    const grounding = checkGrounding(parsed.data, input.rawText);
    if (!grounding.ok) {
      warnings.push(`${label}: línea descartada. ${grounding.reason}`);
      return;
    }
    lines.push(parsed.data);
  });

  return { lines, warnings };
}
