#!/usr/bin/env node

/**
 * Print aggregate statistics for every published report as JSON.
 *
 * Reads only local `reports/*.md`; makes no network or model calls.
 *
 * Usage: pnpm stats
 */

import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  computeReportStats,
  parseReportFacts,
  type ReportFacts,
} from "./compute.js";

const reportsDir = join(process.cwd(), "reports");
const facts: ReportFacts[] = [];
for (const file of (await readdir(reportsDir)).sort()) {
  if (!/^\d{4}-\d{2}-\d{2}\.md$/.test(file)) continue;
  const parsed = parseReportFacts(file, await readFile(join(reportsDir, file), "utf8"));
  if (parsed) facts.push(parsed);
}

if (facts.length === 0) {
  console.error("No dated Markdown reports found in reports/.");
  process.exit(1);
}
console.log(JSON.stringify(computeReportStats(facts), null, 2));
