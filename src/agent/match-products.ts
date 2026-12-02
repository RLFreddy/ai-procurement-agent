import "server-only";
import type { z } from "zod";
import type { Match, QuoteLine, RequestItem } from "@/domain/types";
import { MAX_RETRIES } from "./extract-quote";
import { MATCHING_SYSTEM, matchingPrompt, matchingSchema, requestAttributes } from "./prompts";
import type { StructuredCall } from "./structured-call";
import { normalizeText } from "./text";

export { requestAttributes };

type Judgment = z.infer<ReturnType<typeof matchingSchema>>["matches"][number];
type Attribute = { id: string; label: string };

/**
 * Asks the LLM which requested item each line is and, for each attribute of that item, whether
 * the offer states it. Code turns those checks into the verdict, so the same checks always give
 * the same verdict. Lines the model skips are asked again; still missing means doubtful.
 */
export async function matchProducts(
  call: StructuredCall,
  input: { request: RequestItem[]; lines: QuoteLine[] },
): Promise<Match[]> {
  if (input.lines.length === 0 || input.request.length === 0) return [];
  const attributes = new Map(input.request.map((item) => [item.id, requestAttributes(item)]));
  const schema = matchingSchema(
    input.lines.map((l) => l.lineId) as [string, ...string[]],
    input.request.map((i) => i.id) as [string, ...string[]],
    [...attributes.values()].flat().map((a) => a.id) as [string, ...string[]],
  );

  const judgments = new Map<string, Judgment>();
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const pending = input.lines.filter((l) => !judgments.has(l.lineId));
    if (pending.length === 0) break;
    const { matches } = await call({
      name: attempt === 0 ? "match" : `match-retry${attempt}`,
      system: MATCHING_SYSTEM,
      prompt: matchingPrompt({ request: input.request, lines: pending }),
      schema,
    });
    const pendingIds = new Set(pending.map((l) => l.lineId));
    for (const m of matches) {
      if (pendingIds.has(m.lineId) && !judgments.has(m.lineId)) judgments.set(m.lineId, m);
    }
  }

  return input.lines.flatMap((line) => {
    const match = decide(line, judgments.get(line.lineId), attributes);
    return match ? [match] : [];
  });
}

function decide(
  line: QuoteLine,
  judgment: Judgment | undefined,
  attributes: Map<string, Attribute[]>,
): Match | null {
  const readAs = line.requestItemId;
  const base = { lineId: line.lineId };
  if (!judgment) {
    return readAs
      ? { ...base, requestItemId: readAs, verdict: "doubtful", reason: "Sin evaluación del modelo" }
      : null;
  }
  const chosen = judgment.requestItemId;
  if (chosen === "none") {
    return readAs
      ? {
          ...base,
          requestItemId: readAs,
          verdict: "reject",
          reason: "No corresponde a ninguno de los productos solicitados.",
        }
      : null;
  }
  if (readAs && readAs !== chosen) {
    return {
      ...base,
      requestItemId: readAs,
      verdict: "doubtful",
      reason: `Al leerla se asoció a ${readAs}, pero la evaluación la asocia a ${chosen}; revisar.`,
    };
  }

  // A match or contradiction counts only if its evidence is written in the supplier's own text;
  // otherwise the model may have filled a gap, so the attribute is treated as not stated. If the
  // model answers twice for one attribute, a supported contradiction wins.
  const quote = words(line.sourceText);
  const checks = (attributes.get(chosen) ?? []).map((attribute) => {
    const supported = judgment.checks.filter(
      (c) => c.attributeId === attribute.id && supports(c, attribute.label, quote),
    );
    const check =
      supported.find((c) => c.status === "contradicts") ??
      supported.find((c) => c.status === "match");
    return { label: attribute.label, status: check?.status ?? "not_stated", reason: check?.reason };
  });
  const contradicted = checks.filter((c) => c.status === "contradicts");
  if (contradicted.length > 0) {
    const reason = contradicted.map((c) => `No cumple "${c.label}": ${c.reason}`).join(" ");
    return { ...base, requestItemId: chosen, verdict: "reject", reason };
  }
  if (!readAs) {
    // Read as no requested item, yet nothing contradicts the item the matcher chose: a person decides.
    return {
      ...base,
      requestItemId: chosen,
      verdict: "doubtful",
      reason: `Al leerla no se asoció a ningún producto; la evaluación la asocia a ${chosen}; revisar.`,
    };
  }
  const missing = checks.filter((c) => c.status === "not_stated");
  if (missing.length > 0) {
    const labels = missing.map((c) => `"${c.label}"`).join(", ");
    return { ...base, requestItemId: chosen, verdict: "doubtful", reason: `No indica: ${labels}.` };
  }
  const labels = checks.map((c) => c.label).join(", ");
  return { ...base, requestItemId: chosen, verdict: "accept", reason: `Cumple: ${labels}.` };
}

/** Text as a run of whole words between spaces, so a search can only match whole words. */
const words = (text: string) =>
  ` ${normalizeText(text)
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()} `;
const numbers = (text: string) => normalizeText(text).match(/\d+/g) ?? [];

/**
 * Whether a check's evidence backs it: whole words of the quote, with a letter and at least three
 * characters (a bare number may be the price or stock column), and for a match, every number of
 * the attribute ("75 g/m²", "500 hojas").
 */
function supports(check: Judgment["checks"][number], label: string, quote: string): boolean {
  if (check.status === "not_stated") return false;
  const evidence = words(check.evidence).trim();
  if (evidence.length < 3 || !/\p{L}/u.test(evidence) || !quote.includes(` ${evidence} `)) {
    return false;
  }
  const stated = new Set(numbers(check.evidence));
  return check.status === "contradicts" || numbers(label).every((n) => stated.has(n));
}
