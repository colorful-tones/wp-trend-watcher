# Weekly Report Workflow

The sequence of commands to go from zero to a published weekly report.

## Quick Start (Recommended)

```bash
pnpm weekly
```

Runs the entire pipeline in one command: doctor → collect → summarize → review → opens a local review page. After reviewing and saving your observations, the server generates the SEO description from the final report and rebuilds HTML. Then press Ctrl-C to stop the server.

Use `pnpm weekly -- --no-open` to skip the automatic browser launch. Pass collect options through the weekly command, such as `pnpm weekly -- --days 6` to collect only articles from the last six days. Combine options with `pnpm weekly -- --days 6 --no-open`.

Individual commands below remain available for diagnosis and recovery.

## Step-by-Step Commands

### 1. Doctor Check

```bash
pnpm doctor
```

Verifies Node/pnpm versions, `.env` presence, provider config, endpoint reachability, source count, and directory writability. Exits nonzero only for real blockers. Run this before your first summarization, or anytime after changing providers.

### 2. Collect Articles

```bash
pnpm collect -- --days 7
```

Fetches RSS feeds from all configured sources (6 by default: 4 Tier 1 + 2 Tier 2). Filters to articles published in the last 7 days, deduplicates, and writes `data/articles/YYYY-MM-DD/articles.json`.

The collection date uses the machine's local calendar date. Summaries and report filenames inherit that date, even if summarization happens on a later day. The precise `collectedAt` timestamp stays in UTC. Existing collections and published reports are not renamed, so their URLs remain unchanged.

- Omit `-- --days 7` to auto-calculate from the most recent report date (falls back to 7 days if no reports exist).
- Adjust the number for a different window (`-- --days 3`, `-- --days 14`).

### 3. Summarize

```bash
pnpm summarize
```

The heavy step. Fetches each article's content, generates per-article summaries via your LLM, runs cross-article synthesis for trends and implications, assembles the full report, and builds the HTML + reports index page. Output lands in `reports/YYYY-MM-DD.md` and `reports/YYYY-MM-DD.html`.

- Requires your LLM provider to be running.
- First run is slowest (every article is new). Subsequent runs within the same week only summarize new articles — cached summaries from `data/articles/YYYY-MM-DD/summaries.json` are reused.
- Provider/model are controlled by `.env` variables. See [Summarization](summarization.md) for the full table.

### 4. Review

```bash
pnpm review
```

Runs the automated review checklist against the latest report. Checks: Weekly Summary presence, source article references, weasel words, Build Notes completeness, What I'm Watching content, markdown link validity, and HTML report presence. Exits nonzero only for true blockers.

### 5. Human Review

Open `reports/YYYY-MM-DD.md` and:

- Check source accuracy — do summaries match the original articles?
- Remove weak or unsupported claims.
- Decide which trends actually matter.
- Fill in the `What I'm Watching` section with personal observations.
- Add any missing developer implications.
- Update Build Notes with review time.

See [Human Review](human-review.md) for the full checklist.

### 6. Generate the SEO Description

Saving the review page is the normal final workflow step. It writes the human notes first, then asks the configured LLM to create one concise description from the final reviewed Markdown, and finally regenerates the matching HTML. If the provider is unavailable, the report remains saved and can be retried later.

To fill historical reports that do not yet have a post-review description:

```bash
pnpm generate-descriptions
```

This scans `reports/YYYY-MM-DD.md`, skips reports that already contain a custom description, and generates descriptions only for reports still using the deterministic fallback. Each changed Markdown report gets matching HTML regenerated, and the report index is rebuilt at the end. The command uses the provider and model configured through the normal `.env` settings documented in [Summarization](summarization.md).

For existing and past reports, choose the narrowest command that matches the intended change:

```bash
# Fill only reports that are missing a generated description.
pnpm generate-descriptions

# Fill or replace descriptions for one report, even if it already has one.
pnpm generate-descriptions --all --date 2026-08-10

# Replace descriptions for every report, including valid custom descriptions.
pnpm generate-descriptions --all

# Inspect a single report without overwriting an existing custom description.
pnpm generate-descriptions --date 2026-08-10
```

The command changes only the report Markdown's invisible `SEO_DESCRIPTION` metadata and generated presentation files (`reports/*.html` and `reports/index.html`). It does not recollect articles, resummarize articles, or alter human-written report sections. Description requests use the report title, analytical sections, human notes, and source titles; long article inventories and Build Notes are excluded to keep the model context bounded. Each failure is reported with its report date and a sanitized provider error. Review the generated Markdown and HTML diffs before committing a backfill.

### 7. Regenerate (if needed)

```bash
pnpm generate-report
```

If you edited the report Markdown and want to rebuild the HTML, or if you want to re-run the cross-article synthesis step without re-summarizing articles, run this. It uses saved article summaries from `summaries.json` and skips content fetching and per-article LLM calls.

To refresh the HTML for every report from its Markdown without any LLM calls (for example after a layout or styling change), use:

```bash
pnpm regen-html
```

This rewrites all `reports/*.html` from the existing `reports/*.md` files. Report Markdown and article data are never changed — only the generated presentation.

### 8. Index Page (if needed)

```bash
pnpm index-page
```

Regenerates `reports/index.html` independently. Normally `pnpm summarize` already does this, but use this when you've added or removed report files manually.

## Quick Reference

| Step | Command | Requires LLM? | Idempotent? |
|---|---|---|---|
| Doctor | `pnpm doctor` | No | Yes |
| Collect | `pnpm collect` (or `-- --days 7` to override) | No | Yes (merges) |
| Summarize | `pnpm summarize` | Yes | Yes (cached) |
| Review | `pnpm review` | No | Yes |
| Descriptions | `pnpm generate-descriptions` | Yes | Yes |
| Regenerate | `pnpm generate-report` | Yes | Yes |
| Index | `pnpm index-page` | No | Yes |

## Typical Session

```bash
pnpm doctor
pnpm collect -- --days 7
pnpm summarize
pnpm review
# … human review and edits …
# Saving in the review page generates the final SEO description and HTML
```

If the summarization step fails (timeout, model error), fix the issue and just re-run `pnpm summarize`. Cached summaries are preserved — only new articles trigger LLM calls.
