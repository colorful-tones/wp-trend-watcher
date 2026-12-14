import test from "node:test";
import assert from "node:assert/strict";
import { writeFile, mkdtemp, mkdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  generateHtmlReport,
  generateIndexPage,
  generateYearInReviewPage,
} from "../../src/summarize/html.js";

test("slugify produces stable lowercase-hyphenated strings", async () => {
  // We can test slugify indirectly by creating a .md with a heading
  // and checking the generated HTML for the correct id attribute.
  const tmpDir = await mkdtemp(join(tmpdir(), "html-test-"));
  const mdPath = join(tmpDir, "2026-06-21.md");
  await writeFile(
    mdPath,
    "# Weekly Summary\n\nSome content.\n\n## Build Notes\n\nFine.",
    "utf8",
  );
  const htmlPath = await generateHtmlReport(mdPath);
  const html = await import("node:fs/promises").then((fs) =>
    fs.readFile(htmlPath, "utf8"),
  );

  // h1 id should be "weekly-summary"
  assert.ok(html.includes('<h1 id="weekly-summary">'));
  // h2 id should be "build-notes"
  assert.ok(html.includes('<h2 id="build-notes">'));
});

test("markdownToHtml adds heading ids to h1, h2, h3", async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "html-test-"));
  const mdPath = join(tmpDir, "2026-06-21.md");
  await writeFile(
    mdPath,
    "# Top Level\n\n## Second Level\n\n### Third Level\n\nSome content.",
    "utf8",
  );
  const htmlPath = await generateHtmlReport(mdPath);
  const html = await import("node:fs/promises").then((fs) =>
    fs.readFile(htmlPath, "utf8"),
  );

  assert.ok(html.includes('<h1 id="top-level">'));
  assert.ok(html.includes('<h2 id="second-level">'));
  assert.ok(html.includes('<h3 id="third-level">'));
});

test("markdownToHtml escapes text properly in heading ids — brackets/angles become hyphens", async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "html-test-"));
  const mdPath = join(tmpDir, "2026-06-21.md");
  await writeFile(
    mdPath,
    "# Release v2.0 [beta]\n\n## What's <new>?\n\nSome content.",
    "utf8",
  );
  const htmlPath = await generateHtmlReport(mdPath);
  const html = await import("node:fs/promises").then((fs) =>
    fs.readFile(htmlPath, "utf8"),
  );

  // h1 id should slugify brackets into hyphens: "release-v2-0-beta"
  assert.ok(html.includes('<h1 id="release-v2-0-beta">'));
  // Heading text renders brackets literally (they are not markdown links without parens)
  assert.ok(html.includes("[beta]"));
  // h2 id should slugify angle brackets and apostrophes: "whats-new" → "what-s-new"
  assert.ok(html.includes('<h2 id="what-s-new">'));
  // Angle brackets in text should be HTML-escaped for XSS prevention
  assert.ok(html.includes("&lt;new&gt;"));
  // Ensure the XSS angle brackets are NOT raw in the HTML
  assert.ok(!html.includes("<new>"));
});

test("generateHtmlReport produces valid HTML with .report-header and .toc when enough headings exist", async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "html-test-"));
  const mdPath = join(tmpDir, "2026-06-21.md");
  await writeFile(
    mdPath,
    "# WordPress Trend Report — 2026-06-21\n\n" +
      "## Weekly Summary\n\nSummary here.\n\n" +
      "## Since Last Report\n\nNothing new.\n\n" +
      "## What I'm Watching\n\nWatching stuff.\n\n" +
      "## Source Articles\n\nArticles here.\n\n" +
      "## Build Notes\n\nBuilt with love.\n",
    "utf8",
  );
  const htmlPath = await generateHtmlReport(mdPath);
  const html = await import("node:fs/promises").then((fs) =>
    fs.readFile(htmlPath, "utf8"),
  );

  assert.ok(html.includes('<header class="report-header report-hero">'));
  assert.ok(html.includes('<nav class="toc">'));
  assert.ok(html.includes("Contents"));
  assert.ok(html.includes('<div class="report-body">'));
  // TOC should have links to the h2 sections
  assert.ok(html.includes('<a href="#weekly-summary">'));
  assert.ok(html.includes('<a href="#build-notes">'));
});

