import "server-only";

/** One non-empty line of a quote, numbered by its line in the file (L1, L2, ...). */
export type Segment = { id: string; text: string };

/**
 * Code owns the list of lines: the model must answer for each one by id, so a skipped
 * line is detected instead of silently lost.
 */
export function splitSegments(rawText: string): Segment[] {
  return rawText.split(/\r?\n/).flatMap((line, index) => {
    const text = line.trim();
    return text ? [{ id: `L${index + 1}`, text }] : [];
  });
}

/** "L12" → 12, for messages in Spanish. */
export const lineNumber = (segmentId: string) => Number(segmentId.slice(1));
