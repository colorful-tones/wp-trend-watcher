<!-- KICKER: Six months of weekly reports · June 12 – December 14, 2026 -->
<!-- SEO_TITLE: WP Trend Watcher: 2026 in Review (Six Months of Reports) -->
<!-- SEO_DESCRIPTION: Six months and 27 weekly WordPress trend reports, from June 12 to December 14, 2026: the numbers, what I learned, and questions for the community. -->
# WP Trend Watcher: 2026 in Review

## Scope: this is six months, not a full year

> **This is not a full year.** WP Trend Watcher published its first report on June 12, 2026, so this review covers **27 weekly reports over about six months** (June 12 – December 14, 2026). I'm calling it a year in review because it's the end of the year and a good moment to look back, and because I want your input before planning what comes next. Every count below means "since June", not "this year".

## The numbers

Window: June 12 – December 14, 2026 (185 days). Counts come from the reports' own Build Notes and Source Articles sections in this repository (`pnpm stats`).

| Measure | Value |
| --- | --- |
| Weekly reports published | 27 |
| Gap between reports | 5–9 days (about 7 on average) |
| Articles analyzed | 336 (4–26 per report, 12.4 on average) |
| Tokens used | 368,264 prompt + 57,485 completion |
| Estimated model cost | $0.00 (every report used a local model) |
| Human review time | about 437 minutes in total (about 16 per report), self-reported |
| Reports with a "What I'm Watching" note | 27 of 27 |

### Reports per month

| Month | Reports |
| --- | --- |
| June (from the 12th) | 3 |
| July | 4 |
| August | 5 |
| September | 4 |
| October | 4 |
| November | 4 |
| December (through the 14th) | 3 |

### Where the articles came from

| Source | Articles | Share |
| --- | --- | --- |
| Make Core | 203 | 60% |
| WordPress.org News | 40 | 12% |
| ACF Blog | 31 | 9% |
| Gutenberg Times | 23 | 7% |
| WordPress.org AI | 19 | 6% |
| WordPress Developer Blog | 12 | 4% |
| ACF Chat Fridays | 5 | 1% |
| ACF Releases | 3 | 1% |

Three caveats. "Articles analyzed" counts what the collector picked up for that week, not everything published about WordPress. Review time is my own rounded estimate from each report's Build Notes. And Make Core is 60% of the mix, which is a strength (first-party signal) and also a blind spot (few community or agency voices).

## Themes across the reports

*Draft note: these six themes come from reading the Emerging Trends section of all 27 reports. Each links to the reports that support it. Report counts are keyword matches, a rough measure of how often a topic came up and not of how important it was.*

### 1. Two release cycles, tracked from planning to launch

Most weeks, the biggest story was where WordPress was in its release cycle. The reports followed WordPress 7.1 from roadmap (June) through betas and release candidates to its August 19 launch, then WordPress 7.2 from its September kickoff to the December 8 release. The latest report covers a proposed 2027 schedule of three major releases. Reports: [2026-06-21](../../2026-06-21.html), [2026-07-05](../../2026-07-05.html), [2026-08-10](../../2026-08-10.html), [2026-08-24](../../2026-08-24.html), [2026-09-13](../../2026-09-13.html), [2026-10-13](../../2026-10-13.html), [2026-11-24](../../2026-11-24.html), [2026-12-14](../../2026-12-14.html).

### 2. AI plumbing arriving in core

"AI" here mostly means infrastructure, not features. The Abilities API shows up by name in 9 reports, from the read-only abilities planned for 7.1 to the core abilities for content, users, and settings in 7.2. The MCP Adapter, the move toward "agentic" workflows, and the question of how maintainers handle AI-generated pull requests round it out. One report also pointed out that AI tooling for security scanning and a public policy letter on open-weight models are different things and shouldn't be read as one trend. Reports: [2026-07-05](../../2026-07-05.html), [2026-08-03](../../2026-08-03.html), [2026-08-30](../../2026-08-30.html), [2026-10-13](../../2026-10-13.html), [2026-10-26](../../2026-10-26.html), [2026-11-02](../../2026-11-02.html), [2026-12-01](../../2026-12-01.html), [2026-12-14](../../2026-12-14.html).

### 3. The editor keeps getting more capable styling and structure

