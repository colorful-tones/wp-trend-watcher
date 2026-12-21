# Report Design

Generated reports, the archive index, and editorial pages share one stylesheet, `src/summarize/report.css`. `pnpm summarize`, `pnpm index-page`, and `pnpm regen-html` copy it to `reports/assets/report.css`.

## Light and dark

There is one theme with two modes and three choices. The masthead has a System / Light / Dark switch. System (the default) follows the reader's color scheme live; Light and Dark override it. Only an explicit Light or Dark choice is stored in `localStorage` under `wp-trend-watcher-mode`, and choosing System removes it. A small inline script in `<head>` applies the stored choice to `<html data-mode>` before first paint. Without JavaScript the page still follows the system setting.

Every color is declared once with `light-dark()` in the `:root` token block, so there is no second set of dark overrides to keep in sync.

## Brand and tokens

The palette comes from the social image: ink `#242238`, cream `#F4F1E8`, lime `#B4D900`, violet `#6B5CE7`. Raw lime and violet do not meet text contrast, so text uses derived tints:

| Role | Light | Dark |
| --- | --- | --- |
| Page | cream `#F4F1E8` | ink `#242238` |
| Text | ink | cream |
| Muted text | `#5B5873` | `#B9B5C8` |
| Links | `#4F3FD0` | `#A99FFF` |
| Kicker and accent text | `#5C7000` | lime |

Lime is otherwise used as a fill with ink text on top (labels, active markers), never as body text on cream.

## Type

TikTok Sans (text and display) and Lilex (kickers, dates, code) are self-hosted as WOFF2 from `assets/fonts/` with their OFL licenses; the generator copies them next to the stylesheet, so pages make no third-party font requests. See `assets/fonts/README.md` for sources.

## Logo

The mark is a lime pulse line drawn as a W. Source files are in `assets/logo/`; the favicon is copied to `reports/assets/favicon.svg`, and the masthead draws the mark inline so it can change color with the mode.

## Pulse traces

Decorative SVG traces are generated at build time by `src/summarize/pulse.ts`, with no JavaScript. A report's hero and its archive row show articles published per day in the report's week (from the dates in Source Articles). The archive and year-in-review heroes show articles analyzed per weekly report, oldest first. A small spike on each section rule echoes the logo.

## Personality

- Hero titles are weight 800. Reports with their own SEO title lead with that headline (the masthead links back to the archive); older reports keep the generic linked title.
- Sections are numbered in Lilex, in the contents rail and on each section rule.
- Violet lens rings from the social image sit faintly behind heroes; light mode has a very light paper grain (transparent in dark).
- Color blocks mark the moments that matter: the latest report, the year-in-review scope banner (lime), and the archive's year-in-review notice (violet).
- The tagline "Keep the signal. Skip the noise." appears in the contents rail, the index intro and every footer. The index intro copy is first person; edit it in `generateIndexPage` in `src/summarize/html.ts`.

The hero pulse sweeps in left to right once on load (CSS `clip-path` animation, skipped when the reader prefers reduced motion). An archive card's trace replays the same sweep when the card is hovered or keyboard-focused.

## Report navigation and footer

Each report page ends with previous/next links to the neighboring dated reports (headline and date). Generating a report also rewrites its predecessor's HTML so the older page gains its "Next report" link; `pnpm regen-html` rebuilds all of them. Every page shares one footer (`renderFooter` in `src/summarize/html.ts`): the mark and tagline, a Reports column (all reports, RSS), a Project column (GitHub, suggest a source, send feedback), and a base bar crediting the maintainer with links to damonacook.com and nomadigital.dev.

## Page transitions

Pages opt in to cross-document view transitions with `@view-transition { navigation: auto }` (inside `prefers-reduced-motion: no-preference`). Browsers without support, and readers who prefer reduced motion, get ordinary navigation.

- The masthead has its own transition name and stays fixed while the rest of the page changes.
- Archive rows and report heroes share per-date names (`report-pulse-YYYY-MM-DD`, `report-title-YYYY-MM-DD`), so opening a report morphs the row's pulse and title into the hero. Names must be unique per page, so each date appears once.
- Moving between two dated reports slides with time (older to newer slides left). A small `pagereveal` script in `<head>` picks the direction with a view transition type and skips the hero pulse sweep when arriving from the archive.
- Everything else uses a short fade and rise.

## Logo animation

The `.site-mark` pulse W draws itself with a stroke-dash animation (`pathLength="1"`, CSS only): once on the first page of a browser session (the head script sets `.mark-intro` and remembers it in `sessionStorage`), again whenever the masthead brand is hovered or focused, and as the footer mark scrolls into view where scroll-driven animations are supported. Hovering or focusing the footer mark replays the draw.

On report pages each section rule has an ECG-style scan, with no JavaScript. The spike travels left to right along the rule as the page scrolls (registered `--spike-t`, driven by a root scroll timeline) and is invisible until light reaches it. Every 7 seconds a pulse of light fires from the left edge of the rule and runs right (registered `--scan`, `rule-scan` on `.report-body > h2`; the rule is drawn as a background layer so the light can ride on it), and the spike fades in as the pulse passes over it and out as the tail clears it. The spike's opacity is computed from the two numbers (`--scan-d`), assuming a spike centre of about `0.035 + 0.93 * --spike-t` of the rule width, so it can drift slightly off the light on very narrow or very wide layouts. Sections are staggered by 1.5 seconds via `--scan-delay`. Without scroll-driven animation support the spike stays at the left. Reduced-motion readers see the static rule and a full-strength spike.

## Archive hero hierarchy

The archive hero reads in one column: kicker, headline, intro, then a quiet stat line (report count in lime, "weekly reports", and the first-to-last report date range, computed from the archive) sitting just above the pulse trace. The count is a caption for the trace, not a second headline, so it no longer competes with the title at any width. On narrow screens the date range wraps to its own line.

## Design source (Paper)

The design lives in the "WP Trend Watcher" Paper file (https://app.paper.design/file/01M730X3GWZ3PGT3T6JG9KG1PQ), organized in three pages:

- **Brand**: the social image (the 1200x630 card, exported to `assets/WP-Trend-Watcher_1200x630.png`), the archived v1 card, and the logo and icon sheet.
- **System**: Foundations (brand colors, light/dark color roles with contrast, type scale, shape and motion notes) and Components in dark and light (masthead and mode switch, archive hero, notices and banners, archive field log, section heading, pager, footer).
- **Pages**: report page mockups in dark and light.

Design tokens in the file mirror `src/summarize/report.css`; update both together. If you re-export the social image, keep the filename so Open Graph URLs stay stable (scrapers may cache the old card for a while).
