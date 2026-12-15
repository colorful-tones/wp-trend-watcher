# WP Trend Watcher

![WP Trend Watcher social card](assets/WP-Trend-Watcher_1200x630.png)

WP Trend Watcher is a lightweight, open-source workflow for helping WordPress developers stay informed about changes in the WordPress ecosystem through AI-assisted, human-reviewed analysis.

The goal is not to automate opinions, replace expertise, or publish without review.

The goal is to collect useful WordPress ecosystem updates, summarize them efficiently, review them with human judgment, and produce a weekly report that developers can actually use.

## Latest Reports

Published weekly reports are available at [colorful-tones.github.io/wp-trend-watcher](https://colorful-tones.github.io/wp-trend-watcher/). Subscribe to new reports via RSS at [colorful-tones.github.io/wp-trend-watcher/feed.xml](https://colorful-tones.github.io/wp-trend-watcher/feed.xml).

## Intended Audience

Freelance and agency WordPress developers who want to stay current without reading every Make post, Developer Blog update, and ecosystem article.

## Requirements

- **Node.js 24** (pinned in `.nvmrc` and `engines`). nvm is recommended for version management but not required. Run `nvm install` if the pinned major is not installed.
- **pnpm 11** (pinned in `packageManager`). Corepack bundled with Node.js 24 provides the correct pnpm version automatically when enabled.
- **Corepack enabled** — run `corepack enable` after installing or switching Node.js versions.
- **git** — to clone the repo.
- **A local LLM provider** for summarization: LM Studio, Ollama, or any OpenAI-compatible endpoint. Collection, doctor, and review work without one, but summarization requires it.
- **macOS, Linux, or WSL2**. The tooling assumes a Unix-like environment.

## Quick Start

```bash
git clone https://github.com/colorful-tones/wp-trend-watcher.git
cd wp-trend-watcher
nvm use
corepack enable
pnpm install
cp .env.example .env   # edit if using a different model or provider
cp sources.example.yaml sources.yaml  # optional: customize sources
pnpm collect           # add -- --days 7 for recent articles
pnpm summarize         # requires a local LLM endpoint for summarization
```

Summarization requires a local LLM provider (see Requirements above). LM Studio users should set `WP_TREND_MAX_TOKENS=2048` in `.env` for predictable report generation. The CLI automatically loads `.env` from the project root.

## What This Does

```bash
pnpm collect         # Fetch RSS feeds from the configured sources (7 in `sources.example.yaml`: 4 Tier 1 + 3 Tier 2), store articles as JSON
pnpm summarize       # Fetch article content, generate summaries, synthesize the weekly report, and build HTML + index
pnpm generate-report # Regenerate the report from saved article summaries
pnpm index-page      # Regenerate the reports index.html listing page and RSS feed
pnpm doctor          # Check environment readiness before first summarize
pnpm review          # Review checklist for the latest report
pnpm stats           # Print statistics about published reports as JSON (counts, sources, models, review time)
pnpm generate-descriptions # Fill or regenerate SEO descriptions
pnpm weekly          # Run the full weekly workflow (doctor → collect → summarize → review → review server)
```

`pnpm weekly` is the recommended single-command workflow. It runs doctor, collect, summarize, and review sequentially, then starts a local review server at http://127.0.0.1:3001/review where you can view automated checks, read the rendered report, and save your "What I'm Watching" observations. Saving through the review page updates the canonical Markdown report, asks the configured LLM to generate the final SEO description from the reviewed report, and regenerates HTML. Press Ctrl-C to stop the server when you're done.

Use `pnpm weekly -- --no-open` to skip the automatic browser launch. Pass collect options through the weekly command, for example `pnpm weekly -- --days 6` to limit collection to the last six days; combine them as `pnpm weekly -- --days 6 --no-open`.

Individual commands remain available for diagnosis and recovery — for example, running `pnpm collect` or `pnpm summarize` separately when you only need that step.

`pnpm summarize` produces an HTML report alongside the Markdown file and writes shared report styles to `reports/assets/report.css`. The self-hosted TikTok Sans and Lilex fonts, their licenses, and the favicon are copied to `reports/assets/` alongside it. Reports are deployed to [GitHub Pages](https://colorful-tones.github.io/wp-trend-watcher/) on every push to `main` via the `pages.yml` workflow. Configure GitHub Pages to deploy from the `github-pages` environment (Settings → Pages → Source: GitHub Actions).

The `reports/feed.xml` RSS feed is rebuilt alongside the reports index by `pnpm index-page`, `pnpm summarize`, `pnpm generate-report`, and `pnpm regen-html`, so subscribers always see the current archive.

Generated report pages use a single theme (TikTok Sans and Lilex, self-hosted) with a System, Light, and Dark mode switch in the masthead. An explicit Light or Dark choice is saved in the browser's local storage and reused across the report index and individual reports; System follows the operating system. See [Report Design](docs/report-design.md).

Generated reports also include concise SEO metadata in the canonical Markdown source. The title is created during report synthesis; the description is created after human review notes are saved. The description is used for page metadata, Open Graph/Twitter cards, the visible report introduction, and report index-card summaries. If generation is unavailable, the human save still succeeds and HTML uses a safe generic fallback.

To backfill historical or existing reports, run `pnpm generate-descriptions` to fill only reports still using the generic fallback. Use `pnpm generate-descriptions --date YYYY-MM-DD` to target one report without overwriting a valid description, `pnpm generate-descriptions --all --date YYYY-MM-DD` to force-regenerate one report, or `pnpm generate-descriptions --all` to force-regenerate every report. These commands modify only invisible Markdown SEO metadata and generated HTML/index files; they do not change article data or human-written report sections. See [Weekly Workflow](docs/weekly-workflow.md) for the full backfill procedure and review guidance.

See [Summarization](docs/summarization.md) for provider configuration, model options, and synthesis strategy.

## Project Principles

- Human reviewed.
- Budget conscious.
- Provider agnostic.
- Open source first.
- Simple before clever.

See:

- [Weekly Workflow](docs/weekly-workflow.md)
- [Project Philosophy](docs/philosophy.md)
- [Sources](docs/sources.md)
- [Summarization](docs/summarization.md)
- [Human Review](docs/human-review.md)
- [Report Design](docs/report-design.md)
- [Cost Notes](docs/cost-notes.md)
- [Contributing](CONTRIBUTING.md)

## Feedback & Sources

Found a gap in the latest report? [Open a report feedback issue](https://github.com/colorful-tones/wp-trend-watcher/issues/new?template=report-feedback.yml).

Want to suggest a new RSS source? [Open a source suggestion issue](https://github.com/colorful-tones/wp-trend-watcher/issues/new?template=source-suggestion.yml).

Both templates walk you through what's needed — takes about a minute.

## Changelog

### 0.18.1

- Replay an archive card's pulse trace on hover and keyboard focus, replay the footer logo draw on hover and focus, and move each section's spike across its rule as the page scrolls.

### 0.18.0

- Add `pnpm stats` for statistics about the published reports, a "year in review" editorial page type under `reports/year-in-review/`, and an archive notice that links to it.
- Redesign reports with a single TikTok Sans and Lilex theme built from the project's brand colors, with a System / Light / Dark switch that follows the system setting by default. Fonts are self-hosted, so pages no longer load Google Fonts.
- Remove the three selectable report themes and the display settings dialog.
- Add the pulse W logo and favicon.
- Add pulse traces built from each report's article dates and the archive's weekly counts, turn the archive into a field log with the latest report as a lime panel, and tighten corner radii.
- Lead reports with their SEO headline, add numbered sections, a sweep-in animation on the hero pulse, color-block banners, violet lens rings, a paper grain in light mode, and the tagline in the page footers.
- Add previous/next report links on each report page, a self-drawing logo, a refreshed social card with the new mark, and a structured footer with project links and a credit to damonacook.com and nomadigital.dev.
- Add page transitions where the browser supports them: archive rows morph into the report hero, and previous/next report links slide in the direction of time.

### 0.17.0

- Require Node.js 24 for local commands and GitHub Pages builds; align the doctor runtime check with this requirement.
- Update pnpm 11 and compatible dependency releases, retaining Node.js 24 types.

For older releases, see the [GitHub Releases page](https://github.com/colorful-tones/wp-trend-watcher/releases).
