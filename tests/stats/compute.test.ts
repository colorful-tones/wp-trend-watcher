import test from "node:test";
import assert from "node:assert/strict";
import {
  computeReportStats,
  parseReportFacts,
} from "../../src/stats/compute.js";

const report = (articles: number, minutes: number): string => `# WordPress Trend Report

## What I'm Watching
Notes.

## Source Articles

### Make Core
- [A](https://example.com/a) — 06/01/2026
- [B](https://example.com/b) — 06/02/2026

### ACF Blog
- [C](https://example.com/c) — 06/03/2026

## Build Notes
- Articles analyzed: ${articles}
- Model: openai-compatible/test
- Tokens: 100 prompt + 20 completion
- Review time: ~${minutes} minutes
`;

test("parseReportFacts reads build notes and source counts", () => {
  const facts = parseReportFacts("2026-06-12.md", report(3, 15));
  assert.ok(facts);
  assert.equal(facts.date, "2026-06-12");
  assert.equal(facts.articlesAnalyzed, 3);
  assert.deepEqual(facts.sourceCounts, { "Make Core": 2, "ACF Blog": 1 });
  assert.equal(facts.reviewMinutes, 15);
  assert.equal(facts.promptTokens, 100);
  assert.equal(facts.hasWatching, true);
});

test("parseReportFacts ignores non-report filenames", () => {
  assert.equal(parseReportFacts("notes.md", report(1, 1)), null);
});

test("computeReportStats aggregates cadence, gaps, and totals", () => {
  const facts = [
    parseReportFacts("2026-06-12.md", report(3, 10)),
    parseReportFacts("2026-06-21.md", report(5, 20)),
    parseReportFacts("2026-06-28.md", report(4, 30)),
  ].filter((f) => f !== null);
  const stats = computeReportStats(facts);
  assert.equal(stats.reportCount, 3);
  assert.equal(stats.spanDays, 16);
  assert.deepEqual(stats.gapDistribution, { "9": 1, "7": 1 });
  assert.equal(stats.longestGapDays, 9);
  assert.deepEqual(stats.reportsPerMonth, { "2026-06": 3 });
  assert.equal(stats.articlesAnalyzed, 12);
  assert.equal(stats.reviewMinutesTotal, 60);
  assert.equal(stats.sourceCounts["Make Core"], 6);
});

test("computeReportStats rejects an empty set", () => {
  assert.throws(() => computeReportStats([]));
});
