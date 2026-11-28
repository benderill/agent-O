// The Compare tab's progress chart as SVG markup: best color distance so far over tests 1 to n, one line per run
// with its own dash, marker shape and end label (never color alone), the shared starting tests shaded, a dotted
// random-search reference, and a reference line at the threshold. Log y axis, so the differences below 2 show.
// Drawn at the container's real width (no scaling), so text keeps its size on a phone. Pure (no DOM).
import { bestSoFar, THRESHOLD, reusedCount, batchOf, roundsOf } from './compare.js';
import { roundStarts } from './rounds.js';

export const HEIGHT = 280;
export const Y_RANGE = [0.03, 60];
export const Y_TICKS = [0.1, 1, 10];
export const STYLES = {
  A: { dash: '', marker: 'circle' },
  B: { dash: '7 4', marker: 'square' },
  C: { dash: '2 3', marker: 'triangle' },
};
const f1 = (v) => v.toFixed(1);

/** The plot area for a chart `width` px wide; the right side holds the end labels. */
export const box = (width) => ({ l: 40, r: width - (width < 480 ? 70 : 190), t: 30, b: 236 });
/** Test number (1..n) to x. */
export const xOf = (test, n, b = box(600)) => b.l + ((test - 0.5) / n) * (b.r - b.l);
/** Color distance to y on the log axis, clamped to the range. */
export function yOf(v, b = box(600)) {
  const [lo, hi] = Y_RANGE;
  const c = Math.max(lo, Math.min(hi, v));
  return b.b - ((Math.log10(c) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo))) * (b.b - b.t);
}

function marker(shape, x, y, cls) {
  if (shape === 'square') return `<rect class="${cls}" x="${f1(x - 3.5)}" y="${f1(y - 3.5)}" width="7" height="7"/>`;
  if (shape === 'triangle') return `<polygon class="${cls}" points="${f1(x)},${f1(y - 4.5)} ${f1(x + 4.5)},${f1(y + 3.5)} ${f1(x - 4.5)},${f1(y + 3.5)}"/>`;
  return `<circle class="${cls}" cx="${f1(x)}" cy="${f1(y)}" r="3.8"/>`;
}

/** Spreads end labels so they are at least `gap` apart vertically, keeping their order. */
export function spread(ys, gap = 14) {
  const order = ys.map((y, i) => [y, i]).sort((a, b) => a[0] - b[0]);
  const out = new Array(ys.length);
  let last = -Infinity;
  for (const [y, i] of order) {
    out[i] = Math.max(y, last + gap);
    last = out[i];
  }
  return out;
}

/**
 * runs: [{ slot, ys, reused? }]. n: tests per run. shared: number of starting tests all runs share (0 for none).
 * reference: the random-search median curve (best so far), or null. width: px.
 * When a run reused earlier tests (reused.ys), the x axis gets a column "R" before test 1 with a hollow marker at
 * the best reused value; the test numbers still count only new tests.
 */
