// The figures of model.html, as HTML strings (pure, no DOM): each is an <svg role="img" aria-label> followed by a
// visually hidden text equivalent. They share the Initialize plots' geometry (GEOM in init-figure.js), the site's
// water axis (water-axis.js) and the ΔE axis 0 to 80 (method-figure.js). Values above 80 are held at the top edge.
import { GEOM } from './init-figure.js';
import { waterToU, uToWater, WATER_TICKS, WATER_AXIS_TITLE } from './water-axis.js';
import { GRID_U, PRIOR, DE_MAX, DE_TICKS, priorSamples, trueDeltaE } from './method-figure.js';
import { posteriorGrid } from './posterior-steps.js';
import { KERNELS } from '../surrogates/gp.js';
import { BOUNDS } from './init-designs.js';

const { W, L, R, TOP, BOTTOM } = GEOM;
const f1 = (v) => v.toFixed(1);
const ml1 = (v) => Number(v).toFixed(1);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const hidden = (text) => `<p class="visually-hidden">${esc(text)}</p>`;

/** The sandbox on wide screens: the full content width, so a wider viewBox with the same height and ΔE axis. */
export const SANDBOX_WIDE = Object.freeze({ W: 900, L: 62, R: 884, TOP, BOTTOM });
/** The sandbox geometry: wide (from 601 px) or the shared 520-unit one. */
export const sandboxGeom = (wide) => (wide ? SANDBOX_WIDE : GEOM);

/** Drawing helpers for a geometry g = { W, L, R, TOP, BOTTOM }: x from ml or u, y from ΔE, axes, lines, bands, markers. */
function kit(g) {
  const xOf = (ml) => g.L + waterToU(ml) * (g.R - g.L);
  const xOfU = (u) => g.L + u * (g.R - g.L);
  const yOf = (de) => g.BOTTOM - (Math.max(0, Math.min(DE_MAX, de)) / DE_MAX) * (g.BOTTOM - g.TOP);
  const line = (ys) => GRID_U.map(([u], i) => `${f1(xOfU(u))},${f1(yOf(ys[i]))}`).join(' ');
  const band = (mean, sd) => [...GRID_U.map(([u], i) => `${f1(xOfU(u))},${f1(yOf(mean[i] + 2 * sd[i]))}`), ...GRID_U.map(([u], i) => `${f1(xOfU(u))},${f1(yOf(mean[i] - 2 * sd[i]))}`).reverse()].join(' ');
  function axes({ yTitle = 'ΔE (lower is better)' } = {}) {
    const yt = DE_TICKS.map((t) => `<line class="if-grid" x1="${g.L}" x2="${g.R}" y1="${f1(yOf(t))}" y2="${f1(yOf(t))}"/><text class="if-tick" x="${g.L - 8}" y="${f1(yOf(t) + 4)}" text-anchor="end">${t}</text>`).join('');
    const xt = WATER_TICKS.map((t) => `<line class="if-axis" x1="${f1(xOf(t))}" x2="${f1(xOf(t))}" y1="${g.BOTTOM}" y2="${g.BOTTOM + 4}"/><text class="if-tick" x="${f1(xOf(t))}" y="${g.BOTTOM + 18}" text-anchor="middle">${t}</text>`).join('');
    const mid = (g.TOP + g.BOTTOM) / 2;
    return yt + `<line class="if-axis" x1="${g.L}" x2="${g.R}" y1="${g.BOTTOM}" y2="${g.BOTTOM}"/>` + xt +
      `<text class="if-axis-title" x="${(g.L + g.R) / 2}" y="${g.BOTTOM + 38}" text-anchor="middle">${WATER_AXIS_TITLE}</text>` +
      `<text class="if-axis-title" x="16" y="${mid}" text-anchor="middle" transform="rotate(-90 16 ${mid})">${yTitle}</text>`;
  }
  const meanLabel = () => `<text class="if-mean-label" x="${g.R - 6}" y="${f1(yOf(PRIOR.mean) - 8)}" text-anchor="end" paint-order="stroke" stroke="#ffffff" stroke-width="4" stroke-linejoin="round">mean: no idea yet</text>`;
  /** A test marker: a circle for a design test, a diamond for one the student added; both carry the test's number. */
  function marker(t, i, interactive) {
    const x = xOf(t.ml);
    const y = yOf(t.y);
    const shape = t.kind === 'added'
      ? `<polygon class="mm-added" points="${f1(x)},${f1(y - 13)} ${f1(x + 13)},${f1(y)} ${f1(x)},${f1(y + 13)} ${f1(x - 13)},${f1(y)}"/>`
      : `<circle class="mm-design" cx="${f1(x)}" cy="${f1(y)}" r="12"/>`;
    const what = t.kind === 'added' ? 'your test' : 'design test';
    const attrs = interactive ? ` role="button" tabindex="0" aria-label="Test ${i + 1} (${what}) at ${ml1(t.ml)} ml, ΔE ${ml1(t.y)}. Delete removes it, arrow keys move it."` : '';
    return `<g class="mm-test" data-i="${i}" data-kind="${t.kind}"${attrs}>${shape}<text class="mm-num" x="${f1(x)}" y="${f1(y + 4)}" text-anchor="middle">${i + 1}</text></g>`;
  }
  return { g, xOf, xOfU, yOf, line, band, axes, meanLabel, marker };
}
const K = kit(GEOM);

