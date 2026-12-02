// Small statistics helpers for the eval scripts (pnpm eval, pnpm eval:matching).

/** The number after `--runs` (default 1). Anything that is not a positive whole number is an error. */
export function runsFrom(argv: string[]): number {
  const at = argv.indexOf("--runs");
  if (at < 0) return 1;
  const runs = Number(argv[at + 1]);
  if (!Number.isInteger(runs) || runs < 1) {
    throw new Error("--runs needs a positive whole number, for example --runs 3");
  }
  return runs;
}

/** Wilson 95 % interval for k successes in n trials. */
export function wilson(k: number, n: number): [number, number] {
  if (n === 0) return [0, 1];
  const z = 1.96;
  const p = k / n;
  const center = (p + (z * z) / (2 * n)) / (1 + (z * z) / n);
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / (1 + (z * z) / n);
  return [Math.max(0, center - half), Math.min(1, center + half)];
}

export const VERDICTS = ["accept", "doubtful", "reject"] as const;
type V = (typeof VERDICTS)[number];

/**
 * Expected-against-got counts. A false accept (buying something that should not be bought) is the
 * costly error, so it is listed by case id. Runs of one case are not independent (temperature 0),
 * so false accepts and their denominator count each case once.
 */
export function confusion(results: { id: string; expected: V; got: V }[]) {
  const matrix = Object.fromEntries(
    VERDICTS.map((e) => [e, Object.fromEntries(VERDICTS.map((g) => [g, 0]))]),
  ) as Record<V, Record<V, number>>;
  for (const r of results) matrix[r.expected][r.got]++;
  return {
    matrix,
    correct: results.filter((r) => r.expected === r.got).length,
    falseAccepts: unique(results.filter((r) => r.got === "accept" && r.expected !== "accept")),
    shouldNotAccept: unique(results.filter((r) => r.expected !== "accept")).length,
  };
}

const unique = (rows: { id: string }[]) => [...new Set(rows.map((r) => r.id))];