test("generateHtmlReport renders report SEO metadata in the head and intro", async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "html-test-"));
  const mdPath = join(tmpDir, "2026-06-21.md");
  await writeFile(
    mdPath,
    "<!-- SEO_TITLE: WordPress workflow changes -->\n" +
      "<!-- SEO_DESCRIPTION: This week's changes affect testing and client work. -->\n" +
      "# WordPress Trend Report — 2026-06-21\n\n" +
      "## Weekly Summary\n\nSummary here.",
    "utf8",
  );

  const htmlPath = await generateHtmlReport(mdPath);
  const html = await readFile(htmlPath, "utf8");

  assert.ok(html.includes("<title>WordPress workflow changes</title>"));
  assert.ok(html.includes('name="description" content="This week&#39;s changes affect testing and client work."'));
  assert.ok(html.includes('<p class="report-description">This week&#39;s changes affect testing and client work.</p>'));
});

test("generateHtmlReport does not produce TOC when only 1 heading exists", async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "html-test-"));
  const mdPath = join(tmpDir, "2026-06-21.md");
  await writeFile(
    mdPath,
    "# WordPress Trend Report — 2026-06-21\n\nJust a single heading.\n",
    "utf8",
  );
  const htmlPath = await generateHtmlReport(mdPath);
  const html = await import("node:fs/promises").then((fs) =>
    fs.readFile(htmlPath, "utf8"),
  );

  assert.ok(!html.includes('<nav class="toc">'));
  assert.ok(html.includes('<header class="report-header report-hero">'));
  assert.ok(html.includes('<div class="report-body">'));
});

test("generated pages include GoatCounter only when explicitly configured", async () => {
  const previous = process.env.WP_TREND_GOATCOUNTER_URL;
  const tmpDir = await mkdtemp(join(tmpdir(), "analytics-test-"));
  const mdPath = join(tmpDir, "2026-06-21.md");
  await writeFile(mdPath, "# Report\n\nContent.\n", "utf8");

  try {
    delete process.env.WP_TREND_GOATCOUNTER_URL;
    const disabledHtml = await readFile(await generateHtmlReport(mdPath), "utf8");
    assert.ok(!disabledHtml.includes("data-goatcounter"));

    process.env.WP_TREND_GOATCOUNTER_URL =
      "https://colorful-tones.goatcounter.com/count";
    const enabledHtml = await readFile(await generateHtmlReport(mdPath), "utf8");
    assert.ok(
      enabledHtml.includes(
        '<script data-goatcounter="https://colorful-tones.goatcounter.com/count" async src="//gc.zgo.at/count.js"></script>',
      ),
    );

    const indexDir = await mkdtemp(join(tmpdir(), "analytics-index-test-"));
    await writeFile(join(indexDir, "2026-06-21.html"), "<html></html>", "utf8");
    const indexHtml = await readFile(await generateIndexPage(indexDir), "utf8");
    assert.ok(indexHtml.includes("data-goatcounter"));
  } finally {
    if (previous === undefined) {
      delete process.env.WP_TREND_GOATCOUNTER_URL;
    } else {
      process.env.WP_TREND_GOATCOUNTER_URL = previous;
    }
  }
});

test("generateHtmlReport wraps report header with h1 inside .report-header", async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "html-test-"));
  const mdPath = join(tmpDir, "2026-06-21.md");
  await writeFile(
    mdPath,
    "# My Report Title\n\nJust content.\n",
    "utf8",
  );
  const htmlPath = await generateHtmlReport(mdPath);
  const html = await import("node:fs/promises").then((fs) =>
    fs.readFile(htmlPath, "utf8"),
  );

  assert.ok(
    html.includes(
      '<h1 id="my-report-title"><a href="index.html" title="Back to all reports">My Report Title</a></h1>',
    ),
  );
});

