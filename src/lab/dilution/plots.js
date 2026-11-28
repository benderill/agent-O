// The dilution lab's Surrogate and Acquisition plots as SVG markup. Pure functions (no DOM), so they are tested
// under node. The x axis is water on the log1p scale used by the optimizer: u = log(1 + w) / log(31), so the
// optimizer's unit coordinate is the plot's horizontal position. Colors come from CSS classes in css/lab.css.
import { toUnitCoord, fromUnitCoord } from '../../core/space.js';

export const WATER_INPUT = { min: 0, max: 30, scale: 'log1p' };
export const X_TICKS = [0, 1, 3, 10, 30];
export const Y_CAP = 40; // ΔE above this is drawn at the top edge with its value

const BOX = { l: 34, r: 312, t: 14 }; // shared by both plots so the dashed line lines up
const W = BOX.r - BOX.l;

/** Water (ml) to the optimizer's unit coordinate and to the plot's x in viewBox units. */
export const waterToU = (w) => toUnitCoord(WATER_INPUT, w);
export const uToWater = (u) => fromUnitCoord(WATER_INPUT, u);
export const waterToX = (w) => BOX.l + waterToU(w) * W;
const ux = (u) => BOX.l + u * W;
const f1 = (v) => v.toFixed(1);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function axisX(bottom, title) {
  const ticks = X_TICKS.map((w) => {
    const x = waterToX(w);
    return `<line class="p-tick" x1="${f1(x)}" y1="${bottom}" x2="${f1(x)}" y2="${bottom + 4}"/><text class="p-label" x="${f1(x)}" y="${bottom + 15}" text-anchor="middle">${w}</text>`;
  }).join('');
  return `<line class="p-axis" x1="${BOX.l}" y1="${bottom}" x2="${BOX.r}" y2="${bottom}"/>${ticks}<text class="p-label" x="${(BOX.l + BOX.r) / 2}" y="${bottom + 29}" text-anchor="middle">${esc(title)}</text>`;
}

function nextLine(nextU, top, bottom) {
  if (nextU == null) return '';
  const x = f1(ux(nextU));
  return `<line class="p-next" x1="${x}" y1="${top}" x2="${x}" y2="${bottom}"/>`;
}

/**
 * o: { us, mean?, std?, points: [{ u, y, n }], nextU?, targetU?, random?, objective }
 * Returns the inner markup of a 320 x 172 viewBox.
 */
