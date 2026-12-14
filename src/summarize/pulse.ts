/**
 * Pulse traces: small static SVG line charts in the style of the logo.
 *
 * A pulse is a flat baseline with one spike per non-zero value. Report pages
 * show the articles published per day in the report's window; the archive
 * shows articles analyzed per weekly report. Everything is generated at build
 * time, so the pages stay plain HTML and CSS.
 */

const DAY_MS = 86_400_000;

/** Layout options for {@link buildPulsePath} and {@link renderPulse}. */
export interface PulseOptions {
  /** SVG viewBox width. */
  width: number;
  /** SVG viewBox height. */
  height: number;
  /** Value that reaches the full spike height. Defaults to the largest value. */
  max?: number;
}

/**
 * Count the articles in a report's Source Articles section per day.
 *
 * Source lines end with a `— M/D/YYYY` date. Articles dated after the report
 * or older than the window are ignored.
 *
 * @param markdown - Full Markdown source of the report
 * @param reportDate - Report date, YYYY-MM-DD
 * @param days - Window length in days, ending on the report date (every published report's articles fall within 7)
 * @returns Article counts per day, oldest day first
 */
export function countArticlesByDay(
  markdown: string,
  reportDate: string,
  days = 7,
): number[] {
  const counts = new Array<number>(days).fill(0);
  const start = markdown.search(/^##\s+Source Articles\s*$/m);
  if (start < 0) return counts;
  const end = Date.UTC(
    Number(reportDate.slice(0, 4)),
    Number(reportDate.slice(5, 7)) - 1,
    Number(reportDate.slice(8, 10)),
  );

  for (const line of markdown.slice(start).split("\n").slice(1)) {
    if (/^##\s/.test(line)) break;
    const match = /^[-*]\s+\[.*—\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*$/.exec(line);
    if (!match) continue;
    const published = Date.UTC(Number(match[3]), Number(match[1]) - 1, Number(match[2]));
    const age = Math.round((end - published) / DAY_MS);
    if (age >= 0 && age < days) counts[days - 1 - age] += 1;
  }
  return counts;
}

/**
 * Build the SVG path for a pulse trace.
 *
 * @param values - One value per evenly spaced slot, oldest first
 * @param options - Viewbox size and the value that reaches full height
 * @returns SVG path data: a baseline with a spike for each non-zero value
 */
export function buildPulsePath(values: number[], options: PulseOptions): string {
  const { width, height } = options;
  const max = options.max ?? Math.max(...values, 1);
  const baseline = Math.round(height * 0.78);
  const room = baseline - 3;
  const step = width / Math.max(values.length, 1);
  const half = Math.min(step * 0.28, 14);

  let path = `M0 ${baseline}`;
  values.forEach((value, index) => {
    if (value <= 0) return;
    const x = (index + 0.5) * step;
    const rise = Math.max(6, Math.min(value / max, 1) * room);
    const dip = Math.min(rise * 0.3, height - baseline - 2);
    path +=
      ` H${(x - half).toFixed(1)}` +
      ` L${x.toFixed(1)} ${(baseline - rise).toFixed(1)}` +
      ` L${(x + half * 0.9).toFixed(1)} ${(baseline + dip).toFixed(1)}` +
      ` L${(x + half * 1.8).toFixed(1)} ${baseline}`;
  });
  return `${path} H${width}`;
}

/**
 * Render a decorative pulse trace as inline SVG.
 *
 * The stroke uses `currentColor`, so CSS controls its color. The SVG is
 * stretched to its container; `vector-effect` keeps the line width constant.
 *
 * @param values - One value per evenly spaced slot, oldest first
 * @param options - Viewbox size and the value that reaches full height
 * @returns SVG markup marked `aria-hidden`
 */
export function renderPulse(values: number[], options: PulseOptions): string {
  const { width, height } = options;
  return `<svg class="pulse" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" fill="none" aria-hidden="true" focusable="false"><path d="${buildPulsePath(values, options)}" stroke="currentColor" stroke-width="2" stroke-linejoin="miter" stroke-miterlimit="3" vector-effect="non-scaling-stroke"/></svg>`;
}
