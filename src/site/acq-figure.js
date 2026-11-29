// The live figure on acquisition.html: how EI, PI and UCB pick the next test on the dilution problem.
// It calls the same code as the lab and the optimizer: the Matérn 5/2 GP from src/surrogates (gp.js) and the scores
// from src/acquisition/index.js. Nothing here re-implements a formula; tests/site-acquisition.test.js checks that the
// picks equal Optimizer.propose() on the same data.
import { getProblem, instantiate } from '../problems/index.js';
import { getSurrogate } from '../surrogates/index.js';
import { getAcquisition } from '../acquisition/index.js';
import { toUnit, fromUnit } from '../core/space.js';
import { std } from '../core/stats.js';
import { gridPoints } from '../optimizer.js';
import { waterToU, WATER_TICKS, LOG_AXIS_NOTE } from './water-axis.js';

export { LOG_AXIS_NOTE };

export const START_WATERS = [2, 25, 5, 18];
export const FUNCTIONS = ['ei', 'pi', 'ucb'];
export const NAMES = { ei: 'EI', pi: 'PI', ucb: 'UCB' };
const SURROGATE = 'gp-matern';

/** The dilution problem as the optimizer sees it (0 to 30 ml of water, the color distance to minimize). */
export const problem = instantiate(getProblem('dilution'));

/** A test at `water` ml: { x, u, y } with the true (noise-free) color distance. */
export const testAt = (water) => ({ x: [water], u: toUnit(problem, [water]), y: problem.evaluate([water]) });

/** The optimizer's rule for candidates: skip a grid point that is (almost) a tested point. */
const tested = (u, data) => data.some((d) => (u[0] - d.u[0]) ** 2 < 1e-6);

/**
 * Fits the model to `data` ([{ x, u, y }]) and scores the 401-point grid with each function.
 * Returns { grid: [{ u, x }], mean, sd, best, scale, picks: { ei: { i, x, score, mean, sd }, ... }, scores: { ei: [...] } }.
 */
export function computeFigure(data, { xi = 0.01, kappa = 2 } = {}) {
  const U = gridPoints(1, 401);
  const model = getSurrogate(SURROGATE).fit(data.map((d) => d.u), data.map((d) => d.y), { noiseSd: 0 });
  const { mean, std: sd } = model.predict(U);
  const ys = data.map((d) => d.y);
  let scale = std(ys);
  if (!(scale > 1e-9)) scale = 1;
  const best = Math.min(...ys);
  const params = { ei: { xi }, pi: { xi }, ucb: { kappa } };
  const scores = {};
  const picks = {};
  for (const id of FUNCTIONS) {
    const score = getAcquisition(id).score({ mean, std: sd, best, scale, params: params[id] });
    let k = -1;
    for (let i = 0; i < U.length; i++) if (!tested(U[i], data) && (k < 0 || score[i] > score[k])) k = i;
    scores[id] = score;
    picks[id] = { i: k, x: fromUnit(problem, U[k])[0], score: score[k], mean: mean[k], sd: sd[k] };
  }
  return { grid: U.map((u) => ({ u, x: fromUnit(problem, u)[0] })), mean, sd, best, scale, xi, kappa, picks, scores, lengthscale: model.lengthscale };
}

const f1 = (v) => (Math.abs(v) >= 10 ? v.toFixed(0) : v.toFixed(1));
const ml = (v) => `${v.toFixed(1)} ml`;