export function surrogateSvg(o) {
  const bottom = 134;
  const top = 26; // room above for the axis title and the labels of capped points
  const vals = [...o.points.map((p) => p.y), ...(o.mean && !o.random ? o.mean.map((m, i) => m + 2 * o.std[i]) : [])];
  const ymax = Math.min(Y_CAP, Math.max(5, Math.ceil(Math.max(0, ...vals) / 5) * 5));
  const syRaw = (v) => bottom - (v / ymax) * (bottom - top); // curves: drawn past the edge, then clipped
  const sy = (v) => syRaw(Math.max(0, Math.min(ymax, v))); // points: kept on the plot
  let s = `<line class="p-axis" x1="${BOX.l}" y1="${top}" x2="${BOX.l}" y2="${bottom}"/>`;
  for (const v of [0, ymax / 2, ymax]) s += `<text class="p-label" x="${BOX.l - 4}" y="${f1(sy(v) + 4)}" text-anchor="end">${Number(v.toFixed(1))}</text>`;
  s += `<text class="p-label" x="${BOX.l - 30}" y="9">${esc(o.objective)}, lower is better</text>`;
  s += `<clipPath id="${o.clipId || 'surClip'}"><rect x="${BOX.l}" y="${top}" width="${W}" height="${bottom - top}"/></clipPath>`;
  if (o.mean && !o.random) {
    const up = o.us.map((u, i) => `${f1(ux(u))},${f1(syRaw(o.mean[i] + 2 * o.std[i]))}`);
    const lo = o.us.map((u, i) => `${f1(ux(u))},${f1(syRaw(o.mean[i] - 2 * o.std[i]))}`).reverse();
    s += `<g clip-path="url(#${o.clipId || 'surClip'})"><polygon class="p-band" points="${[...up, ...lo].join(' ')}"/>`;
    s += `<polyline class="p-mean" points="${o.us.map((u, i) => `${f1(ux(u))},${f1(syRaw(o.mean[i]))}`).join(' ')}"/></g>`;
  }
  if (o.targetU != null) {
    const x = f1(ux(o.targetU));
    const right = ux(o.targetU) > (BOX.l + BOX.r) / 2;
    s += `<line class="p-target" x1="${x}" y1="${top}" x2="${x}" y2="${bottom}"/><text class="p-label p-strong" x="${x}" y="${top + 9}" dx="${right ? -4 : 4}" text-anchor="${right ? 'end' : 'start'}">Target ${f1(uToWater(o.targetU))} ml</text>`;
  }
  s += nextLine(o.nextU, top, bottom);
  // Numbers above each point, or below when that spot is taken; skipped when both are (the title still has it).
  const placed = [];
  const free = (x, y, w) => placed.every((b) => Math.abs(b.x - x) > (b.w + w) / 2 + 1 || Math.abs(b.y - y) > 10);
  for (const p of [...o.points].sort((a, b) => a.u - b.u)) {
    const x = ux(p.u);
    const y = sy(p.y);
    const label = `${p.n}${p.y > ymax ? ` (${Math.round(p.y)})` : ''}`;
    const w = label.length * 5.5;
    s += `<circle class="p-point" cx="${f1(x)}" cy="${f1(y)}" r="3.5"><title>Test ${p.n}: ${p.water != null ? `${p.water.toFixed(2)} ml, ` : ''}color distance ${p.y.toFixed(2)}</title></circle>`;
    const spot = [y - 6, y + 13].find((ly) => ly > top - 12 && ly < bottom - 2 && free(x, ly, w));
    if (spot == null) continue;
    placed.push({ x, y: spot, w });
    s += `<text class="p-num" x="${f1(x)}" y="${f1(spot)}" text-anchor="middle">${label}</text>`;
  }
  return s + axisX(bottom, 'Water added (ml)');
}

/** o: { us, score?, nextU?, nextWater?, note? }. Returns the inner markup of a 320 x 150 viewBox. */
export function acquisitionSvg(o) {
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
  return s + axisX(bottom, 'Water added (ml)');
}

/**
 * A strip along the water axis showing where a run tested: numbered dots in test order, stacked upward when they
 * would overlap, and a dashed line at the target. waters: ml per test. Returns { svg, height } (viewBox 320 wide).
 */
export function stripSvg({ waters, targetWater }) {
  const base = 0; // dots sit above the axis; rows grow upward
  const placed = []; // { x, row }
  for (const w of waters) {
    const x = waterToX(w);
    let row = 0;
    while (placed.some((p) => p.row === row && Math.abs(p.x - x) < 15)) row++;
    placed.push({ x, row });
  }
  const rows = Math.max(1, ...placed.map((p) => p.row + 1));
  const axis = 14 + rows * 18;
  const height = axis + 34;
  let s = '';
  if (targetWater != null) {
    const tx = f1(waterToX(targetWater));
    s += `<line class="p-target" x1="${tx}" y1="2" x2="${tx}" y2="${axis}"/>`;
  }
  s += `<line class="p-axis" x1="${BOX.l}" y1="${axis}" x2="${BOX.r}" y2="${axis}"/>`;
  for (const w of X_TICKS) {
    const x = f1(waterToX(w));
    s += `<line class="p-tick" x1="${x}" y1="${axis}" x2="${x}" y2="${axis + 4}"/><text class="p-label" x="${x}" y="${axis + 15}" text-anchor="middle">${w}</text>`;
  }
  s += `<text class="p-label" x="${(BOX.l + BOX.r) / 2}" y="${axis + 29}" text-anchor="middle">Water added (ml)</text>`;
  placed.forEach((p, i) => {
    const y = axis - 10 - p.row * 18 - base;
    s += `<circle class="p-strip-dot" cx="${f1(p.x)}" cy="${f1(y)}" r="7"><title>Test ${i + 1}: ${waters[i].toFixed(2)} ml</title></circle><text class="p-strip-num" x="${f1(p.x)}" y="${f1(y + 3.2)}" text-anchor="middle">${i + 1}</text>`;
  });
  return { svg: s, height };
}
