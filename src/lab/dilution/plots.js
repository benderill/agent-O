// The dilution lab's Surrogate and Acquisition plots as SVG markup. Pure functions (no DOM), so they are tested
// under node. The x axis is water on the log1p scale used by the optimizer over the run's range [min, max]:
// u = log(1 + w - min) / log(1 + max - min), so the optimizer's unit coordinate is the plot's horizontal position.
// Every function takes the run's `input` ({ min, max, scale }); without it the axis is today's 0 to 30 ml.
// Colors come from CSS classes in css/lab.css.
import { toUnitCoord, fromUnitCoord } from '../../core/space.js';

export const WATER_INPUT = Object.freeze({ min: 0, max: 30, scale: 'log1p' });
export const X_TICKS = [0, 1, 3, 10, 30]; // the ticks of today's 0 to 30 ml axis (ticksFor gives them for any range)
export const Y_CAP = 40; // ΔE above this is drawn at the top edge with its value

const BOX = { l: 34, r: 312, t: 14 }; // shared by both plots so the dashed line lines up
const W = BOX.r - BOX.l;

/** Water (ml) to the optimizer's unit coordinate and to the plot's x in viewBox units. */
export const waterToU = (w, input = WATER_INPUT) => toUnitCoord(input, w);
export const uToWater = (u, input = WATER_INPUT) => fromUnitCoord(input, u);
export const waterToX = (w, input = WATER_INPUT) => BOX.l + waterToU(w, input) * W;
const ux = (u) => BOX.l + u * W;
const f1 = (v) => v.toFixed(1);
const num = (v) => String(Number(v.toFixed(2)));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/**
 * Tick values for a range: both ends, then 1, 3 and 10 when they fit, and other round values only when fewer than
 * three of those fit inside (a narrow range). A tick needs 24 px of room from its neighbours.
 */
export function ticksFor(input = WATER_INPUT) {
  const chosen = [input.min, input.max];
  const room = (c) => c > input.min && c < input.max && chosen.every((t) => Math.abs(waterToX(t, input) - waterToX(c, input)) >= 24);
  for (const c of [10, 3, 1]) if (room(c)) chosen.push(c);
  if (chosen.length < 5) for (const c of [5, 20, 2, 15, 0.5, 0.3, 12, 8]) if (room(c)) chosen.push(c);
  return chosen.sort((a, b) => a - b);
}

function axisX(bottom, title, input) {
  const ticks = ticksFor(input).map((w) => {
    const x = waterToX(w, input);
    return `<line class="p-tick" x1="${f1(x)}" y1="${bottom}" x2="${f1(x)}" y2="${bottom + 4}"/><text class="p-label" x="${f1(x)}" y="${bottom + 15}" text-anchor="middle">${num(w)}</text>`;
  }).join('');
  return `<line class="p-axis" x1="${BOX.l}" y1="${bottom}" x2="${BOX.r}" y2="${bottom}"/>${ticks}<text class="p-label" x="${(BOX.l + BOX.r) / 2}" y="${bottom + 29}" text-anchor="middle">${esc(title)}</text>`;
}

function nextLine(nextU, top, bottom) {
  if (nextU == null) return '';
  const x = f1(ux(nextU));
  return `<line class="p-next" x1="${x}" y1="${top}" x2="${x}" y2="${bottom}"/>`;
}

/**
 * o: { us, mean?, std?, points: [{ u, y, n }], nextU?, targetU?, truth?, random?, objective, input?, pick? }
 * pick: the model's pick under noise, { u, mean, sd, truth? }, drawn as a diamond on the mean curve.
 * truth: the true (noise-free) value at each of `us`, drawn when the answer is shown.
 * Returns the inner markup of a 320 x 172 viewBox.
 */
