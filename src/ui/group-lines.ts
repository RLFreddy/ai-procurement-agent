import type { Match, QuoteLine, RequestItem } from "@/domain/types";

/**
 * Groups quote lines by requested item for the offers table. A line goes under the item its match
 * names (the evaluation may place a line the reading left without one); otherwise under the item
 * from the reading; lines with neither are kept apart.
 */
export function groupLines(
  request: RequestItem[],
  lines: QuoteLine[],
  matches: Match[],
): { byItem: Map<string, QuoteLine[]>; unmatched: QuoteLine[] } {
  const matchByLine = new Map(matches.map((m) => [m.lineId, m]));
  const byItem = new Map<string, QuoteLine[]>(request.map((item) => [item.id, []]));
  const unmatched: QuoteLine[] = [];
  for (const line of lines) {
    const itemId = matchByLine.get(line.lineId)?.requestItemId ?? line.requestItemId;
    const group = itemId ? byItem.get(itemId) : undefined;
    if (group) group.push(line);
    else unmatched.push(line);
  }
  return { byItem, unmatched };
}