/** x of a water amount (ml) in the shared geometry, the same function for means, bands, tests and x*. */
export const xOf = K.xOf;
const priorMean = () => GRID_U.map(() => PRIOR.mean);
const priorSd = () => GRID_U.map(() => PRIOR.sd);

/**
 * The sandbox plot. tests: [{ ml, y, kind: 'design' | 'added' }]. model: { mean, sd } at GRID_U, or null for the prior
 * (with fewer than two tests). xStar: ml, with stats { mu, sd } when there is a model. hint: a line over the plot.
 * wide: draw it 900 units wide (the page passes true from 601 px).
 */
export function sandboxSvg({ tests = [], model = null, xStar = 9, stats = null, showTruth = false, hint = '', wide = false } = {}) {
  const k = kit(sandboxGeom(wide));
  const { g } = k;
  const height = g.BOTTOM + 48;
  const mean = model ? model.mean : priorMean();
  const sd = model ? model.sd : priorSd();
  const xs = k.xOf(xStar);
  const truth = showTruth
    ? `<clipPath id="mmClip"><rect x="${g.L}" y="${g.TOP}" width="${g.R - g.L}" height="${g.BOTTOM - g.TOP}"/></clipPath><polyline class="mm-truth" clip-path="url(#mmClip)" points="${GRID_U.map(([u]) => `${f1(k.xOfU(u))},${f1(g.BOTTOM - (trueDeltaE(uToWater(u)) / DE_MAX) * (g.BOTTOM - g.TOP))}`).join(' ')}"/>`
    : '';
  const readout = `x* = ${ml1(xStar)} ml${stats ? `: μ ${ml1(stats.mu)}, σ ${ml1(stats.sd)}` : ''}`;
  const xstar = `<g class="mm-xstar" role="slider" tabindex="0" aria-label="x*, the point the calculation looks at" aria-valuemin="${BOUNDS[0]}" aria-valuemax="${BOUNDS[1]}" aria-valuenow="${ml1(xStar)}" aria-valuetext="${esc(readout)}">` +
    `<line class="mm-xstar-line" x1="${f1(xs)}" x2="${f1(xs)}" y1="${g.TOP}" y2="${g.BOTTOM}"/><rect class="mm-xstar-handle" x="${f1(xs - 14)}" y="${g.BOTTOM - 26}" width="28" height="22" rx="4"/><text class="mm-xstar-text" x="${f1(xs)}" y="${g.BOTTOM - 10}" text-anchor="middle">x*</text></g>` +
    `<text class="mm-readout" x="${g.R - 6}" y="${g.TOP + 14}" text-anchor="end" paint-order="stroke" stroke="#ffffff" stroke-width="4" stroke-linejoin="round">${esc(readout)}</text>`;
  const hintText = hint ? `<text class="mm-hint" x="${(g.L + g.R) / 2}" y="${g.TOP + 34}" text-anchor="middle" paint-order="stroke" stroke="#ffffff" stroke-width="4" stroke-linejoin="round">${esc(hint)}</text>` : '';
  const aria = model
    ? `The model fitted to ${tests.length} tests: mean and band (mean ± 2σ) over 0.1 to 29 ml of water, with the tests and x* at ${ml1(xStar)} ml.`
    : `The model with no information${tests.length ? ` and ${tests.length} test` : ''}: a flat mean, a constant band${tests.length ? '' : ' and no tests'}, and x* at ${ml1(xStar)} ml.`;
  const text = `${aria} ${tests.length ? `Tests: ${tests.map((t, i) => `${i + 1} at ${ml1(t.ml)} ml, ΔE ${ml1(t.y)}${t.kind === 'added' ? ' (yours)' : ''}`).join('; ')}.` : ''} ${readout}.${showTruth ? ' The dashed line is the true curve.' : ''}`;
  return `<svg class="init-svg model-svg sandbox-svg" viewBox="0 0 ${g.W} ${height}" role="img" aria-label="${esc(aria)}">` +
    k.axes() +
    `<polygon class="if-band" points="${k.band(mean, sd)}"/><polyline class="if-mean" points="${k.line(mean)}"/>` +
    (model ? '' : k.meanLabel()) + truth + xstar + tests.map((t, i) => k.marker(t, i, true)).join('') + hintText +
    `</svg>${hidden(text)}`;
}

