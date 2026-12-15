import { mkdir, readFile, writeFile, readdir, rm } from "node:fs/promises";
import { join, basename, dirname } from "node:path";
import {
  extractReportSeoMetadata,
  type ReportSeoMetadata,
} from "./report.js";
import { parseReportFacts } from "../stats/compute.js";
import { countArticlesByDay, renderPulse } from "./pulse.js";
import {
  renderMarkdown,
  renderReportBody,
  extractToc,
  slugify,
} from "./renderer.js";

const REPORT_STYLESHEET_HREF = "assets/report.css";
const REPORT_STYLESHEET_SOURCE = new URL("./report.css", import.meta.url);

// Self-hosted brand fonts (sources live under repo-root assets/). They are
// copied flat into reports/assets/ beside the stylesheet so its @font-face
// rules resolve and the fonts ship with GitHub Pages deployments.
const REPORT_ASSET_FILES: { source: string; output: string }[] = [
  { source: "fonts/tiktok-sans/tiktok-sans-latin-opsz-normal.woff2", output: "tiktok-sans-latin-opsz-normal.woff2" },
  { source: "fonts/tiktok-sans/tiktok-sans-latin-ext-opsz-normal.woff2", output: "tiktok-sans-latin-ext-opsz-normal.woff2" },
  { source: "fonts/tiktok-sans/OFL.txt", output: "tiktok-sans-OFL.txt" },
  { source: "fonts/lilex/lilex-latin-wght-normal.woff2", output: "lilex-latin-wght-normal.woff2" },
  { source: "fonts/lilex/lilex-latin-ext-wght-normal.woff2", output: "lilex-latin-ext-wght-normal.woff2" },
  { source: "fonts/lilex/OFL.txt", output: "lilex-OFL.txt" },
  { source: "logo/favicon.svg", output: "favicon.svg" },
];

// Primary text face, preloaded so the first paint uses it.
const REPORT_PRIMARY_FONT_FILE = "tiktok-sans-latin-opsz-normal.woff2";

// Social sharing image (Open Graph / Twitter card). Same repo-root assets/
// convention as the icon and font: copied into reports/assets/ at generation
// time so it ships with GitHub Pages deployments and resolves at the site root.
const REPORT_OG_IMAGE_FILE = "WP-Trend-Watcher_1200x630.png";
const REPORT_OG_IMAGE_HREF = `assets/${REPORT_OG_IMAGE_FILE}`;
const REPORT_OG_IMAGE_SOURCE = new URL(
  `../../assets/${REPORT_OG_IMAGE_FILE}`,
  import.meta.url,
);

// Canonical site base URL for absolute Open Graph / Twitter / canonical URLs.
// Must match the GitHub Pages deployment root (see README). Exported so the
// RSS feed module can build absolute report URLs without duplicating the base.
export const SITE_BASE_URL = "https://colorful-tones.github.io/wp-trend-watcher/";
const GITHUB_REPO_URL = "https://github.com/colorful-tones/wp-trend-watcher";
const GOATCOUNTER_SCRIPT_SRC = "//gc.zgo.at/count.js";
const REPORTS_PER_INDEX_PAGE = 6;
/**
 * Inline head script for the light/dark toggle.
 *
 * The page follows the system color scheme by default. A three-way switch
 * (System, Light, Dark) sets or clears `<html data-mode>`; only an explicit
 * Light or Dark choice is stored, and it is applied before first paint to avoid
 * a flash. Choosing System removes the stored value. It also flags the
 * first page of a session so the logo can draw itself once.
 */
const REPORT_MODE_SCRIPT = `<script>
(function () {
  var root = document.documentElement;
  var key = "wp-trend-watcher-mode";
  try {
    // Draw the logo once per browsing session, on the first page viewed.
    if (!window.sessionStorage.getItem("wp-trend-watcher-intro")) {
      root.classList.add("mark-intro");
      window.sessionStorage.setItem("wp-trend-watcher-intro", "1");
    }
  } catch (_error) {
    // Skip the intro when storage is unavailable.
  }
  try {
    var saved = window.localStorage.getItem(key);
    if (saved === "light" || saved === "dark") root.dataset.mode = saved;
  } catch (_error) {
    // Follow the system setting when storage is unavailable.
  }
  function choice() {
    return root.dataset.mode || "system";
  }
  function sync() {
    document.querySelectorAll("[data-mode-option]").forEach(function (button) {
      button.setAttribute("aria-pressed", button.dataset.modeOption === choice() ? "true" : "false");
    });
  }
  document.addEventListener("click", function (event) {
    var button = event.target.closest && event.target.closest("[data-mode-option]");
    if (!button) return;
    var next = button.dataset.modeOption;
    try {
      if (next === "light" || next === "dark") {
        root.dataset.mode = next;
        window.localStorage.setItem(key, next);
      } else {
        delete root.dataset.mode;
        window.localStorage.removeItem(key);
      }
    } catch (_error) {
      // Continue without persistence.
    }
    sync();
  });
  document.addEventListener("DOMContentLoaded", sync);
})();
</script>`;

