// The figures of initialize.html, as SVG strings (pure, no DOM).
//   modelPanelSvg: one model panel (the prior, or the model fitted to some tests), optionally with the click strip.
//   strategyPlotSvg: a strategy card's plot: its model in blue, optional slice lines, and optionally the student's
//     model overlaid in orange (one <g class="if-student"> group, so the rest of the plot is the same with or without).
// The model is the engine's GP (createGP, Matérn 5/2, the lab's kernel) with a fixed length scale of 0.25 on the unit
// water axis, fitted to the true ΔE (the lab camera's). The water axis comes from src/site/water-axis.js.
import { createGP } from '../surrogates/gp.js';
import { waterToU, WATER_TICKS, WATER_AXIS_TITLE } from './water-axis.js';
import { GRID_U, PRIOR, DE_MAX, DE_TICKS, priorSamples, trueDeltaE } from './method-figure.js';

export const LENGTHSCALE = 0.25;
/** The engine fits no model with fewer than two tests (Optimizer.model); the page shows the prior until then. */
export const MIN_TESTS_FOR_MODEL = 2;
const GP = createGP({ id: 'init-matern', label: 'Gaussian process (Matérn 5/2)', kernel: 'matern52' });

/** The model fitted to tests at `waters` (ml): { mean, sd } at GRID_U, or null with fewer than two tests. */
export function fitModel(waters) {
  if (waters.length < MIN_TESTS_FOR_MODEL) return null;
  const m = GP.fit(waters.map((w) => [waterToU(w)]), waters.map(trueDeltaE), { lengthscale: LENGTHSCALE });
  const { mean, std } = m.predict(GRID_U);
  return { mean, sd: std };
}

// ---------- Geometry (viewBox 520 wide) ----------
const W = 520;
const L = 62;
const R = 506;
const TOP = 14;
const BOTTOM = 196;
/** The plot geometry (viewBox units), shared with the Model page (src/site/model-figure.js). */
export const GEOM = Object.freeze({ W, L, R, TOP, BOTTOM });
export const px = (ml) => L + waterToU(ml) * (R - L);
const pu = (u) => L + u * (R - L);
const py = (de) => BOTTOM - (Math.max(0, Math.min(DE_MAX, de)) / DE_MAX) * (BOTTOM - TOP);
const f1 = (v) => v.toFixed(1);
const ml1 = (v) => String(Number(v.toFixed(1)));
const line = (ys) => GRID_U.map(([u], i) => `${f1(pu(u))},${f1(py(ys[i]))}`).join(' ');
const band = (mean, sd) => {
  const up = GRID_U.map(([u], i) => `${f1(pu(u))},${f1(py(mean[i] + 2 * sd[i]))}`);
  const down = GRID_U.map(([u], i) => `${f1(pu(u))},${f1(py(mean[i] - 2 * sd[i]))}`).reverse();
  return [...up, ...down].join(' ');
};

function axes(height) {
  const yt = DE_TICKS.map((t) => `<line class="if-grid" x1="${L}" x2="${R}" y1="${f1(py(t))}" y2="${f1(py(t))}"/><text class="if-tick" x="${L - 8}" y="${f1(py(t) + 4)}" text-anchor="end">${t}</text>`).join('');
  const xt = WATER_TICKS.map((t) => `<line class="if-axis" x1="${f1(px(t))}" x2="${f1(px(t))}" y1="${BOTTOM}" y2="${BOTTOM + 4}"/><text class="if-tick" x="${f1(px(t))}" y="${BOTTOM + 18}" text-anchor="middle">${t}</text>`).join('');
  const mid = (TOP + BOTTOM) / 2;
  return yt + `<line class="if-axis" x1="${L}" x2="${R}" y1="${BOTTOM}" y2="${BOTTOM}"/>` + xt +
    `<text class="if-axis-title" x="${(L + R) / 2}" y="${BOTTOM + 38}" text-anchor="middle">${WATER_AXIS_TITLE}</text>` +
    `<text class="if-axis-title" x="16" y="${mid}" text-anchor="middle" transform="rotate(-90 16 ${mid})">ΔE (lower is better)</text>`;
}

const dots = (waters, cls = 'if-test') => waters.map((w) => `<circle class="${cls}" cx="${f1(px(w))}" cy="${f1(py(trueDeltaE(w)))}" r="5"/>`).join('');