export function surrogateSvg(o) {
  const input = o.input || WATER_INPUT;
  const bottom = 134;
  const top = 26; // room above for the axis title and the labels of capped points
  const vals = [...o.points.map((p) => p.y), ...(o.mean && !o.random ? o.mean.map((m, i) => m + 2 * o.std[i]) : [])];
  const ymax = Math.min(Y_CAP, Math.max(5, Math.ceil(Math.max(0, ...vals) / 5) * 5));
  const syRaw = (v) => bottom - (v / ymax) * (bottom - top); // curves: drawn past the edge, then clipped
  const sy = (v) => syRaw(Math.max(0, Math.min(ymax, v))); // points: kept on the plot
  const clip = o.clipId || 'surClip';
  let s = `<line class="p-axis" x1="${BOX.l}" y1="${top}" x2="${BOX.l}" y2="${bottom}"/>`;
  for (const v of [0, ymax / 2, ymax]) s += `<text class="p-label" x="${BOX.l - 4}" y="${f1(sy(v) + 4)}" text-anchor="end">${Number(v.toFixed(1))}</text>`;
  s += `<text class="p-label" x="${BOX.l - 30}" y="9">${esc(o.objective)}, lower is better</text>`;
  s += `<clipPath id="${clip}"><rect x="${BOX.l}" y="${top}" width="${W}" height="${bottom - top}"/></clipPath>`;
  if (o.mean && !o.random) {
    const up = o.us.map((u, i) => `${f1(ux(u))},${f1(syRaw(o.mean[i] + 2 * o.std[i]))}`);
    const lo = o.us.map((u, i) => `${f1(ux(u))},${f1(syRaw(o.mean[i] - 2 * o.std[i]))}`).reverse();
    s += `<g clip-path="url(#${clip})"><polygon class="p-band" points="${[...up, ...lo].join(' ')}"/>`;
    s += `<polyline class="p-mean" points="${o.us.map((u, i) => `${f1(ux(u))},${f1(syRaw(o.mean[i]))}`).join(' ')}"/></g>`;
  }
  if (o.truth) {
    s += `<g clip-path="url(#${clip})"><polyline class="p-truth" points="${o.us.map((u, i) => `${f1(ux(u))},${f1(syRaw(o.truth[i]))}`).join(' ')}"/></g>`;
  }
  if (o.targetU != null) {
    const x = f1(ux(o.targetU));
    const right = ux(o.targetU) > (BOX.l + BOX.r) / 2;
    s += `<line class="p-target" x1="${x}" y1="${top}" x2="${x}" y2="${bottom}"/><text class="p-label p-strong" x="${x}" y="${top + 9}" dx="${right ? -4 : 4}" text-anchor="${right ? 'end' : 'start'}">Target ${f1(uToWater(o.targetU, input))} ml</text>`;
  }
  s += nextLine(o.nextU, top, bottom);
  if (o.pick) {
    const px = ux(o.pick.u);
    const py = sy(o.pick.mean);
    const tip = `Model's pick: ${uToWater(o.pick.u, input).toFixed(2)} ml, predicted ${o.pick.mean.toFixed(2)} ± ${(2 * o.pick.sd).toFixed(2)}${o.pick.truth != null ? `, true value ${o.pick.truth.toFixed(2)}` : ''}`;
    s += `<polygon class="p-pick" points="${f1(px)},${f1(py - 6)} ${f1(px + 6)},${f1(py)} ${f1(px)},${f1(py + 6)} ${f1(px - 6)},${f1(py)}"><title>${esc(tip)}</title></polygon>`;
  }
  // Numbers above each point, or below when that spot is taken; skipped when both are (the title still has it).
  const placed = [];
  const free = (x, y, w) => placed.every((b) => Math.abs(b.x - x) > (b.w + w) / 2 + 1 || Math.abs(b.y - y) > 10);
  for (const p of [...o.points].sort((a, b) => a.u - b.u)) {
    const x = ux(p.u);
    const y = sy(p.y);
    const label = `${p.n}${p.y > ymax ? ` (${Math.round(p.y)})` : ''}`;
    const w = label.length * 5.5;
    s += `<circle class="p-point${p.reused ? ' p-reused' : ''}" cx="${f1(x)}" cy="${f1(y)}" r="3.5"><title>${p.reused ? 'Reused test' : `Test ${p.n}`}: ${p.water != null ? `${p.water.toFixed(2)} ml, ` : ''}color distance ${p.y.toFixed(2)}</title></circle>`;
    const spot = [y - 6, y + 13].find((ly) => ly > top - 12 && ly < bottom - 2 && free(x, ly, w));
    if (spot == null) continue;
    placed.push({ x, y: spot, w });
    s += `<text class="p-num" x="${f1(x)}" y="${f1(spot)}" text-anchor="middle">${label}</text>`;
  }
  return s + axisX(bottom, 'Water added (ml)', input);
}