/** Similarity against distance for both kernels at ℓ (distance on the u axis, 0 to 1). */
export function kernelPlotSvg(lengthscale) {
  const H = 230;
  const B = 180;
  const x = (r) => L + r * (R - L);
  const y = (k) => B - k * (B - TOP);
  const rs = Array.from({ length: 101 }, (_, i) => i / 100);
  const curve = (kind) => rs.map((r) => `${f1(x(r))},${f1(y(KERNELS[kind](r * r, lengthscale)))}`).join(' ');
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => `<line class="if-axis" x1="${f1(x(t))}" x2="${f1(x(t))}" y1="${B}" y2="${B + 4}"/><text class="if-tick" x="${f1(x(t))}" y="${B + 18}" text-anchor="middle">${t}</text>`).join('') +
    [0, 0.5, 1].map((t) => `<line class="if-grid" x1="${L}" x2="${R}" y1="${f1(y(t))}" y2="${f1(y(t))}"/><text class="if-tick" x="${L - 8}" y="${f1(y(t) + 4)}" text-anchor="end">${t}</text>`).join('');
  const at = (kind, r) => KERNELS[kind](r * r, lengthscale);
  const aria = `Similarity k against distance for ℓ = ${lengthscale}: both kernels start at 1 and fall toward 0; at a distance of ℓ the Gaussian kernel is ${at('rbf', lengthscale).toFixed(2)} and Matérn 5/2 is ${at('matern52', lengthscale).toFixed(2)}.`;
  return `<svg class="init-svg model-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(aria)}">${ticks}` +
    `<line class="if-axis" x1="${L}" x2="${R}" y1="${B}" y2="${B}"/>` +
    `<line class="mm-l-mark" x1="${f1(x(lengthscale))}" x2="${f1(x(lengthscale))}" y1="${TOP}" y2="${B}"/><text class="if-tick" x="${f1(x(lengthscale) + 4)}" y="${TOP + 10}">ℓ = ${lengthscale}</text>` +
    `<polyline class="mm-k-m52" points="${curve('matern52')}"/><polyline class="mm-k-rbf" points="${curve('rbf')}"/>` +
    `<line class="mm-k-m52" x1="${R - 190}" x2="${R - 160}" y1="${TOP + 30}" y2="${TOP + 30}"/><text class="mm-k-label" x="${R - 152}" y="${TOP + 34}">Matérn 5/2 (solid)</text>` +
    `<line class="mm-k-rbf" x1="${R - 190}" x2="${R - 160}" y1="${TOP + 52}" y2="${TOP + 52}"/><text class="mm-k-label" x="${R - 152}" y="${TOP + 56}">Gaussian (dashed)</text>` +
    `<text class="if-axis-title" x="${(L + R) / 2}" y="${B + 38}" text-anchor="middle">distance between two settings (u axis)</text>` +
    `<text class="if-axis-title" x="16" y="${(TOP + B) / 2}" text-anchor="middle" transform="rotate(-90 16 ${(TOP + B) / 2})">similarity k</text>` +
    `</svg>${hidden(aria)}`;
}