7.1 added responsive styling and pseudo-state styles for blocks, with the post editor always iframed. 7.2 moved the editor inspector to DataForm and added Entity Fields and Entity Actions APIs. Gutenberg releases kept adding consistent design controls across blocks. For theme and block developers this theme carried the most "test your blocks again" items. Reports: [2026-06-21](../../2026-06-21.html), [2026-07-19](../../2026-07-19.html), [2026-08-03](../../2026-08-03.html), [2026-08-10](../../2026-08-10.html), [2026-08-24](../../2026-08-24.html), [2026-09-20](../../2026-09-20.html), [2026-10-04](../../2026-10-04.html), [2026-12-01](../../2026-12-01.html).

### 4. Security work moved from reaction to process

The reports tracked WordPress security releases (7.0.2 in July, 7.0.3 in August) and ACF 6.8.5 security fixes. Later reports shifted to process: the Core Security Initiative's automation of a security release, the Secrets API for credentials (named in 5 reports), and an automated plugin compatibility test run against the top 100 plugins. Reports: [2026-07-05](../../2026-07-05.html), [2026-07-19](../../2026-07-19.html), [2026-08-10](../../2026-08-10.html), [2026-08-30](../../2026-08-30.html), [2026-11-02](../../2026-11-02.html), [2026-11-16](../../2026-11-16.html), [2026-12-06](../../2026-12-06.html).

### 5. Real-time collaboration is still being designed

Collaboration came up from July through December, and the approach changed. Reports from September describe a move from a client-side CRDT model to a server-aware one, and October's report covers testing three sync engines. The most recent report adds a proposal for release channels (Stable, Preview, Dev, Canary) partly to test features like this on real sites. Reports: [2026-07-19](../../2026-07-19.html), [2026-09-20](../../2026-09-20.html), [2026-09-27](../../2026-09-27.html), [2026-10-20](../../2026-10-20.html), [2026-12-14](../../2026-12-14.html).

### 6. Compatibility changes that land on your plugins and themes

Smaller items with real upgrade work: the React 19 upgrade (delayed beyond 7.1, then on the 7.2 roadmap), the jQuery 4 roadmap and jQuery Migrate in 7.2, PHP 8.6 compatibility, Dashicons moving to SVG, script concatenation defaulting to off, and the `NO_BACKSLASH_ESCAPES` SQL mode change. Reports: [2026-06-21](../../2026-06-21.html), [2026-07-26](../../2026-07-26.html), [2026-09-20](../../2026-09-20.html), [2026-10-13](../../2026-10-13.html), [2026-11-10](../../2026-11-10.html), [2026-11-24](../../2026-11-24.html).

### Behind the scenes: contributor infrastructure

A quieter thread, mostly from Make Core: Gutenberg and core sync issues, GitHub Actions hardening, the move from Jest to Vitest, and PHPUnit time falling from 32 to 21 minutes. Reports: [2026-06-21](../../2026-06-21.html), [2026-07-19](../../2026-07-19.html), [2026-09-27](../../2026-09-27.html), [2026-10-20](../../2026-10-20.html), [2026-12-06](../../2026-12-06.html).

## What the reports got wrong or missed

Every report is reviewed by a person, and mistakes still got through. I haven't audited all 27 reports claim by claim. This is what I found by re-checking suspicious claims against their source articles, plus the corrections already made in this repository.

### Mistakes I found

