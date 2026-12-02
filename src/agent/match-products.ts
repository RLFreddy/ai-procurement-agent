import "server-only";
import type { Match, QuoteLine, RequestItem } from "@/domain/types";
import { MATCHING_SYSTEM, MatchingSchema, matchingPrompt } from "./prompts";
import type { StructuredCall } from "./structured-call";

/**
 * Asks the LLM whether each line meets its requested item. Code keeps exactly one verdict
 * per line with a request item; anything unknown is dropped, anything missing is doubtful.
 */
export async function matchProducts(
  call: StructuredCall,
  input: { request: RequestItem[]; lines: QuoteLine[] },
): Promise<Match[]> {
  const candidates = input.lines.filter((l) => l.requestItemId !== null);
  if (candidates.length === 0) return [];

  const { matches } = await call({
    name: "match",
    system: MATCHING_SYSTEM,
    prompt: matchingPrompt(input),
    schema: MatchingSchema,
  });

  const knownItems = new Set(input.request.map((i) => i.id));
  const byLine = new Map<string, Match>();
  for (const m of matches) {
    if (!knownItems.has(m.requestItemId) || byLine.has(m.lineId)) continue;
    byLine.set(m.lineId, m);
  }

  return candidates.map(
    (line) =>
      byLine.get(line.lineId) ?? {
        lineId: line.lineId,
        requestItemId: line.requestItemId as string,
        verdict: "doubtful",
        reason: "Sin evaluación del modelo",
      },
  );
}