export const SAMPLE_LENGTHSCALES = [0.08, 0.25, 0.6];

/** One seeded prior sample for each of ℓ = 0.08, 0.25 and 0.6, labelled. */
export function priorSamplesSvg() {
  const height = BOTTOM + 48;
  const styles = ['mm-s-short', 'mm-s-mid', 'mm-s-long'];
  const curves = SAMPLE_LENGTHSCALES.map((l, i) => {
    const s = priorSamples({ ...PRIOR, lengthscale: l, seeds: [PRIOR.seeds[0]] })[0];
    const ly = TOP + 16 + i * 20;
    return `<polyline class="${styles[i]}" points="${K.line(s)}"/>` +
      `<line class="${styles[i]}" x1="${L + 10}" x2="${L + 40}" y1="${ly - 4}" y2="${ly - 4}"/><text class="mm-s-label" x="${L + 46}" y="${ly}" paint-order="stroke" stroke="#ffffff" stroke-width="4">ℓ = ${l}</text>`;
  }).join('');
  const aria = 'Three curves the model finds plausible before any test: with ℓ 0.08 the curve wiggles quickly, with ℓ 0.25 it bends a few times, with ℓ 0.6 it is smooth.';
  return `<svg class="init-svg model-svg" viewBox="0 0 ${W} ${height}" role="img" aria-label="${esc(aria)}">${K.axes()}` +
    `<polygon class="if-band" points="${K.band(priorMean(), priorSd())}"/>${curves}</svg>${hidden(`${aria} Solid: ℓ 0.08; dashed: ℓ 0.25; dotted: ℓ 0.6.`)}`;
}

/** A fitted model for section 3: tests [{ ml, y }], a fixed ℓ and the noise told to the model. */
export function fitPanelSvg({ tests, lengthscale, noiseSd = 0, kernel = 'matern52', label }) {
  const height = BOTTOM + 48;
  const g = posteriorGrid({ ml: tests.map((t) => t.ml), y: tests.map((t) => t.y), lengthscale, noiseSd, kernel });
  const aria = label || `The model fitted with ℓ ${lengthscale}${noiseSd ? ` and noise sd ${noiseSd}` : ''} to ${tests.length} tests.`;
  const text = `${aria} Tests: ${tests.map((t) => `${ml1(t.ml)} ml, ΔE ${ml1(t.y)}`).join('; ')}. Widest band: ±${ml1(2 * Math.max(...g.sd))} ΔE.`;
  return `<svg class="init-svg model-svg" viewBox="0 0 ${W} ${height}" role="img" aria-label="${esc(aria)}">${K.axes()}` +
    `<polygon class="if-band" points="${K.band(g.mean, g.sd)}"/><polyline class="if-mean" points="${K.line(g.mean)}"/>` +
    tests.map((t, i) => K.marker({ ...t, kind: 'design' }, i, false)).join('') + `</svg>${hidden(text)}`;
}