/**
 * Inline head script that tunes cross-document view transitions.
 *
 * Moving between two dated reports slides in the direction of time; arriving
 * from the archive skips the hero pulse sweep because the archive row's pulse
 * has already morphed into it. Browsers without cross-document view
 * transitions never fire `pagereveal`, so nothing changes for them.
 */
const REPORT_TRANSITION_SCRIPT = `<script>
window.addEventListener("pagereveal", function (event) {
  var nav = window.navigation;
  if (!event.viewTransition || !nav || !nav.activation || !nav.activation.from) return;
  var from = new URL(nav.activation.from.url).pathname;
  var to = new URL(nav.activation.entry.url).pathname;
  var dated = /(\\d{4}-\\d{2}-\\d{2})\\.html$/;
  var a = from.match(dated);
  var b = to.match(dated);
  if (a && b && a[1] !== b[1]) {
    if (event.viewTransition.types) event.viewTransition.types.add(a[1] < b[1] ? "forwards" : "backwards");
  } else if (b && /(^|\\/)(index|page-\\d+)\\.html$|\\/$/.test(from)) {
    document.documentElement.classList.add("from-archive");
  }
});
</script>`;

/**
 * Build the shared <head> assets: favicon, preloaded font, and mode script.
 *
 * @param prefix - Relative path from the page to the reports directory ("" or "../../")
 * @returns Head markup for the icon, font preload, and mode script
 */
function renderHeadAssets(prefix: string): string {
  return [
    `<link rel="icon" href="${prefix}assets/favicon.svg" type="image/svg+xml">`,
    `<link rel="preload" href="${prefix}assets/${REPORT_PRIMARY_FONT_FILE}" as="font" type="font/woff2" crossorigin>`,
    REPORT_MODE_SCRIPT,
    REPORT_TRANSITION_SCRIPT,
  ].join("\n  ");
}

/**
 * Render the site masthead: pulse-W mark, name, and the light/dark toggle.
 *
 * The mark uses `currentColor` so CSS can switch it between lime (dark) and
 * ink (light).
 *
 * @param prefix - Relative path from the page to the reports directory ("" or "../../")
 * @returns Masthead markup
 */
function renderMasthead(prefix: string): string {
  return `<div class="site-masthead">
    <a class="site-brand" href="${prefix}index.html" title="All reports">
      <svg class="site-mark" viewBox="0 0 512 512" fill="none" aria-hidden="true" focusable="false"><path pathLength="1" d="M24 292H72L122 140L192 380L256 232L320 380L390 140L440 292H488" stroke="currentColor" stroke-width="46" stroke-linejoin="miter" stroke-miterlimit="2.2"/></svg>
      <span>WP Trend Watcher</span>
    </a>
<div class="mode-switch" role="group" aria-label="Color mode">
      <button type="button" data-mode-option="system" aria-pressed="false" title="Match system" aria-label="System">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>
      </button>
      <button type="button" data-mode-option="light" aria-pressed="false" title="Light" aria-label="Light">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
      </button>
      <button type="button" data-mode-option="dark" aria-pressed="false" title="Dark" aria-label="Dark">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>
      </button>
    </div>
  </div>`;
}

// Shared SEO description for report pages.
const REPORT_SEO_DESCRIPTION =
  "Weekly human-reviewed analysis of changes across the WordPress ecosystem, covering releases, tools, and developer implications.";

/**
 * Extract the report date from a Markdown filename like "2026-06-12.md".
 */
function dateFromFilename(filePath: string): string {
  return basename(filePath, ".md");
}

/**
 * Escape text inserted into generated HTML.
 *
 * @param value - Text value to escape
 * @returns HTML-safe text
 */
function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character]!,
  );
}

/**
 * Build the optional GoatCounter analytics script from the configured public
 * endpoint. Analytics remains disabled when the setting is unset.
 *
 * @returns An analytics script tag, or an empty string when disabled.
 */