/** One plain sentence per function, from the numbers at its pick (the figure's text alternative). */
export function sentences(fig) {
  const out = {};
  const ei = fig.picks.ei;
  const gap = (fig.best - ei.mean) / ei.sd; // how far the mean is below the best so far, in units of the model's sd
  out.ei = gap >= 0.05
    ? `EI picks ${ml(ei.x)}: the model's mean there is ${gap.toFixed(1)} sd below the best so far, with room to be better.`
    : `EI picks ${ml(ei.x)}: the mean there is ${(-gap).toFixed(1)} sd above the best so far, but the model is unsure there (σ = ${f1(ei.sd)}), so it could be better.`;
  const pi = fig.picks.pi;
  out.pi = `PI picks ${ml(pi.x)}: the model gives it a ${(pi.score * 100).toFixed(0)}% chance of beating the best so far (${f1(fig.best)})${fig.xi > 0 ? ` by at least ξ × spread = ${f1(fig.xi * fig.scale)}` : ''}.`;
  const ucb = fig.picks.ucb;
  out.ucb = `UCB picks ${ml(ucb.x)}: the optimistic value μ − κσ = ${f1(-ucb.score)} is the lowest on the axis (μ = ${f1(ucb.mean)}, σ = ${f1(ucb.sd)}).`;
  return out;
}

// ---------- Drawing ----------

const W = 600;
const PAD = { l: 52, r: 14 };
// x on the site's water axis (the lab's log1p scale, src/site/water-axis.js), the scale the model is fitted on.
const px = (x) => PAD.l + waterToU(x) * (W - PAD.l - PAD.r);
const path = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
const TICKS = WATER_TICKS;

function xAxis(y0, labels) {
  return `<line class="ax" x1="${PAD.l}" x2="${W - PAD.r}" y1="${y0}" y2="${y0}"/>` +
    TICKS.map((t) => `<line class="ax" x1="${px(t)}" x2="${px(t)}" y1="${y0}" y2="${y0 + 4}"/>${labels ? `<text class="tick" x="${px(t)}" y="${y0 + 16}" text-anchor="middle">${t}</text>` : ''}`).join('');
}

