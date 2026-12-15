/** Per-report facts parsed from a Markdown report. */
export interface ReportFacts {
  /** Report date from the filename, YYYY-MM-DD. */
  date: string;
  /** Articles analyzed, from Build Notes (null when absent). */
  articlesAnalyzed: number | null;
  /** Article count per source, from the Source Articles section. */
  sourceCounts: Record<string, number>;
  /** Model identifier from Build Notes (null when absent). */
  model: string | null;
  /** Prompt tokens from Build Notes (null when absent). */
  promptTokens: number | null;
  /** Completion tokens from Build Notes (null when absent). */
  completionTokens: number | null;
  /** Review time in minutes from Build Notes (null when absent). */
  reviewMinutes: number | null;
  /** Whether the report has a "What I'm Watching" section. */
  hasWatching: boolean;
  /** Word count of the whole Markdown file. */
  words: number;
}

/** Aggregate statistics across a set of reports. */
export interface ReportStats {
  reportCount: number;
  firstReport: string;
  lastReport: string;
  spanDays: number;
  /** Days between consecutive reports, keyed by gap length. */
  gapDistribution: Record<string, number>;
  longestGapDays: number;
  reportsPerMonth: Record<string, number>;
  articlesAnalyzed: number;
  articlesPerReport: { min: number; max: number; mean: number };
  sourceCounts: Record<string, number>;
  models: Record<string, number>;
  promptTokens: number;
  completionTokens: number;
  reviewMinutesTotal: number;
  reviewMinutesMean: number;
  reportsWithWatching: number;
  totalWords: number;
}

const DAY_MS = 86_400_000;

/**
 * Parse one Markdown report into countable facts.
 *
 * @param fileName - Report filename such as `2026-06-12.md`
 * @param markdown - Full Markdown source
 * @returns Parsed facts, or null when the filename is not a dated report
 */
export function parseReportFacts(
  fileName: string,
  markdown: string,
): ReportFacts | null {
  const match = /^(\d{4}-\d{2}-\d{2})\.md$/.exec(fileName);
  if (!match) return null;

  const note = (label: string): string | null => {
    const m = new RegExp(`^[*-]\\s+${label}:\\s*(.+)$`, "mi").exec(markdown);
    return m ? m[1].trim() : null;
  };
  const num = (value: string | null): number | null => {
    const m = value ? /\d+/.exec(value) : null;
    return m ? Number(m[0]) : null;
  };
  const tokens = /Tokens:\s*(\d+)\s*prompt\s*\+\s*(\d+)\s*completion/i.exec(
    markdown,
  );

  return {
    date: match[1],
    articlesAnalyzed: num(note("Articles analyzed")),
    sourceCounts: countSourceArticles(markdown),
    model: note("Model"),
    promptTokens: tokens ? Number(tokens[1]) : null,
    completionTokens: tokens ? Number(tokens[2]) : null,
    reviewMinutes: num(note("Review time")),
    hasWatching: /^##\s+What I['’]m Watching/im.test(markdown),
    words: markdown.split(/\s+/).filter(Boolean).length,
  };
}

/**
 * Count article links per source heading in the Source Articles section.
 *
 * @param markdown - Full Markdown source
 * @returns Article count per source name
 */
function countSourceArticles(markdown: string): Record<string, number> {
  const start = markdown.search(/^##\s+Source Articles\s*$/m);
  if (start < 0) return {};
  const counts: Record<string, number> = {};
  let current: string | null = null;
  for (const line of markdown.slice(start).split("\n").slice(1)) {
    if (/^##\s/.test(line)) break;
    const heading = /^###\s+(.+)$/.exec(line);
    if (heading) {
      current = heading[1].trim();
    } else if (current && /^[-*]\s+\[/.test(line)) {
      counts[current] = (counts[current] ?? 0) + 1;
    }
  }
  return counts;
}

/**
 * Combine per-report facts into aggregate statistics.
 *
 * @param facts - Parsed facts for every report to include
 * @returns Aggregate stats; throws when no reports are provided
 */
export function computeReportStats(facts: ReportFacts[]): ReportStats {
  if (facts.length === 0) throw new Error("No reports to summarize.");
  const sorted = [...facts].sort((a, b) => a.date.localeCompare(b.date));
  const toTime = (d: string): number => Date.parse(`${d}T00:00:00Z`);

  const gaps: number[] = [];
  for (let i = 1; i < sorted.length; i += 1) {
    gaps.push(Math.round((toTime(sorted[i].date) - toTime(sorted[i - 1].date)) / DAY_MS));
  }
  const tally = (keys: string[]): Record<string, number> => {
    const out: Record<string, number> = {};
    for (const k of keys) out[k] = (out[k] ?? 0) + 1;
    return out;
  };
  const sum = (values: Array<number | null>): number =>
    values.reduce<number>((a, v) => a + (v ?? 0), 0);
  const analyzed = sorted
    .map((f) => f.articlesAnalyzed)
    .filter((n): n is number => n !== null);
  const reviewed = sorted
    .map((f) => f.reviewMinutes)
    .filter((n): n is number => n !== null);

  const sourceCounts: Record<string, number> = {};
  for (const f of sorted) {
    for (const [name, n] of Object.entries(f.sourceCounts)) {
      sourceCounts[name] = (sourceCounts[name] ?? 0) + n;
    }
  }

  const first = sorted[0].date;
  const last = sorted[sorted.length - 1].date;
  return {
    reportCount: sorted.length,
    firstReport: first,
    lastReport: last,
    spanDays: Math.round((toTime(last) - toTime(first)) / DAY_MS),
    gapDistribution: tally(gaps.map(String)),
    longestGapDays: gaps.length ? Math.max(...gaps) : 0,
    reportsPerMonth: tally(sorted.map((f) => f.date.slice(0, 7))),
    articlesAnalyzed: sum(analyzed),
    articlesPerReport: {
      min: analyzed.length ? Math.min(...analyzed) : 0,
      max: analyzed.length ? Math.max(...analyzed) : 0,
      mean: analyzed.length ? round1(sum(analyzed) / analyzed.length) : 0,
    },
    sourceCounts,
    models: tally(sorted.map((f) => f.model ?? "unknown")),
    promptTokens: sum(sorted.map((f) => f.promptTokens)),
    completionTokens: sum(sorted.map((f) => f.completionTokens)),
    reviewMinutesTotal: sum(reviewed),
    reviewMinutesMean: reviewed.length ? round1(sum(reviewed) / reviewed.length) : 0,
    reportsWithWatching: sorted.filter((f) => f.hasWatching).length,
    totalWords: sum(sorted.map((f) => f.words)),
  };
}

/**
 * Round to one decimal place.
 *
 * @param value - Number to round
 * @returns Rounded number
 */
function round1(value: number): number {
  return Math.round(value * 10) / 10;
}