function buildAnalyticsScript(): string {
  const endpoint = process.env.WP_TREND_GOATCOUNTER_URL?.trim();
  if (!endpoint) {
    return "";
  }

  try {
    const url = new URL(endpoint);
    if (
      url.protocol !== "https:" ||
      url.pathname !== "/count" ||
      url.search ||
      url.hash
    ) {
      throw new Error("expected an HTTPS URL ending in /count");
    }
  } catch {
    console.warn(
      "Invalid WP_TREND_GOATCOUNTER_URL; analytics disabled. Use an HTTPS URL ending in /count.",
    );
    return "";
  }

  return `<script data-goatcounter="${escapeHtml(endpoint)}" async src="${GOATCOUNTER_SCRIPT_SRC}"></script>`;
}

/**
 * Build standard SEO / social-sharing meta tags for a report or index page.
 *
 * Emits a description, canonical link, Open Graph tags, and Twitter Card tags.
 * The image and page URL are absolute so social scrapers can resolve them
 * without knowing the deployment path.
 *
 * @param opts.title - Page title (also used for OG/Twitter title)
 * @param opts.description - Page description (also used for OG/Twitter)
 * @param opts.url - Absolute canonical URL for the page
 * @param opts.type - Open Graph type ("article" for reports, "website" for index)
 * @returns Newline-joined meta/link tags for the document head
 */
function buildSeoMeta(opts: {
  title: string;
  description: string;
  url: string;
  type: string;
}): string {
  const image = `${SITE_BASE_URL}assets/${REPORT_OG_IMAGE_FILE}`;
  const title = escapeHtml(opts.title);
  const description = escapeHtml(opts.description);
  const url = escapeHtml(opts.url);
  return [
    `<meta name="description" content="${description}">`,
    `<link rel="canonical" href="${url}">`,
    `<meta property="og:type" content="${opts.type}">`,
    `<meta property="og:site_name" content="WP Trend Watcher">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:image" content="${image}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${title}">`,
    `<meta name="twitter:description" content="${description}">`,
    `<meta name="twitter:image" content="${image}">`,
  ].join("\n  ");
}

/**
 * Copy the shared report stylesheet, fonts, favicon and social image into the
 * generated reports asset directory.
 *
 * @param reportsDir - Directory containing generated report HTML files.
 * @returns Relative stylesheet href for report-root HTML pages.
 */
async function ensureReportStylesheet(reportsDir: string): Promise<string> {
  const css = await readFile(REPORT_STYLESHEET_SOURCE, "utf8");
  const assetsDir = join(reportsDir, "assets");
  await mkdir(assetsDir, { recursive: true });
  await writeFile(join(assetsDir, "report.css"), css, "utf8");

  // Copy the self-hosted fonts, licenses, and favicon next to the stylesheet.
  for (const asset of REPORT_ASSET_FILES) {
    const data = await readFile(new URL(`../../assets/${asset.source}`, import.meta.url));
    await writeFile(join(assetsDir, asset.output), data);
  }

  // Copy the social-sharing image so Open Graph / Twitter cards resolve on
  // GitHub Pages deployments.
  const ogImage = await readFile(REPORT_OG_IMAGE_SOURCE);
  await writeFile(join(assetsDir, REPORT_OG_IMAGE_FILE), ogImage);

  return REPORT_STYLESHEET_HREF;
}

/** Tagline shown in the footer and contents rail. */
const REPORT_TAGLINE = "Keep the signal. Skip the noise.";

/**
 * Render the full-width pulse that closes a page hero. It doubles as the
 * hero's bottom rule.
 *
 * @param values - One value per slot, oldest first
 * @param reportDate - Report date; names the pulse so it can morph from the
 *   archive row's pulse during a view transition
 * @returns Hero pulse markup
 */
function renderHeroPulse(values: number[], reportDate?: string): string {
  const name = reportDate ? ` style="view-transition-name: report-pulse-${reportDate}"` : "";
  return `<div class="report-hero-pulse"${name}>${renderPulse(values, { width: 1200, height: 72 })}</div>`;
}

/**
 * Read articles analyzed for every weekly report, oldest first.
 *
 * @param reportsDir - Absolute path to the reports directory
 * @returns One value per report with a Markdown source and a Build Notes count
 */
async function readArchiveSeries(reportsDir: string): Promise<number[]> {
  const files = (await readdir(reportsDir)).filter((f) => /^\d{4}-\d{2}-\d{2}\.md$/.test(f)).sort();
  const series: number[] = [];
  for (const file of files) {
    const facts = parseReportFacts(file, await readFile(join(reportsDir, file), "utf8"));
    if (facts?.articlesAnalyzed != null) series.push(facts.articlesAnalyzed);
  }
  return series;
}

