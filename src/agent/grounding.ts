import "server-only";
import type { QuoteLine } from "@/domain/types";

export type GroundingResult = { ok: true } | { ok: false; reason: string };

const normalizeSpace = (text: string) => text.replace(/\s+/g, " ").trim();

/**
 * Every number a person could read in `text`. Generous on purpose: "15.50,500" (a CSV row)
 * yields 15.5 and 500, "17,70" yields 17.7 (decimal comma), "1,234.50" and "1 234,50" yield 1234.5.
 */
export function numbersIn(text: string): number[] {
  const found = new Set<number>();
  const add = (value: string) => {
    const n = Number(value);
    if (value !== "" && Number.isFinite(n)) found.add(n);
  };
  const cleaned = text.replace(/S\//g, " ");
  // "1 216,00": a space as thousands separator (SI style), read as one more candidate.
  const joined = cleaned
    .match(/\b\d{1,3}(?: \d{3})+(?:[.,]\d+)?\b/g)
    ?.map((t) => t.replace(/ /g, ""));
  for (const token of [...(cleaned.match(/\d+(?:[.,]\d+)*/g) ?? []), ...(joined ?? [])]) {
    for (const part of token.split(",")) add(part);
    if (/^\d+,\d{1,2}$/.test(token)) add(token.replace(",", "."));
    if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(token)) add(token.replace(/,/g, ""));
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(token)) add(token.replace(/\./g, "").replace(",", "."));
  }
  return [...found];
}

const contains = (numbers: number[], value: number) =>
  numbers.some((n) => Math.abs(n - value) < 1e-9);

/** Checks that a line read by the LLM is backed by text that really is in the quote file. */
export function checkGrounding(line: QuoteLine, rawText: string): GroundingResult {
  const citation = normalizeSpace(line.sourceText);
  if (!citation || !normalizeSpace(rawText).includes(citation)) {
    return { ok: false, reason: "La cita no aparece en el archivo del proveedor." };
  }

  const numbers = numbersIn(citation);
  if (!contains(numbers, line.price)) {
    return { ok: false, reason: `El precio ${line.price} no aparece en la cita.` };
  }
  if (line.stockPacks !== null && !contains(numbers, line.stockPacks)) {
    return { ok: false, reason: `El stock ${line.stockPacks} no aparece en la cita.` };
  }
  const isDozen = line.packSize === 12 && /docena/i.test(citation);
  if (line.packSize !== 1 && !isDozen && !contains(numbers, line.packSize)) {
    return {
      ok: false,
      reason: `El tamaño de presentación ${line.packSize} no aparece en la cita.`,
    };
  }
  return { ok: true };
}
