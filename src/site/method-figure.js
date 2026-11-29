// The Method figure on problems.html: methodFigure(state) returns an SVG string (pure, no DOM).
//
// state = { tests: [], model: null, showTruth: false }
//   With no tests (the only state wired up on the page today) it draws the PRIOR: a flat mean, a constant ±2σ band
//   and three fixed-seed samples from a Matérn 5/2 prior, above a flat expected-improvement score. The numbers are
//   illustrative: the real engine has no model before the first test.
//   A later step can pass tests ([{ x: [water], y }]) and model = { mean, sd, score } at GRID_U, for example from
//   Optimizer.analyze(GRID_U) with the GP and EI of the lab (not re-implemented here); then the figure draws the
//   fitted mean and band, the tests and the real EI score.
//   showTruth: overlay the true color distance (the lab's color model) and its minimum. When false, nothing about
//   the true curve is in the SVG.
import { KERNELS } from '../surrogates/gp.js';
import { cholesky } from '../core/linalg.js';
import { mulberry32, randn } from '../core/rng.js';
import { dilutionRGB, labOf, deltaE76 } from '../problems/color-model.js';
import { DILUTION_LAB } from '../lab/dilution/config.js';

export const X_MAX = 30; // ml, the lab's water axis
export const N_GRID = 121;
/** The unit grid (the lab's log1p scale of 0 to 30 ml) the figure is drawn on. */
export const GRID_U = Array.from({ length: N_GRID }, (_, i) => [i / (N_GRID - 1)]);
export const PRIOR = { mean: 40, sd: 15, lengthscale: 0.22, seeds: [11, 23, 37] }; // band 10 to 70
/** The ΔE axis: 0 to 80, because the real ΔE reaches about 85 at 0.1 ml. */
export const DE_MAX = 80;
export const DE_TICKS = [0, 20, 40, 60, 80];
const JITTER = 1e-4;

const toU = (ml) => Math.log(1 + ml) / Math.log(1 + X_MAX);
const fromU = (u) => Math.exp(u * Math.log(1 + X_MAX)) - 1;

/** The true color distance at `ml` of water: the lab camera's ΔE against the target vial. */
export const trueDeltaE = (ml) => deltaE76(labOf(dilutionRGB(ml)), labOf(dilutionRGB(DILUTION_LAB.targetVial.water)));

/** Three samples from the Matérn 5/2 prior on GRID_U, from fixed seeds (identical on every load). */
export function priorSamples({ mean, sd, lengthscale, seeds } = PRIOR) {
  const k = KERNELS.matern52;
  const K = GRID_U.map(([a]) => GRID_U.map(([b], j) => k((a - b) ** 2, lengthscale) + (a === b ? JITTER : 0)));
  const L = cholesky(K);
  return seeds.map((seed) => {
    const rng = mulberry32(seed);
    const z = GRID_U.map(() => randn(rng));
    return L.map((row) => mean + sd * row.reduce((s, v, j) => s + v * z[j], 0));
  });
}

// ---------- Drawing (viewBox 780 x 380) ----------
const W = 780;
const L0 = 62;
const R0 = 764;
const TOP = { title: 16, y0: 30, y1: 178, max: DE_MAX };
const BOT = { title: 226, y0: 238, y1: 330 };
const px = (ml) => L0 + toU(ml) * (R0 - L0);
const pyTop = (y) => TOP.y1 - (Math.max(0, Math.min(TOP.max, y)) / TOP.max) * (TOP.y1 - TOP.y0);
/** Like pyTop without the clamp: the true curve leaves the panel at the top and is clipped there. */
const pyRaw = (y) => TOP.y1 - (y / TOP.max) * (TOP.y1 - TOP.y0);
const pts = (xs, ys, py) => xs.map((x, i) => `${px(x).toFixed(1)},${py(ys[i]).toFixed(1)}`).join(' ');
const XT = [0, 2, 5, 10, 20, 30];

function xAxis(y, title) {
  return `<line class="mf-axis" x1="${L0}" x2="${R0}" y1="${y}" y2="${y}"/>` +
    XT.map((t) => `<line class="mf-axis" x1="${px(t)}" x2="${px(t)}" y1="${y}" y2="${y + 4}"/><text class="mf-tick" x="${px(t)}" y="${y + 16}" text-anchor="middle">${t}</text>`).join('') +
    (title ? `<text class="mf-tick" x="${R0}" y="${y + 32}" text-anchor="end">${title}</text>` : '');
}

/** The figure's one-sentence description (its aria-label). */
export function describe({ tests = [], showTruth = false } = {}) {
  const base = tests.length
    ? `The model after ${tests.length} test${tests.length === 1 ? '' : 's'}: its mean, band and the tests, above the expected improvement score over 0 to 30 ml of water`
    : 'The model before any test: a flat mean, a constant band and three curves it considers possible over 0 to 30 ml of water, above a flat expected improvement score';
  return `${base}${showTruth ? `, with the true color distance, lowest at ${DILUTION_LAB.targetVial.water} ml` : ''}.`;
}