export function progressSvg({ runs, n, shared = 0, reference = null, width = 600 }) {
  const b = box(width);
  const withR = runs.some((r) => reusedCount(r) > 0);
  const x = withR ? (t) => xOf(t + 1, n + 1, b) : (t) => xOf(t, n, b);
  const y = (v) => yOf(v, b);
  let s = '';
  if (shared > 0) {
    s += `<rect class="c-shared" x="${f1(b.l)}" y="${b.t}" width="${f1(x(shared + 0.5) - b.l)}" height="${b.b - b.t}"/>`;
    s += `<text class="c-label" x="${f1(b.l + 5)}" y="${b.b - 6}">Shared starting tests</text>`;
  }
  for (const v of Y_TICKS) s += `<line class="c-grid" x1="${b.l}" x2="${b.r}" y1="${f1(y(v))}" y2="${f1(y(v))}"/><text class="c-label" x="${b.l - 6}" y="${f1(y(v) + 4)}" text-anchor="end">${v}</text>`;
  const yt = y(THRESHOLD);
  s += `<line class="c-threshold" x1="${b.l}" x2="${b.r}" y1="${f1(yt)}" y2="${f1(yt)}"/><text class="c-label" x="${b.l - 6}" y="${f1(yt + 4)}" text-anchor="end">${THRESHOLD}</text>`;
  // At the left, where every run is still far above the line (the starting tests), so the label is never crossed.
  s += `<text class="c-label c-strong" x="${f1(b.l + 5)}" y="${f1(yt + 15)}">Below ${THRESHOLD}${width < 480 ? "" : ": hard to tell apart"}</text>`;
  s += `<line class="c-axis" x1="${b.l}" x2="${b.r}" y1="${b.b}" y2="${b.b}"/><line class="c-axis" x1="${b.l}" x2="${b.l}" y1="${b.t}" y2="${b.b}"/>`;
  for (let t = withR ? 0 : 1; t <= n; t++) s += `<text class="c-label${t === 0 ? ' c-strong' : ''}" x="${f1(x(t))}" y="${b.b + 16}" text-anchor="middle">${t === 0 ? 'R' : t}</text>`;
  s += `<text class="c-label" x="${f1((b.l + b.r) / 2)}" y="${b.b + 34}" text-anchor="middle">${withR ? 'Test number (R: best reused test, hollow)' : 'Test number'}</text>`;
  s += `<text class="c-label" x="0" y="12">Best color distance so far (lower is better, log scale)</text>`;

  // N5: light vertical lines where a run's rounds begin (between the last test of a round and the next), with a short
  // label in the run's own style at the top.
  const roundRuns = runs.filter((r) => batchOf(r) > 1);
  roundRuns.forEach((r, k) => {
    for (const t of roundStarts(roundsOf(r)).slice(1)) {
      const xr = x(t - 0.5);
      s += `<line class="c-round c-${r.slot}" x1="${f1(xr)}" x2="${f1(xr)}" y1="${b.t + 4 + k * 9}" y2="${b.b}"><title>Run ${r.slot}: round starts at test ${t}</title></line>`;
    }
  });
  if (roundRuns.length) s += `<text class="c-label" x="${f1(b.r)}" y="${b.t - 6}" text-anchor="end">Thin lines: where each run's rounds begin</text>`;
  const ends = [];
  if (reference) {
    s += `<polyline class="c-ref" points="${reference.map((v, i) => `${f1(x(i + 1))},${f1(y(v))}`).join(' ')}"/>`;
    ends.push({ y: y(reference[reference.length - 1]), text: width < 480 ? 'Random' : 'Random search, for reference', cls: 'c-label' });
  }
  for (const r of runs) {
    const st = STYLES[r.slot] || STYLES.A;
    const best = bestSoFar(r.ys);
    s += `<polyline class="c-line c-${r.slot}" ${st.dash ? `stroke-dasharray="${st.dash}" ` : ''}points="${best.map((v, i) => `${f1(x(i + 1))},${f1(y(v))}`).join(' ')}"/>`;
    s += best.map((v, i) => marker(st.marker, x(i + 1), y(v), `c-mark c-${r.slot}`)).join('');
    if (reusedCount(r)) s += marker(st.marker, x(0), y(Math.min(...r.reused.ys)), `c-mark c-reused c-${r.slot}`).replace('/>', `><title>Run ${r.slot}: best of ${reusedCount(r)} reused tests, ${Math.min(...r.reused.ys).toFixed(2)}</title></${st.marker === 'square' ? 'rect' : st.marker === 'triangle' ? 'polygon' : 'circle'}>`);
    ends.push({ y: y(best[best.length - 1]), text: `Run ${r.slot}`, cls: `c-label c-strong c-end-${r.slot}` });
  }
  const placed = spread(ends.map((e) => e.y));
  ends.forEach((e, i) => (s += `<text class="${e.cls}" x="${f1(b.r + 8)}" y="${f1(placed[i] + 4)}">${e.text}</text>`));
  return s;
}