test("generateHtmlReport links only the title portion of the h1, leaving the date as plain text", async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "html-test-"));
  const mdPath = join(tmpDir, "2026-07-05.md");
  await writeFile(
    mdPath,
    "# WordPress Trend Report — 2026-07-05\n\nContent.\n",
    "utf8",
  );
  const htmlPath = await generateHtmlReport(mdPath);
  const html = await readFile(htmlPath, "utf8");

  // Only "WordPress Trend Report" is inside the anchor.
  assert.ok(
    html.includes(
      '<h1 id="wordpress-trend-report-2026-07-05"><a href="index.html" title="Back to all reports">WordPress Trend Report</a> — 2026-07-05</h1>',
    ),
    "h1 should link only the title, not the date",
  );
  // The date must not be inside the anchor (anchor closes before it).
  assert.ok(
    !html.includes('<a href="index.html" title="Back to all reports">WordPress Trend Report — 2026-07-05</a>'),
    "date should remain outside the link",
  );
});

test("generateIndexPage renders report cards sorted by date descending", async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "index-test-"));
  // Create 3 HTML files with different dates
  await writeFile(join(tmpDir, "2026-06-21.html"), "<html></html>", "utf8");
  await writeFile(join(tmpDir, "2026-06-14.html"), "<html></html>", "utf8");
  await writeFile(join(tmpDir, "2026-07-01.html"), "<html></html>", "utf8");

  const indexPath = await generateIndexPage(tmpDir);
  const html = await readFile(indexPath, "utf8");

  // Extract report-card hrefs in order
  const cardRegex = /<a\s+href="([^"]+\.html)"[^>]*class="report-card"/g;
  const matches = [];
  let m;
  while ((m = cardRegex.exec(html)) !== null) {
    matches.push(m[1]);
  }

  assert.equal(matches.length, 3);
  assert.equal(matches[0], "2026-07-01.html");
  assert.equal(matches[1], "2026-06-21.html");
  assert.equal(matches[2], "2026-06-14.html");
});

test("generateIndexPage paginates report cards into six-card archive pages", async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "index-test-"));
  for (let day = 1; day <= 7; day += 1) {
    await writeFile(join(tmpDir, `2026-07-0${day}.html`), "<html></html>", "utf8");
  }

  const indexPath = await generateIndexPage(tmpDir);
  const firstPage = await readFile(indexPath, "utf8");
  const secondPage = await readFile(join(tmpDir, "page-2.html"), "utf8");

  const cardCount = (html: string): number =>
    (html.match(/class="report-card"/g) || []).length;

  assert.equal(cardCount(firstPage), 6);
  assert.equal(cardCount(secondPage), 1);
  assert.ok(firstPage.includes('href="page-2.html"'), "first page links forward");
  assert.ok(secondPage.includes('href="index.html"'), "second page links back");
  assert.ok(firstPage.includes("Page 1 of 2"));
  assert.ok(secondPage.includes("Page 2 of 2"));
});

test("generateIndexPage renders generated report titles and descriptions on cards", async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "index-test-"));
  await writeFile(join(tmpDir, "2026-07-01.html"), "<html></html>", "utf8");
  await writeFile(
    join(tmpDir, "2026-07-01.md"),
    "<!-- SEO_TITLE: Block editor workflow changes -->\n" +
      "<!-- SEO_DESCRIPTION: This week's changes affect editor testing and client delivery. -->\n" +
      "# WordPress Trend Report — 2026-07-01\n",
    "utf8",
  );

  const indexPath = await generateIndexPage(tmpDir);
  const html = await readFile(indexPath, "utf8");

  assert.ok(html.includes('<span class="report-card-title">Block editor workflow changes</span>'));
  assert.ok(html.includes('<span class="report-card-description">This week&#39;s changes affect editor testing and client delivery.</span>'));
});