/** The figure as an SVG string. */
export function methodFigure({ tests = [], model = null, showTruth = false } = {}) {
  const xs = GRID_U.map(([u]) => fromU(u));
  const prior = !tests.length;
  if (!prior && !model) throw new Error('methodFigure: pass the fitted model ({ mean, sd, score } at GRID_U) with the tests');
  const mean = prior ? xs.map(() => PRIOR.mean) : model.mean;
  const sd = prior ? xs.map(() => PRIOR.sd) : model.sd;
  const hi = mean.map((m, i) => m + 2 * sd[i]);
  const lo = mean.map((m, i) => m - 2 * sd[i]);
  const band = `${pts(xs, hi, pyTop)} ${pts([...xs].reverse(), [...lo].reverse(), pyTop)}`;
  const samples = prior ? priorSamples().map((s, i) => `<polyline class="mf-sample mf-s${i + 1}" points="${pts(xs, s, pyTop)}"/>`).join('') : '';
  const yTicks = DE_TICKS.map((t) => `<line class="mf-grid" x1="${L0}" x2="${R0}" y1="${pyTop(t)}" y2="${pyTop(t)}"/><text class="mf-tick" x="${L0 - 8}" y="${pyTop(t) + 4}" text-anchor="end">${t}</text>`).join('');
  const meanLabel = prior ? `<text class="mf-mean-label" x="${R0 - 6}" y="${pyTop(PRIOR.mean) - 7}" text-anchor="end" paint-order="stroke" stroke="#ffffff" stroke-width="4" stroke-linejoin="round">mean: no idea yet</text>` : '';
  const dots = tests.map((t) => `<circle class="mf-test" cx="${px(t.x[0]).toFixed(1)}" cy="${pyTop(t.y).toFixed(1)}" r="5"/>`).join('');
  let truth = '';
  if (showTruth) {
    const tw = DILUTION_LAB.targetVial.water;
    truth = `<clipPath id="mfPlot"><rect x="${L0}" y="${TOP.y0}" width="${R0 - L0}" height="${TOP.y1 - TOP.y0}"/></clipPath>` +
      `<g class="mf-truth"><polyline class="mf-truth-line" clip-path="url(#mfPlot)" points="${pts(xs, xs.map(trueDeltaE), pyRaw)}"/>` +
      `<circle class="mf-truth-min" cx="${px(tw).toFixed(1)}" cy="${pyTop(trueDeltaE(tw)).toFixed(1)}" r="5"/>` +
      `<text class="mf-tick" x="${(px(tw) + 8).toFixed(1)}" y="${pyTop(0) - 8}">true minimum, ${tw} ml</text></g>`;
  }
  // Bottom panel: EI. Flat with no tests; otherwise the engine's score, scaled to the panel.
  let acq;
  if (prior) {
    const y = (BOT.y0 + BOT.y1) / 2;
    acq = `<polygon class="mf-acq-fill" points="${L0},${BOT.y1} ${L0},${y} ${R0},${y} ${R0},${BOT.y1}"/><line class="mf-acq" x1="${L0}" x2="${R0}" y1="${y}" y2="${y}"/>` +
      `<text class="mf-caption" x="${(L0 + R0) / 2}" y="${y + 24}" text-anchor="middle">Flat: no water amount looks better than another, so the first tests can go anywhere.</text>`;
  } else {
    const s = model.score;
    const top = Math.max(...s);
    const pyB = (v) => BOT.y1 - (top > 0 ? v / top : 0) * (BOT.y1 - BOT.y0 - 6);
    const line = pts(xs, s, pyB);
    let k = 0;
    for (let i = 1; i < s.length; i++) if (s[i] > s[k]) k = i;
    acq = `<polygon class="mf-acq-fill" points="${L0},${BOT.y1} ${line} ${R0},${BOT.y1}"/><polyline class="mf-acq" points="${line}"/>` +
      `<line class="mf-next" x1="${px(xs[k]).toFixed(1)}" x2="${px(xs[k]).toFixed(1)}" y1="${TOP.y0}" y2="${BOT.y1}"/><text class="mf-tick" x="${(px(xs[k]) + 6).toFixed(1)}" y="${BOT.y0 + 10}">next test, ${xs[k].toFixed(1)} ml</text>`;
  }
  const midTop = (TOP.y0 + TOP.y1) / 2;
  const midBot = (BOT.y0 + BOT.y1) / 2;
  return `<svg class="method-svg" viewBox="0 0 ${W} 380" role="img" aria-label="${describe({ tests, showTruth })}">` +
    `<text class="mf-title" x="${L0}" y="${TOP.title}">${prior ? 'Model before any test: the prior (mean, ± 2σ band, and three curves it considers possible)' : `Model after ${tests.length} tests: mean and ± 2σ band`}</text>` +
    yTicks +
    `<polygon class="mf-band" points="${band}"/>${samples}` +
    `<polyline class="mf-mean" points="${pts(xs, mean, pyTop)}"/>${meanLabel}${truth}${dots}` +
    xAxis(TOP.y1, 'water (ml)') +
    `<text class="mf-axis-title" x="16" y="${midTop}" text-anchor="middle" transform="rotate(-90 16 ${midTop})">ΔE (lower is better)</text>` +
    `<text class="mf-title" x="${L0}" y="${BOT.title}">Acquisition function: expected improvement, where to test next</text>` +
    acq + xAxis(BOT.y1, 'water (ml), log scale as in the lab') +
    `<text class="mf-axis-title" x="16" y="${midBot}" text-anchor="middle" transform="rotate(-90 16 ${midBot})">score (higher is better)</text>` +
    '</svg>';
}
