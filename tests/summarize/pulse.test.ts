import assert from "node:assert/strict";
import test from "node:test";
import { buildPulsePath, countArticlesByDay, renderPulse } from "../../src/summarize/pulse.js";

const REPORT = `# Report

## Source Articles

### Make Core
- [One](https://example.com/1) — 12/14/2026
- [Two](https://example.com/2) — 12/14/2026
- [Three](https://example.com/3) — 12/10/2026
* [Old](https://example.com/4) — 11/01/2026

## Build Notes
- Articles analyzed: 4
`;

test("countArticlesByDay buckets articles by day, oldest first, ignoring out-of-window dates", () => {
  assert.deepEqual(countArticlesByDay(REPORT, "2026-12-14"), [0, 0, 1, 0, 0, 0, 2]);
});

test("countArticlesByDay returns zeros without a Source Articles section", () => {
  assert.deepEqual(countArticlesByDay("# Empty", "2026-12-14"), [0, 0, 0, 0, 0, 0, 0]);
});

test("buildPulsePath draws a spike per non-zero value and a flat line otherwise", () => {
  const options = { width: 100, height: 40 };
  const flat = buildPulsePath([0, 0], options);
  assert.equal(flat, "M0 31 H100");
  const spiked = buildPulsePath([0, 3], options);
  assert.ok(spiked.includes("L"));
  assert.ok(!spiked.includes("NaN"));
});

test("renderPulse emits a decorative SVG", () => {
  const svg = renderPulse([1, 2], { width: 100, height: 40 });
  assert.ok(svg.startsWith("<svg"));
  assert.ok(svg.includes('aria-hidden="true"'));
});