test("generateIndexPage marks the newest report as Latest report", async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "index-test-"));
  await writeFile(join(tmpDir, "2026-01-01.html"), "<html></html>", "utf8");
  await writeFile(join(tmpDir, "2026-06-15.html"), "<html></html>", "utf8");

  const indexPath = await generateIndexPage(tmpDir);
  const html = await readFile(indexPath, "utf8");

  // Only the first card (newest) should have the "Latest report" label
  const cards = html.match(/<a\s+href="([^"]+\.html)"[^>]*class="report-card"/g);
  assert.ok(cards, "should have at least one report card");
  assert.equal(cards.length, 2);

  // The first card in the HTML should be the newest and have the label
  const firstCardStart = html.indexOf('<a href="2026-06-15.html"');
  const secondCardStart = html.indexOf('<a href="2026-01-01.html"');
  assert.ok(firstCardStart >= 0, "newest report link should exist");
  assert.ok(secondCardStart >= 0, "oldest report link should exist");
  assert.ok(firstCardStart < secondCardStart, "newest should appear first");

  // The Latest report label should appear once, after the first card's href
  // but before the second card starts
  const labelCount = (html.match(/Latest report/g) || []).length;
  assert.equal(labelCount, 1);

  const betweenCards = html.slice(firstCardStart, secondCardStart);
  assert.ok(
    betweenCards.includes("Latest report"),
    "newest card should contain the Latest report label",
  );
});

test("generateIndexPage shows correct report count", async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "index-test-"));
  await writeFile(join(tmpDir, "2026-06-21.html"), "<html></html>", "utf8");
  await writeFile(join(tmpDir, "2026-06-14.html"), "<html></html>", "utf8");
  await writeFile(join(tmpDir, "2026-06-07.html"), "<html></html>", "utf8");

  const indexPath = await generateIndexPage(tmpDir);
  const html = await readFile(indexPath, "utf8");

  assert.ok(
    html.includes("3 weekly WordPress ecosystem trend reports"),
    `Expected "3 weekly WordPress ecosystem trend reports" in output`,
  );
});

test("generateIndexPage skips index.html itself", async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "index-test-"));
  await writeFile(join(tmpDir, "2026-06-21.html"), "<html></html>", "utf8");
  await writeFile(join(tmpDir, "2026-06-14.html"), "<html></html>", "utf8");
  // index.html should already exist or we create one to ensure it's skipped
  const indexPath = await generateIndexPage(tmpDir);
  // Read the generated index to verify count
  const html = await readFile(indexPath, "utf8");

  // Count report cards
  const cardCount = (html.match(/class="report-card"/g) || []).length;
  assert.equal(cardCount, 2, "index.html should not be counted as a report card");

  // Also verify no card links to index.html
  assert.ok(!html.includes('href="index.html"'), "no card should link to index.html");
});

test("generateHtmlReport includes back-to-index footer link", { concurrency: false }, async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "html-test-"));
  const mdPath = join(tmpDir, "2026-06-21.md");
  await writeFile(
    mdPath,
    "# My Report\n\n## Section One\n\nSome content.\n",
    "utf8",
  );
  const htmlPath = await generateHtmlReport(mdPath);
  const html = await readFile(htmlPath, "utf8");

  assert.ok(
    html.includes('<footer class="nav-footer">'),
    "report should include nav-footer",
  );
});

test("generateIndexPage includes feedback and source suggestion links", { concurrency: false }, async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "index-test-"));
  await writeFile(join(tmpDir, "2026-06-21.html"), "<html></html>", "utf8");

  const indexPath = await generateIndexPage(tmpDir);
  const html = await readFile(indexPath, "utf8");

  assert.ok(
    html.includes("Suggest a source"),
    "index page should include source suggestion link",
  );
  assert.ok(
    html.includes("source-suggestion.yml"),
    "source suggestion link should point to the issue template",
  );
  assert.ok(
    html.includes("Send feedback"),
    "index page should include feedback link",
  );
  assert.ok(
    html.includes("report-feedback.yml"),
    "feedback link should point to the issue template",
  );
  assert.ok(
    html.includes('<footer class="nav-footer">'),
    "index page should include nav-footer",
  );
});