/**
 * Render the shared site footer: brand and tagline, two link columns, and a
 * base bar with the maintainer credit.
 *
 * @param prefix - Relative path from the page to the reports directory ("" or "../../")
 * @returns Footer markup
 */
function renderFooter(prefix: string): string {
  const issue = (template: string): string =>
    `${GITHUB_REPO_URL}/issues/new?template=${template}`;
  return `<footer class="nav-footer">
    <div class="site-footer-main">
      <div class="site-footer-brand">
        <svg class="site-mark" viewBox="0 0 512 512" fill="none" aria-hidden="true" focusable="false"><path pathLength="1" d="M24 292H72L122 140L192 380L256 232L320 380L390 140L440 292H488" stroke="currentColor" stroke-width="46" stroke-linejoin="miter" stroke-miterlimit="2.2"/></svg>
        <p class="nav-footer-tagline">${REPORT_TAGLINE}</p>
        <p class="site-footer-blurb">A weekly, human-reviewed read of the WordPress ecosystem.</p>
      </div>
      <nav class="site-footer-col" aria-label="Reports">
        <p class="site-footer-heading">Reports</p>
        <ul>
          <li><a href="${prefix}index.html">All reports</a></li>
          <li><a href="${SITE_BASE_URL}feed.xml">Subscribe via RSS</a></li>
        </ul>
      </nav>
      <nav class="site-footer-col" aria-label="Project">
        <p class="site-footer-heading">Project</p>
        <ul>
          <li><a class="repo-link" href="${GITHUB_REPO_URL}">View on GitHub ↗</a></li>
          <li><a href="${issue("source-suggestion.yml")}">Suggest a source</a></li>
          <li><a href="${issue("report-feedback.yml")}">Send feedback</a></li>
        </ul>
      </nav>
    </div>
    <div class="site-footer-base">
      <p class="nav-footer-credit">A project by <a href="https://damonacook.com">Damon Cook</a> at <a href="https://nomadigital.dev">Noma Digital</a>.</p>
      <a class="site-footer-top" href="#">↑ Back to top</a>
    </div>
  </footer>`;
}

/**
 * Format a YYYY-MM-DD report date for display.
 *
 * @param dateStr - Report date such as `2026-12-14`
 * @returns A long US date such as `December 14, 2026`
 */
function formatReportDate(dateStr: string): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

/**
 * Format the span of the archive, such as `Jun 12 – Dec 14, 2026`.
 *
 * @param first - Oldest report date, YYYY-MM-DD
 * @param last - Newest report date, YYYY-MM-DD
 * @returns Short date range; years appear on both ends only when they differ
 */
function formatReportRange(first: string, last: string): string {
  const parse = (value: string): Date => {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day);
  };
  const start = parse(first);
  const end = parse(last);
  const short = { month: "short", day: "numeric" } as const;
  const startText = start.toLocaleDateString("en-US", {
    ...short,
    ...(start.getFullYear() === end.getFullYear() ? {} : { year: "numeric" }),
  });
  const endText = end.toLocaleDateString("en-US", { ...short, year: "numeric" });
  return first === last ? endText : `${startText} – ${endText}`;
}

/** A neighboring report shown in the previous/next navigation. */
interface ReportNeighbor {
  date: string;
  title: string;
}

/**
 * Read a neighboring report's date and headline.
 *
 * @param dir - Directory containing the Markdown reports
 * @param file - Neighbor filename such as `2026-12-06.md`
 * @returns The neighbor's date and SEO headline (empty when it has none)
 */
async function readNeighbor(dir: string, file: string): Promise<ReportNeighbor> {
  const date = dateFromFilename(file);
  const fallbackTitle = `WordPress Trend Report — ${date}`;
  const seo = extractReportSeoMetadata(await readFile(join(dir, file), "utf8"), {
    title: fallbackTitle,
    description: REPORT_SEO_DESCRIPTION,
  });
  return { date, title: seo.title === fallbackTitle ? "" : seo.title };
}

/**
 * Render previous/next report navigation for a single report page.
 *
 * @param previous - The next-older report, if any
 * @param next - The next-newer report, if any
 * @returns Navigation markup, or an empty string when there are no neighbors
 */