/** The prior: flat mean, constant band, three fixed-seed samples (as on the Problems page), labelled. */
function priorParts() {
  const mean = GRID_U.map(() => PRIOR.mean);
  const sd = GRID_U.map(() => PRIOR.sd);
  return `<polygon class="if-band" points="${band(mean, sd)}"/>` +
    priorSamples().map((s, i) => `<polyline class="if-sample if-s${i + 1}" points="${line(s)}"/>`).join('') +
    `<polyline class="if-mean" points="${line(mean)}"/>` +
    `<text class="if-mean-label" x="${R - 6}" y="${f1(py(PRIOR.mean) - 8)}" text-anchor="end" paint-order="stroke" stroke="#ffffff" stroke-width="4" stroke-linejoin="round">mean: no idea yet</text>`;
}

/** The strip under the axis: the picks as numbered circles; interactive (dashed, labelled) on the first card. */
function stripParts(picks, interactive) {
  const y0 = BOTTOM + 50;
  const h = 40;
  const cy = y0 + h / 2;
  const bg = interactive
    ? `<rect class="if-strip" data-strip="1" x="${L}" y="${y0}" width="${R - L}" height="${h}" rx="4"/>` +
      (picks.length ? '' : `<text class="if-strip-label" x="${(L + R) / 2}" y="${cy + 5}" text-anchor="middle">Click here to place a test</text>`)
    : `<line class="if-axis" x1="${L}" x2="${R}" y1="${cy}" y2="${cy}"/>`;
  const marks = picks.map((w, i) => `<g class="if-pick" data-i="${i}"${interactive ? ` role="button" tabindex="0" aria-label="Test ${i + 1} at ${ml1(w)} ml. Press Delete to remove it."` : ''}>` +
    `<circle cx="${f1(px(w))}" cy="${cy}" r="14"/><text x="${f1(px(w))}" y="${cy + 5}" text-anchor="middle">${i + 1}</text></g>`).join('');
  return bg + marks;
}

/**
 * One model panel. picks: the student's tests (ml). fitted: draw the model fitted to the picks (with fewer than two,
 * the prior and the dots); otherwise always the prior. strip: 'click' (card 1), 'picks' (card 2) or null.
 */
export function modelPanelSvg({ picks = [], fitted = false, strip = null, label } = {}) {
  const model = fitted ? fitModel(picks) : null;
  const height = strip ? BOTTOM + 96 : BOTTOM + 46;
  const body = model
    ? `<polygon class="if-band" points="${band(model.mean, model.sd)}"/><polyline class="if-mean" points="${line(model.mean)}"/>`
    : priorParts();
  const aria = label || (model ? `The model fitted to your ${picks.length} tests: mean, band and the tests, over 0.1 to 29 ml of water.` : 'The model before any test: a flat mean, a constant band and three curves it considers possible.');
  return `<svg class="init-svg" viewBox="0 0 ${W} ${height}" role="img" aria-label="${aria}">` +
    axes(height) + body + (fitted ? dots(picks) : '') + (strip ? stripParts(picks, strip === 'click') : '') + '</svg>';
}

/** The plot of one strategy card: its model (blue) and tests (navy), optional slice lines, optional student overlay. */
export function strategyPlotSvg({ waters, slices = 0, student = [], name = 'This strategy' }) {
  const model = fitModel(waters);
  const height = BOTTOM + 46;
  const sl = Array.from({ length: Math.max(0, slices - 1) }, (_, i) => `<line class="if-slice" x1="${f1(pu((i + 1) / slices))}" x2="${f1(pu((i + 1) / slices))}" y1="${TOP}" y2="${BOTTOM}"/>`).join('');
  let overlay = '';
  if (student.length) {
    const sm = fitModel(student);
    overlay = '<g class="if-student">' +
      (sm ? `<polygon class="if-st-band" points="${band(sm.mean, sm.sd)}"/><polyline class="if-st-mean" points="${line(sm.mean)}"/>` : '') +
      student.map((w) => `<rect class="if-st-test" x="${f1(px(w) - 5)}" y="${f1(py(trueDeltaE(w)) - 5)}" width="10" height="10"/>`).join('') + '</g>';
  }
  const aria = `${name}: its model from ${waters.length} tests at ${waters.map(ml1).join(', ')} ml${student.length ? ', with your model overlaid' : ''}.`;
  return `<svg class="init-svg" viewBox="0 0 ${W} ${height}" role="img" aria-label="${aria}">` + axes(height) + sl +
    (model ? `<polygon class="if-band strat" points="${band(model.mean, model.sd)}"/><polyline class="if-mean strat" points="${line(model.mean)}"/>` : '') +
    overlay + dots(waters) + '</svg>';
}