test("generateHtmlReport links a shared external stylesheet", { concurrency: false }, async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "html-test-"));
  const mdPath = join(tmpDir, "2026-06-21.md");
  await writeFile(mdPath, "# My Report\n\nContent.", "utf8");

  const htmlPath = await generateHtmlReport(mdPath);
  const html = await readFile(htmlPath, "utf8");
  const css = await readFile(join(tmpDir, "assets", "report.css"), "utf8");

  assert.ok(html.includes('<link rel="stylesheet" href="assets/report.css">'));
  assert.ok(html.includes('<body class="report-page">'));
  assert.ok(!html.includes("<style>"));
  assert.ok(html.includes('data-theme-control="theme"'));
  assert.ok(html.includes('data-theme-control="mode"'));
  assert.ok(html.includes("data-theme-settings-open"));
  assert.ok(html.includes('aria-label="Open report settings"'));
  assert.ok(html.includes('class="settings-icon" aria-hidden="true"'));
  assert.ok(html.includes('<span class="settings-label sr-only">Display</span>'));
  assert.ok(html.includes('<dialog class="theme-settings-dialog"'));
  assert.ok(html.includes("wp-trend-watcher-theme"));
  assert.ok(css.includes(".report-header"));
  assert.ok(css.includes('[data-theme="civic-brutalist"]'));
  assert.ok(css.includes('[data-theme="ink-editorial"]'));
  assert.ok(css.includes('[data-theme="neon-observatory"]'));
  assert.ok(css.includes('--font-display: "Bricolage Grotesque"'));
  assert.ok(css.includes("background-repeat: no-repeat"));
  assert.ok(css.includes("position: fixed"));
  assert.ok(css.includes("width: min(28rem, calc(100vw - 2rem))"));
  assert.ok(css.includes("padding-inline: 0.25rem"));
});

test("generateIndexPage links a shared external stylesheet", async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "index-test-"));
  await writeFile(join(tmpDir, "2026-06-21.html"), "<html></html>", "utf8");

  const indexPath = await generateIndexPage(tmpDir);
  const html = await readFile(indexPath, "utf8");
  const css = await readFile(join(tmpDir, "assets", "report.css"), "utf8");

  assert.ok(html.includes('<link rel="stylesheet" href="assets/report.css">'));
  assert.ok(html.includes('<body class="report-index">'));
  assert.ok(!html.includes("<style>"));
  assert.ok(html.includes('data-theme-control="theme"'));
  assert.ok(html.includes('data-theme-control="mode"'));
  assert.ok(html.includes("data-theme-settings-open"));
  assert.ok(html.includes('aria-label="Open report settings"'));
  assert.ok(html.includes('class="settings-icon" aria-hidden="true"'));
  assert.ok(html.includes('<span class="settings-label sr-only">Display</span>'));
  assert.ok(html.includes('<dialog class="theme-settings-dialog"'));
  assert.ok(css.includes(".report-index h1"));
  assert.ok(css.includes("max-width: 960px"));
  assert.ok(css.includes("grid-template-columns: repeat(3"));
});

test("ensureReportStylesheet copies the Radio Canada font into assets/", async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "font-test-"));
  await writeFile(join(tmpDir, "2026-06-21.html"), "<html></html>", "utf8");

  await generateIndexPage(tmpDir);

  const src = await readFile(
    join(process.cwd(), "assets/fonts/RadioCanada-VariableFont_wdth,wght.woff2"),
  );
  const copied = await readFile(
    join(tmpDir, "assets/RadioCanada-VariableFont_wdth,wght.woff2"),
  );
  assert.equal(copied.byteLength, src.byteLength, "font should be copied verbatim");

  const css = await readFile(join(tmpDir, "assets", "report.css"), "utf8");
  assert.ok(
    css.includes('@font-face'),
    "stylesheet should declare the Radio Canada @font-face rule",
  );
  assert.ok(
    css.includes('font-family: "Radio Canada"'),
    "stylesheet should register the Radio Canada family",
  );
  assert.ok(
    css.includes("RadioCanada-VariableFont_wdth,wght.woff2"),
    "stylesheet should reference the copied font file",
  );
});