- **A beta and a final release mixed up ([November 10](../../2026-11-10.html)).** The report said Beta 4 was "scheduled for December 8, 2026". The [Beta 4 announcement](https://wordpress.org/news/2026/11/wordpress-7-2-beta-4/) was published on November 3, and December 8 is the date of the final 7.2 release. Corrected in [#93](https://github.com/colorful-tones/wp-trend-watcher/pull/93). The same report also cited a "November 10th Beta A release", which came from a glossary link in the Dev Chat Agenda and not from the source, and that is fixed too.
- **A 7.3 change filed under 7.2 ([December 1](../../2026-12-01.html)).** The Developer Implications section listed the new revision-diff limits under "WordPress 7.2 Readiness". The [source dev note](https://make.wordpress.org/core/2026/11/25/revision-diffs-now-stop-before-they-time-out/) says the change will ship in WordPress 7.3. The article summary in the same report had it right, so the error came from how items were grouped. Corrected in [#94](https://github.com/colorful-tones/wp-trend-watcher/pull/94): the item now sits in its own "Coming in WordPress 7.3" group.
- **Wrong version number in my own note ([December 1](../../2026-12-01.html)).** My "What I'm Watching" note said WordPress 7.4 instead of 7.2. This was a human typo, and it was corrected in [#89](https://github.com/colorful-tones/wp-trend-watcher/pull/89).

### Things that changed after I wrote them

Not every correction is an error. The [June 27 report](../../2026-06-27.html) said the Classic block would be hidden from the inserter in WordPress 7.1. The [July 11 report](../../2026-07-11.html) covered the reversal, after user feedback, when it stayed. Release dates also moved: the 7.2 release was floated as December 9 in the [August 18 report](../../2026-08-18.html) and later confirmed as December 8.

### What the reports missed by design

- **Narrow sources.** Eight sources, with Make Core supplying 60% of articles. The only third-party plugin vendor is ACF. No articles from hosts, agencies, WooCommerce, or the wider plugin ecosystem.
- **Announcements, not outcomes.** The reports describe what was announced or proposed. They rarely follow up on whether a proposal shipped, which is how the Classic block reversal can get a second report instead of a correction.
- **Version confusion.** All three mistakes above involve a release label or version number, which suggests a check to add to review: does each version and release stage match its source?

## What I use this for

*Draft note: written from the "What I'm Watching" notes in all 27 reports. Edit freely; these are my words from those notes, regrouped.*

The report is a weekly filter, and the part I write myself, "What I'm Watching", is where I decide what matters. Reading those 27 notes back, they fall into a few habits.

**Telling people to update.** In seven notes I flagged a security release or a must-update version, from [WordPress 7.0.2 in July](../../2026-07-19.html) to [7.1.5 in November](../../2026-11-24.html), plus an ACF security release in [September](../../2026-09-13.html). A weekly rhythm is good at catching these, and it's probably the most practical thing the reports do.

**Asking for testing.** Ten notes ask readers to test something: responsive styling during the 7.1 betas, the iframed editor, the Dashicons-to-SVG change, the Secrets API, and the 7.2 betas and release candidates. Early testing is where a developer can influence a release, and it's easy to miss in the noise.

**Following a few threads that matter to me.** I kept coming back to design tokens and the admin design system, SVG and icon APIs, the Abilities API and MCP Adapter, the Secrets API, and Block Runner for converting HTML to blocks. I'm not neutral here. The notes are where I say so.

**Pushing back.** Not everything gets applause. I questioned the `/random/` endpoint, asked how a "flagship" theme would work and what it would add to core's size, and noted that growing security reports are "challenging and beneficial all at the same time".

What I haven't measured is whether anyone else uses the reports this way. That is the main reason for the questions below.

## Questions for you

I'd like to hear from developers, agencies, and open source contributors. The most useful answers are specific.

1. Which sources are missing, and which should I drop?
2. Would a short "what to check, prepare, or watch" summary at the top of each report help you?
3. Is weekly the right pace, or would a monthly digest serve you better?
4. Would you run this yourself, and what would get in the way?
5. What would make you share it with a team or client?

Share your answers through the [year in review feedback form](https://github.com/colorful-tones/wp-trend-watcher/issues/new?template=year-in-review-feedback.yml), or [suggest a source](https://github.com/colorful-tones/wp-trend-watcher/issues/new?template=source-suggestion.yml).

## What's next

*Draft note: these are proposals for you to confirm, cut, or reword. Nothing here is promised yet.*

I'd rather let your answers decide the order, but this is what I'm already looking at:

- **A short action summary at the top of each report.** A small "act now, prepare, watch, no action" list so a busy reader can see what to do before reading the detail. It's an open pull request ([#68](https://github.com/colorful-tones/wp-trend-watcher/pull/68)) that I'm testing on real reports. The labels are editorial guidance, not an automated score, and the project still won't call anything "critical" on the model's say-so. Question 2 above asks whether it's worth keeping.
- **A version and release-stage check in review.** All three mistakes I found were a wrong version number or release stage. A check that each version and stage in a report matches its linked source is a small, deterministic addition to `pnpm review`.
- **Source changes.** Make Core is 60% of the articles. I'll act on suggestions for missing sources, and I'll consider dropping ones that don't earn their place.
- **Keeping it boring and easy to run.** The pipeline stays local-first, file-based, and human-reviewed. There are no plans for a dashboard, autonomous publishing, or social automation. I'd like to hear what stops you from running it yourself.