/** The model panel: mean, band (±2 sd), tested points, the best so far y*, and dashed lines at the three picks. */
export function modelSvg(fig, data) {
  const H = 248;
  const top = 14;
  const bottom = 196;
  const lo = fig.mean.map((m, i) => m - 2 * fig.sd[i]);
  const hi = fig.mean.map((m, i) => m + 2 * fig.sd[i]);
  const yMin = Math.min(0, ...lo.map((v) => Math.max(v, -40)));
  const yMax = Math.max(...data.map((d) => d.y), ...hi.map((v) => Math.min(v, 140))) * 1.05;
  const py = (y) => bottom - ((Math.min(Math.max(y, yMin), yMax) - yMin) / (yMax - yMin)) * (bottom - top);
  const band = path([...fig.grid.map((g, i) => [px(g.x), py(hi[i])]), ...fig.grid.map((g, i) => [px(g.x), py(lo[i])]).reverse()]) + 'Z';
  const meanLine = path(fig.grid.map((g, i) => [px(g.x), py(fig.mean[i])]));
  const yTicks = niceTicks(yMin, yMax);
  const picks = FUNCTIONS.map((id, k) => {
    const x = px(fig.picks[id].x);
    return `<line class="pick" x1="${x}" x2="${x}" y1="${top}" y2="${bottom}"/><text class="pick-label" x="${x + 3}" y="${top + 10 + k * 12}">${NAMES[id]}</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="acq-svg" role="img" aria-label="The model after ${data.length} tests: mean and band over 0 to 30 ml of water, the tested points, the best so far ${f1(fig.best)}, and where EI, PI and UCB pick next.">
    ${yTicks.map((t) => `<line class="grid" x1="${PAD.l}" x2="${W - PAD.r}" y1="${py(t)}" y2="${py(t)}"/><text class="tick" x="${PAD.l - 6}" y="${py(t) + 4}" text-anchor="end">${t}</text>`).join('')}
    <path class="band" d="${band}"/>
    <path class="mean" d="${meanLine}"/>
    <line class="best" x1="${PAD.l}" x2="${W - PAD.r}" y1="${py(fig.best)}" y2="${py(fig.best)}"/>
    <text class="best-label" x="${W - PAD.r - 2}" y="${py(fig.best) - 5}" text-anchor="end">y* = ${f1(fig.best)}</text>
    ${picks}
    ${data.map((d) => `<circle class="pt" cx="${px(d.x[0])}" cy="${py(d.y)}" r="4.5"/>`).join('')}
    ${xAxis(bottom, true)}
    <text class="axis-title" x="${(PAD.l + W - PAD.r) / 2}" y="${H - 4}" text-anchor="middle">Water (ml, log scale)</text>
    <text class="axis-title" x="12" y="${(top + bottom) / 2}" text-anchor="middle" transform="rotate(-90 12 ${(top + bottom) / 2})">Color distance</text>
  </svg>`;
}

/** A small panel for one function: its score curve, the maximum and a dashed line up from it. */
export function acqSvg(fig, id) {
  const H = 96;
  const top = 8;
  const bottom = 80;
  const s = fig.scores[id];
  const lo = Math.min(...s);
  const hi = Math.max(...s);
  const span = hi - lo > 1e-12 ? hi - lo : 1;
  const py = (v) => bottom - ((v - lo) / span) * (bottom - top);
  const line = fig.grid.map((g, i) => [px(g.x), py(s[i])]);
  const area = path([[px(fig.grid[0].x), bottom], ...line, [px(fig.grid.at(-1).x), bottom]]) + 'Z';
  const p = fig.picks[id];
  return `<svg viewBox="0 0 ${W} ${H}" class="acq-svg small" role="img" aria-label="${NAMES[id]} score over the water axis; its maximum is at ${ml(p.x)}.">
    <path class="acq-area" d="${area}"/>
    <path class="acq-line" d="${path(line)}"/>
    <line class="pick" x1="${px(p.x)}" x2="${px(p.x)}" y1="0" y2="${py(p.score)}"/>
    <circle class="acq-max" cx="${px(p.x)}" cy="${py(p.score)}" r="5"/>
    <text class="tick" x="${PAD.l - 6}" y="${top + 10}" text-anchor="end">${NAMES[id]}</text>
    ${xAxis(bottom, false)}
  </svg>`;
}

function niceTicks(lo, hi) {
  const step = [5, 10, 20, 25, 50].find((s) => (hi - lo) / s <= 6) || 100;
  const out = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) out.push(t);
  return out;
}

// ---------- The page ----------

/** Mounts the figure into the elements of acquisition.html. Returns a handle for the browser checks. */
export function mountFigure(root) {
  const $ = (id) => root.querySelector(`#${id}`);
  let data = START_WATERS.map(testAt);
  let fig;
  const status = $('figStatus');

  function render() {
    const xi = Number($('xi').value);
    const kappa = Number($('kappa').value);
    $('xiVal').textContent = xi.toFixed(2);
    $('kappaVal').textContent = kappa.toFixed(1);
    fig = computeFigure(data, { xi, kappa });
    $('modelPanel').innerHTML = modelSvg(fig, data);
    const text = sentences(fig);
    for (const id of FUNCTIONS) {
      $(`panel-${id}`).innerHTML = acqSvg(fig, id);
      $(`say-${id}`).textContent = text[id];
      $(`run-${id}`).textContent = `Run the next test with ${NAMES[id]}`;
      $(`next-${id}`).textContent = ml(fig.picks[id].x);
    }
    $('testCount').textContent = `${data.length} tests so far`;
  }
  for (const id of FUNCTIONS) {
    $(`run-${id}`).addEventListener('click', () => {
      const x = fig.picks[id].x;
      data = [...data, testAt(x)];
      render();
      status.textContent = `Test ${data.length} at ${ml(x)} (picked by ${NAMES[id]}) measured ${f1(data.at(-1).y)}. The model was refit.`;
    });
  }
  $('reset').addEventListener('click', () => {
    data = START_WATERS.map(testAt);
    render();
    status.textContent = 'Back to the four starting tests.';
  });
  $('xi').addEventListener('input', render);
  $('kappa').addEventListener('input', render);
  render();
  return { get data() { return data; }, get fig() { return fig; } };
}