test("ensureReportStylesheet copies the OG image and emits SEO meta", async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "seo-test-"));
  const mdPath = join(tmpDir, "2026-07-05.md");
  await writeFile(mdPath, "# WordPress Trend Report — 2026-07-05\n\nContent.\n", "utf8");

  const htmlPath = await generateHtmlReport(mdPath);
  const html = await readFile(htmlPath, "utf8");

  // OG image copied into assets/
  const src = await readFile(
    join(process.cwd(), "assets/WP-Trend-Watcher_1200x630.png"),
  );
  const copied = await readFile(
    join(tmpDir, "assets/WP-Trend-Watcher_1200x630.png"),
  );
  assert.equal(copied.byteLength, src.byteLength, "OG image should be copied verbatim");

  // Standard SEO / social meta present and absolute
  assert.ok(html.includes('<meta name="description" content="'));
  assert.ok(html.includes('<link rel="canonical" href="https://colorful-tones.github.io/wp-trend-watcher/2026-07-05.html">'));
  assert.ok(html.includes('<meta property="og:image" content="https://colorful-tones.github.io/wp-trend-watcher/assets/WP-Trend-Watcher_1200x630.png">'));
  assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image">'));
  assert.ok(html.includes('<meta property="og:type" content="article">'));
});

test("generateIndexPage emits absolute SEO meta", async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "seo-test-"));
  await writeFile(join(tmpDir, "2026-06-21.html"), "<html></html>", "utf8");

  const indexPath = await generateIndexPage(tmpDir);
  const html = await readFile(indexPath, "utf8");

  assert.ok(html.includes('<meta property="og:type" content="website">'));
  assert.ok(html.includes('<meta property="og:url" content="https://colorful-tones.github.io/wp-trend-watcher/index.html">'));
  assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image">'));
});

test("generateIndexPage includes an RSS autodiscovery link", async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "rss-index-test-"));
  await writeFile(join(tmpDir, "2026-06-21.html"), "<html></html>", "utf8");

  const indexPath = await generateIndexPage(tmpDir);
  const html = await readFile(indexPath, "utf8");

  assert.ok(
    html.includes(
      '<link rel="alternate" type="application/rss+xml" title="WP Trend Watcher" href="https://colorful-tones.github.io/wp-trend-watcher/feed.xml">',
    ),
  );
});

test("generateIndexPage includes a visible Subscribe via RSS link", async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "rss-index-test-"));
  await writeFile(join(tmpDir, "2026-06-21.html"), "<html></html>", "utf8");

  const indexPath = await generateIndexPage(tmpDir);
  const html = await readFile(indexPath, "utf8");

  assert.ok(html.includes("Subscribe via RSS"));
  assert.ok(
    html.includes('href="https://colorful-tones.github.io/wp-trend-watcher/feed.xml"'),
  );
});

test("generateIndexPage links the year in review page without counting it as a report", async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "index-test-"));
  await writeFile(join(tmpDir, "2026-06-21.html"), "<html></html>", "utf8");
  const pageDir = join(tmpDir, "year-in-review", "2026");
  await mkdir(pageDir, { recursive: true });
  await writeFile(
    join(pageDir, "index.md"),
    "<!-- KICKER: Six months of reports -->\n# Test Year in Review\n\n## Scope\n\nBody.\n",
    "utf8",
  );
  await generateYearInReviewPage(join(pageDir, "index.md"));

  const html = await readFile(await generateIndexPage(tmpDir), "utf8");
  assert.match(html, /<a href="year-in-review\/2026\/">Test Year in Review<\/a>/);
  assert.match(html, /Six months of reports/);
  assert.match(html, /<strong>1<\/strong>/);
  assert.equal((html.match(/class="report-card"/g) ?? []).length, 1);
});

test("generateIndexPage omits the year in review notice when no page exists", async () => {
  const tmpDir = await mkdtemp(join(tmpdir(), "index-test-"));
  await writeFile(join(tmpDir, "2026-06-21.html"), "<html></html>", "utf8");
  const html = await readFile(await generateIndexPage(tmpDir), "utf8");
  assert.doesNotMatch(html, /report-index-notice/);
});
