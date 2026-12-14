/**
 * Regenerate all report HTML and the index page from existing Markdown reports.
 *
 * Scans `reports/` for `*.md` files (excluding index.md), converts each
 * to HTML via `generateHtmlReport()`, then rebuilds the index page.
 * No LLM calls, no article fetching — purely a file-to-file conversion.
 *
 * Usage: `pnpm regen-html`
 */
import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { loadEnvFile } from "../env.js";
import {
  generateHtmlReport,
  generateIndexPage,
  generateYearInReviewPage,
} from "../summarize/html.js";
import { generateRssFeed } from "../summarize/rss.js";

loadEnvFile();
const reportsDir = join(process.cwd(), "reports");
const mdFiles = (await readdir(reportsDir)).filter(
  (f) => f.endsWith(".md") && f !== "index.md",
);

for (const file of mdFiles.sort()) {
  const outPath = await generateHtmlReport(join(reportsDir, file));
  console.log(`  regenerated: ${outPath}`);
}

// Editorial pages live in reports/year-in-review/<year>/index.md, outside the
// top-level scan above so they never count as weekly reports.
const yearRoot = join(reportsDir, "year-in-review");
for (const year of await readdir(yearRoot).catch(() => [] as string[])) {
  const mdPath = join(yearRoot, year, "index.md");
  if (await stat(mdPath).then((s) => s.isFile(), () => false)) {
    console.log(`  regenerated: ${await generateYearInReviewPage(mdPath)}`);
  }
}
await generateIndexPage(reportsDir);
console.log("  regenerated: reports/index.html");
const feedPath = await generateRssFeed(reportsDir);
console.log(`  regenerated: ${feedPath}`);