function renderReportPager(
  previous: ReportNeighbor | undefined,
  next: ReportNeighbor | undefined,
): string {
  if (!previous && !next) return "";
  const link = (neighbor: ReportNeighbor | undefined, rel: "prev" | "next"): string => {
    if (!neighbor) return '<span aria-hidden="true"></span>';
    const label = rel === "prev" ? "← Previous report" : "Next report →";
    const title = neighbor.title
      ? `\n      <span class="report-pager-title">${escapeHtml(neighbor.title)}</span>`
      : "";
    return `<a class="report-pager-link report-pager-${rel}" rel="${rel}" href="${neighbor.date}.html">
      <span class="report-pager-label">${label}</span>
      <span class="report-pager-date">${formatReportDate(neighbor.date)}</span>${title}
    </a>`;
  };
  return `<nav class="report-pager" aria-label="Previous and next reports">
    ${link(previous, "prev")}
    ${link(next, "next")}
  </nav>`;
}

/**
 * Generate a styled HTML report from a Markdown report file.
 *
 * Reads the Markdown, converts to HTML via the shared renderer, writes the
 * shared stylesheet, and writes an HTML file alongside the original.
 *
 * @param mdPath - Absolute path to the Markdown report (e.g. reports/2026-06-12.md)
 * @returns Absolute path to the generated HTML file
 */
export async function generateHtmlReport(mdPath: string): Promise<string> {
  return writeReportHtml(mdPath, true);
}

/**
 * Render one report's HTML, optionally refreshing the previous report's page.
 *
 * The previous report links forward to this one, so a newly published report
 * rewrites its predecessor's HTML to add that "Next report" link.
 *
 * @param mdPath - Absolute path to the Markdown report
 * @param refreshPrevious - Whether to also rewrite the previous report's HTML
 * @returns Absolute path to the generated HTML file
 */