/** o: { us, score?, nextU?, nextWater?, note?, input? }. Returns the inner markup of a 320 x 150 viewBox. */
export function acquisitionSvg(o) {
  const input = o.input || WATER_INPUT;
  const bottom = 104;
  const top = BOX.t + 8;
  let s = '';
  if (o.score) {
    const lo = Math.min(...o.score);
    const hi = Math.max(...o.score);
    const span = hi - lo || 1;
    const sy = (v) => bottom - ((v - lo) / span) * (bottom - top);
    const pts = o.us.map((u, i) => `${f1(ux(u))},${f1(sy(o.score[i]))}`);
    s += `<polygon class="p-acq-fill" points="${f1(ux(o.us[0]))},${bottom} ${pts.join(' ')} ${f1(ux(o.us.at(-1)))},${bottom}"/><polyline class="p-acq" points="${pts.join(' ')}"/>`;
    if (o.nextU != null) {
      const i = o.us.reduce((b, u, k) => (Math.abs(u - o.nextU) < Math.abs(o.us[b] - o.nextU) ? k : b), 0);
      const x = ux(o.nextU);
      const anchor = x > (BOX.l + BOX.r) / 2 ? 'end' : 'start';
      s += `<circle class="p-marker" cx="${f1(x)}" cy="${f1(sy(o.score[i]))}" r="4.5"/>`;
      s += `<text class="p-label p-strong" x="${f1(x)}" y="${top - 6}" dx="${anchor === 'end' ? -6 : 6}" text-anchor="${anchor}">Next test: ${f1(o.nextWater)} ml</text>`;
    }
  } else if (o.note) {
    s += `<text class="p-label" x="${(BOX.l + BOX.r) / 2}" y="${(top + bottom) / 2}" text-anchor="middle">${esc(o.note)}</text>`;
  }
  s += nextLine(o.nextU, top, bottom);
  return s + axisX(bottom, 'Water added (ml)', input);
}

/**
 * A strip along the water axis showing where a run tested: numbered dots in test order, stacked upward when they
 * would overlap, and a dashed line at the target. waters: ml per test; reused: how many of the first waters were
 * reused from an earlier run (drawn hollow, marked R). Returns { svg, height } (viewBox 320 wide).
 */
export function stripSvg({ waters, targetWater, input = WATER_INPUT, reused = 0 }) {
  const placed = []; // { x, row }
  for (const w of waters) {
    const x = waterToX(w, input);
    let row = 0;
    while (placed.some((p) => p.row === row && Math.abs(p.x - x) < 15)) row++;
    placed.push({ x, row });
  }
  const rows = Math.max(1, ...placed.map((p) => p.row + 1));
  const axis = 14 + rows * 18;
  const height = axis + 34;
  let s = '';
  if (targetWater != null && targetWater >= input.min && targetWater <= input.max) {
    const tx = f1(waterToX(targetWater, input));
    s += `<line class="p-target" x1="${tx}" y1="2" x2="${tx}" y2="${axis}"/>`;
  }
  s += `<line class="p-axis" x1="${BOX.l}" y1="${axis}" x2="${BOX.r}" y2="${axis}"/>`;
  for (const w of ticksFor(input)) {
    const x = f1(waterToX(w, input));
    s += `<line class="p-tick" x1="${x}" y1="${axis}" x2="${x}" y2="${axis + 4}"/><text class="p-label" x="${x}" y="${axis + 15}" text-anchor="middle">${num(w)}</text>`;
  }
  s += `<text class="p-label" x="${(BOX.l + BOX.r) / 2}" y="${axis + 29}" text-anchor="middle">Water added (ml)</text>`;
  placed.forEach((p, i) => {
    const y = axis - 10 - p.row * 18;
    const isReused = i < reused;
    const n = isReused ? 'R' : String(i + 1 - reused);
    s += `<circle class="p-strip-dot${isReused ? ' p-reused' : ''}" cx="${f1(p.x)}" cy="${f1(y)}" r="7"><title>${isReused ? 'Reused test' : `Test ${n}`}: ${waters[i].toFixed(2)} ml</title></circle><text class="p-strip-num${isReused ? ' p-reused' : ''}" x="${f1(p.x)}" y="${f1(y + 3.2)}" text-anchor="middle">${n}</text>`;
  });
  return { svg: s, height };
}