async function writeReportHtml(
  mdPath: string,
  refreshPrevious: boolean,
): Promise<string> {
  const md = await readFile(mdPath, "utf8");
  const date = dateFromFilename(mdPath);
  const stylesheetHref = await ensureReportStylesheet(dirname(mdPath));
  const fallbackTitle = `WordPress Trend Report — ${date}`;
  const seo = extractReportSeoMetadata(md, {
    title: fallbackTitle,
    description: REPORT_SEO_DESCRIPTION,
  });
  const hasHeadline = seo.title !== fallbackTitle;
  const bodyHtml = renderReportBody(md);
  const analyticsScript = buildAnalyticsScript();

  // Neighboring reports (by date) for the previous/next navigation.
  const reportDir = dirname(mdPath);
  const reportFiles = (await readdir(reportDir))
    .filter((file) => /^\d{4}-\d{2}-\d{2}\.md$/.test(file))
    .sort();
  const position = reportFiles.indexOf(`${date}.md`);
  const previousFile = position > 0 ? reportFiles[position - 1] : undefined;
  const nextFile =
    position >= 0 && position < reportFiles.length - 1
      ? reportFiles[position + 1]
      : undefined;
  const pagerHtml = renderReportPager(
    previousFile ? await readNeighbor(reportDir, previousFile) : undefined,
    nextFile ? await readNeighbor(reportDir, nextFile) : undefined,
  );

  // Extract the h1 heading for the report hero. Only the title portion
  // (before the " — " separator) becomes a link back to the index; the
  // trailing date stays as plain text so it isn't part of the click target.
  const h1Match = md.match(/^#\s+(.*)$/m);
  let headerHtml: string;
  if (h1Match) {
    const h1Id = slugify(h1Match[1]);
    const dashIdx = h1Match[1].indexOf(" — ");
    const linkText = dashIdx >= 0 ? h1Match[1].slice(0, dashIdx) : h1Match[1];
    const restText = dashIdx >= 0 ? h1Match[1].slice(dashIdx) : "";
    // Reports with their own SEO title lead with that headline; the masthead
    // links back to the archive. Older reports keep the linked generic title.
    const h1Inner = hasHeadline
      ? escapeHtml(seo.title)
      : `<a href="index.html" title="Back to all reports">${linkText}</a>${restText}`;
    headerHtml = `<header class="report-header report-hero">\n  <div class="report-hero-copy">\n    <div class="report-kicker">Weekly field notes · ${date}</div>\n    <h1 id="${h1Id}" style="view-transition-name: report-title-${date}">${h1Inner}</h1>\n    <p class="report-description">${escapeHtml(seo.description)}</p>\n  </div>\n  ${renderHeroPulse(countArticlesByDay(md, date), date)}\n</header>`;
  } else {
    headerHtml = `<header class="report-header report-hero">\n  <div class="report-hero-copy">\n    <div class="report-kicker">Weekly field notes · ${date}</div>\n    <h1 style="view-transition-name: report-title-${date}"><a href="index.html" title="Back to all reports">WordPress Trend Report</a> — ${date}</h1>\n    <p class="report-description">${escapeHtml(seo.description)}</p>\n  </div>\n  ${renderHeroPulse(countArticlesByDay(md, date), date)}\n</header>`;
  }

  // Build table of contents from h2 headings (if 2 or more exist)
  const tocEntries = extractToc(bodyHtml);
  let tocHtml = "";
  if (tocEntries.length >= 2) {
    const links = tocEntries
      .map(
        (entry) =>
          `    <li><a href="#${entry.id}">${entry.text}</a></li>`,
      )
      .join("\n");
    tocHtml = `<nav class="toc">\n  <h2>Contents</h2>\n  <ul>\n${links}\n  </ul>\n</nav>`;
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(seo.title)}</title>
  <link rel="stylesheet" href="${stylesheetHref}">
  ${renderHeadAssets("")}
${analyticsScript}
  ${buildSeoMeta({
    title: seo.title,
    description: seo.description,
    url: `${SITE_BASE_URL}${date}.html`,
    type: "article",
  })}
</head>
<body class="report-page">
  ${renderMasthead("")}
  ${headerHtml}
  <div class="report-layout">
    <aside class="report-rail">
      <div class="report-rail-label">This issue</div>
      <p>${date}<br>${REPORT_TAGLINE}</p>
      ${tocHtml}
    </aside>
    <main class="report-main">
      <div class="report-body">
      ${bodyHtml}
      </div>
      ${pagerHtml}
    </main>
  </div>
  ${renderFooter("")}
</body>
</html>`;

  const outPath = join(dirname(mdPath), `${date}.html`);
  await writeFile(outPath, html, "utf8");

  if (refreshPrevious && previousFile) {
    const previousHtml = join(reportDir, previousFile.replace(/\.md$/, ".html"));
    if (await readFile(previousHtml).then(() => true, () => false)) {
      await writeReportHtml(join(reportDir, previousFile), false);
    }
  }
  return outPath;
}

/**
 * Read the title and scope line from an editorial page's Markdown source.
 *
 * @param source - Markdown source of the editorial page
 * @returns The first `#` heading and the `<!-- KICKER: ... -->` comment, with
 *   defaults when either is missing
 */
function parseEditorialMeta(source: string): { title: string; kicker: string } {
  return {
    title: source.match(/^#\s+(.*)$/m)?.[1] ?? "Year in Review",
    kicker: source.match(/^<!-- KICKER:\s*(.*?)\s*-->$/m)?.[1] ?? "Editorial",
  };
}

/**
 * Find editorial pages published under `reports/year-in-review/<year>/`.
 *
 * @param reportsDir - Absolute path to the reports directory
 * @returns Pages with a generated `index.html`, newest year first
 */
async function findYearInReviewPages(
  reportsDir: string,
): Promise<{ href: string; title: string; kicker: string }[]> {
  const root = join(reportsDir, "year-in-review");
  const years = (await readdir(root).catch(() => [] as string[])).sort().reverse();
  const pages: { href: string; title: string; kicker: string }[] = [];
  for (const year of years) {
    try {
      await readFile(join(root, year, "index.html"), "utf8");
      const source = await readFile(join(root, year, "index.md"), "utf8");
      pages.push({ href: `year-in-review/${year}/`, ...parseEditorialMeta(source) });
    } catch {
      continue;
    }
  }
  return pages;
}

/**
 * Render the archive notice linking to the latest year-in-review page.
 *
 * @param page - Latest year-in-review page, if any
 * @returns Notice markup, or an empty string when there is no page
 */
function renderYearInReviewNotice(
  page: { href: string; title: string; kicker: string } | undefined,
): string {
  if (!page) return "";
  return `  <aside class="report-index-notice" aria-label="Year in review">
    <span class="report-index-notice-label">New</span>
    <a href="${escapeHtml(page.href)}">${escapeHtml(page.title)}</a>
    <span class="report-index-notice-meta">${escapeHtml(page.kicker)}</span>
  </aside>
`;
}

/**
 * Generate the "year in review" HTML page from its Markdown source.
 *
 * The source lives in a subdirectory of `reports/` (for example
 * `reports/year-in-review/2026/index.md`) so the archive index and RSS feed,
 * which only scan top-level dated files, never treat it as a weekly report.
 * The page reuses the shared stylesheet, masthead, and SEO helpers.
 *
 * A `<!-- KICKER: ... -->` comment in the Markdown sets the short scope line
 * shown above the title.
 *
 * @param mdPath - Absolute path to `reports/year-in-review/<year>/index.md`
 * @returns Absolute path to the generated `index.html` beside the Markdown
 */
export async function generateYearInReviewPage(
  mdPath: string,
): Promise<string> {
  const source = await readFile(mdPath, "utf8");
  const { title: h1, kicker } = parseEditorialMeta(source);
  const pageDir = dirname(mdPath);
  const reportsDir = join(pageDir, "..", "..");
  const depthPrefix = "../../";
  await ensureReportStylesheet(reportsDir);

  const seo = extractReportSeoMetadata(source, {
    title: "WP Trend Watcher — Year in Review",
    description: REPORT_SEO_DESCRIPTION,
  });
  const bodyMd = source
    .replace(/^<!--.*-->$/gm, "")
    .replace(/^#\s+.*$/m, "")
    .trim();
  const bodyHtml = renderMarkdown(bodyMd);
  const tocEntries = extractToc(bodyHtml);
  const tocHtml =
    tocEntries.length >= 2
      ? `<nav class="toc">\n  <h2>Contents</h2>\n  <ul>\n${tocEntries
          .map((entry) => `    <li><a href="#${entry.id}">${entry.text}</a></li>`)
          .join("\n")}\n  </ul>\n</nav>`
      : "";
  const year = basename(pageDir);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(seo.title)}</title>
  <link rel="stylesheet" href="${depthPrefix}${REPORT_STYLESHEET_HREF}">
  ${renderHeadAssets(depthPrefix)}
${buildAnalyticsScript()}
  ${buildSeoMeta({
    title: seo.title,
    description: seo.description,
    url: `${SITE_BASE_URL}year-in-review/${year}/`,
    type: "article",
  })}
</head>
<body class="report-page">
  ${renderMasthead(depthPrefix)}
  <header class="report-header report-hero">
  <div class="report-hero-copy">
    <div class="report-kicker">${escapeHtml(kicker)}</div>
    <h1><a href="${depthPrefix}index.html" title="Back to all reports">${escapeHtml(h1)}</a></h1>
    <p class="report-description">${escapeHtml(seo.description)}</p>
  </div>
  ${renderHeroPulse(await readArchiveSeries(reportsDir))}
</header>
  <div class="report-layout">
    <aside class="report-rail">
      <div class="report-rail-label">Scope</div>
      <p>Six months, not a full year<br>Human-reviewed</p>
      ${tocHtml}
    </aside>
    <main class="report-main">
      <div class="report-body">
      ${bodyHtml}
      </div>
    </main>
  </div>
  ${renderFooter(depthPrefix)}
</body>
</html>`;

  const outPath = join(pageDir, "index.html");
  await writeFile(outPath, html, "utf8");
  return outPath;
}

/**
 * Return the filename for a generated report archive page.
 *
 * @param page - One-based archive page number
 * @returns Archive page filename, with the first page at index.html
 */
function getIndexPageFilename(page: number): string {
  return page === 1 ? "index.html" : `page-${page}.html`;
}

/**
 * Render accessible navigation between generated report archive pages.
 *
 * @param page - One-based current archive page number
 * @param pageCount - Total number of archive pages
 * @returns Pagination navigation markup, or an empty string for one page
 */
function renderIndexPagination(page: number, pageCount: number): string {
  if (pageCount <= 1) {
    return "";
  }

  const previous =
    page > 1
      ? `<a href="${getIndexPageFilename(page - 1)}" rel="prev">← Newer reports</a>`
      : '<span aria-hidden="true"></span>';
  const next =
    page < pageCount
      ? `<a href="${getIndexPageFilename(page + 1)}" rel="next">Older reports →</a>`
      : '<span aria-hidden="true"></span>';

  return `    <nav class="report-pagination" aria-label="Report archive pages">
      ${previous}
      <span class="report-pagination-status" aria-current="page">Page ${page} of ${pageCount}</span>
      ${next}
    </nav>`;
}

/**
 * Generate the index.html listing page and any subsequent archive pages.
 *
 * Scans for *.html report files (skipping generated archive pages) and
 * produces six report cards per page sorted by date descending.
 *
 * @param reportsDir - Absolute path to the reports directory
 * @returns Absolute path to the first archive page, index.html
 */
export async function generateIndexPage(reportsDir: string): Promise<string> {
  const stylesheetHref = await ensureReportStylesheet(reportsDir);
  const analyticsScript = buildAnalyticsScript();
  const files = await readdir(reportsDir);
  const yearInReview = (await findYearInReviewPages(reportsDir))[0];
  const archiveSeries = await readArchiveSeries(reportsDir);
  const htmlFiles = files
    .filter((f) => f.endsWith(".html") && f !== "index.html" && !/^page-\d+\.html$/.test(f))
    .sort()
    .reverse();

  const reportCount = htmlFiles.length;
  const archiveStat =
    reportCount > 0
      ? `<p class="report-index-count"><strong>${reportCount}</strong><span>${reportCount === 1 ? "weekly report" : "weekly reports"}</span><span class="report-index-range">${formatReportRange(htmlFiles[htmlFiles.length - 1].replace(".html", ""), htmlFiles[0].replace(".html", ""))}</span></p>`
      : "";
  const reportLabel =
    reportCount === 1
      ? "1 weekly WordPress ecosystem trend report."
      : `${reportCount} weekly WordPress ecosystem trend reports.`;

  const cards = await Promise.all(
    htmlFiles.map(async (f, i) => {
      const dateStr = f.replace(".html", "");
      const fallback: ReportSeoMetadata = {
        title: `WordPress Trend Report — ${dateStr}`,
        description: REPORT_SEO_DESCRIPTION,
      };
      let seo = fallback;
      let pulseValues: number[] = [];
      try {
        const markdown = await readFile(join(reportsDir, `${dateStr}.md`), "utf8");
        seo = extractReportSeoMetadata(markdown, fallback);
        pulseValues = countArticlesByDay(markdown, dateStr);
      } catch {
        // Older generated reports may not have a Markdown source beside them.
      }
      const formattedDate = formatReportDate(dateStr);
      const labelHtml =
        i === 0
          ? `\n    <span class="report-card-label">Latest report</span>`
          : "";
      return `    <a href="${f}" class="report-card">
      <span class="report-card-date">${formattedDate}</span>
      <span class="report-card-title" style="view-transition-name: report-title-${dateStr}">${escapeHtml(seo.title)}</span>
      <span class="report-card-description">${escapeHtml(seo.description)}</span>${labelHtml}
      <span class="report-card-pulse" style="view-transition-name: report-pulse-${dateStr}">${renderPulse(pulseValues, { width: 160, height: 48, max: 8 })}</span>
    </a>`;
    }),
  );

  const pageCount = Math.max(1, Math.ceil(cards.length / REPORTS_PER_INDEX_PAGE));
  await Promise.all(
    files
      .filter((file) => /^page-\d+\.html$/.test(file))
      .map((file) => rm(join(reportsDir, file))),
  );

  for (let page = 1; page <= pageCount; page += 1) {
    const pageCards = cards
      .slice((page - 1) * REPORTS_PER_INDEX_PAGE, page * REPORTS_PER_INDEX_PAGE)
      .join("\n");
    const filename = getIndexPageFilename(page);
    const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>WP Trend Watcher — Reports</title>
  <link rel="stylesheet" href="${stylesheetHref}">
  ${renderHeadAssets("")}
${analyticsScript}
  ${buildSeoMeta({
    title: "WP Trend Watcher — Reports",
    description: "Weekly human-reviewed WordPress ecosystem trend reports.",
    url: `${SITE_BASE_URL}${filename}`,
    type: "website",
  })}
  <link rel="alternate" type="application/rss+xml" title="WP Trend Watcher" href="${SITE_BASE_URL}feed.xml">
</head>
<body class="report-index">
  ${renderMasthead("")}
  <header class="report-header report-hero report-index-hero">
    <div class="report-hero-copy">
      <div class="report-kicker">Weekly field notes · archive</div>
      <h1>What’s moving<br>in WordPress?</h1>
      <p class="report-description">${REPORT_TAGLINE} A weekly read of the WordPress ecosystem for people who build with it: releases, tools, and what they mean. Summarized by a local model, reviewed by me.</p>
      ${archiveStat}
    </div>
    ${renderHeroPulse(archiveSeries)}
  </header>
${page === 1 ? renderYearInReviewNotice(yearInReview) : ""}  <section class="report-index-archive" aria-labelledby="recent-reports-title">
    <div class="report-index-heading">
      <h2 id="recent-reports-title">Recent reports</h2>
      <span class="meta">${reportLabel}</span>
    </div>
    <div class="report-card-grid">
  ${pageCards}
    </div>
${renderIndexPagination(page, pageCount)}
  </section>
  ${renderFooter("")}
</body>
</html>`;
    await writeFile(join(reportsDir, filename), indexHtml, "utf8");
  }

  return join(reportsDir, "index.html");
}
