import test from 'node:test';
import assert from 'node:assert/strict';
import { waterToX, waterToU, uToWater, surrogateSvg, acquisitionSvg, X_TICKS, Y_CAP } from '../src/lab/dilution/plots.js';
import { toUnit } from '../src/core/space.js';
import { makeDilutionProblem } from '../src/lab/dilution/lab.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test('water to x: log1p scale, the same as the optimizer, from the left edge (0 ml) to the right (30 ml)', () => {
  close(waterToX(0), 34);
  close(waterToX(30), 312);
  close(waterToU(3), Math.log(4) / Math.log(31));
  close(waterToX(3), 34 + (Math.log(4) / Math.log(31)) * 278);
  const p = makeDilutionProblem({ bounds: [[0, 30]] }); // today's axis
  for (const w of [0, 0.5, 2, 11, 25, 30]) close(waterToU(w), toUnit(p, [w])[0]);
  for (const w of [0, 1, 7.3, 30]) close(uToWater(waterToU(w)), w);
  assert.deepEqual(X_TICKS, [0, 1, 3, 10, 30]);
  const xs = X_TICKS.map((w) => waterToX(w));
  assert.ok(xs.every((x, i) => i === 0 || x > xs[i - 1]), 'ticks increase');
  // 10 ml sits about two thirds of the way across, as a log1p axis should.
  assert.ok(waterToU(10) > 0.69 && waterToU(10) < 0.71);
});

const base = { us: [0, 0.5, 1], points: [{ u: 0.2, y: 12, n: 1 }, { u: 0.8, y: 88.6, n: 2 }], objective: 'Color distance' };

test('surrogate plot: band, mean, numbered points, next-test line; target only when asked', () => {
  const s = surrogateSvg({ ...base, mean: [10, 5, 8], std: [1, 2, 1], nextU: 0.5 });
  assert.match(s, /class="p-band"/);
  assert.match(s, /class="p-mean"/);
  assert.equal((s.match(/class="p-point"/g) || []).length, 2);
  assert.match(s, />1<\/text>/);
  assert.match(s, />2 \(89\)<\/text>/, 'a value above the cap is labelled with its value');
  assert.match(s, /class="p-next" x1="173.0"/);
  assert.doesNotMatch(s, /p-target/);
  for (const t of ['0', '1', '3', '10', '30']) assert.match(s, new RegExp(`text-anchor="middle">${t}</text>`));
  const withTarget = surrogateSvg({ ...base, mean: [10, 5, 8], std: [1, 2, 1], targetU: waterToU(11) });
  assert.match(withTarget, /class="p-target"/);
  assert.match(withTarget, /Target 11\.0 ml/);
  assert.match(withTarget, new RegExp(`>${Y_CAP}</text>`), 'the y axis is capped');
});

test('surrogate plot with random search: only the points', () => {
  const s = surrogateSvg({ ...base, mean: [10, 5, 8], std: [1, 2, 1], random: true });
  assert.doesNotMatch(s, /p-band|p-mean/);
  assert.equal((s.match(/class="p-point"/g) || []).length, 2);
});

test('acquisition plot: curve, marker and label at the next test; a note before the model picks', () => {
  const s = acquisitionSvg({ us: [0, 0.5, 1], score: [0, 2, 1], nextU: 0.5, nextWater: 4.57 });
  assert.match(s, /class="p-acq"/);
  assert.match(s, /class="p-marker" cx="173.0"/);
  assert.match(s, /Next test: 4\.6 ml/);
  assert.match(s, /class="p-next" x1="173.0"/);
  const n = acquisitionSvg({ us: [0, 1], note: 'Tests 1 to 4 are the starting design.' });
  assert.doesNotMatch(n, /p-acq/);
  assert.match(n, /starting design/);
});

test('point labels never overlap: a crowded cluster keeps every point and its title, and skips clashing numbers', () => {
  const crowd = [10.4, 10.8, 11, 11.2, 11.6].map((w, i) => ({ u: waterToU(w), y: 0.5 + i * 0.1, n: i + 1, water: w }));
  const s = surrogateSvg({ us: [0, 1], points: crowd, objective: 'Color distance' });
  assert.equal((s.match(/class="p-point"/g) || []).length, 5);
  assert.equal((s.match(/<title>Test \d+: [\d.]+ ml, color distance [\d.]+<\/title>/g) || []).length, 5);
  const labels = [...s.matchAll(/class="p-num" x="([\d.]+)" y="([\d.]+)"[^>]*>([^<]+)</g)].map((m) => ({ x: +m[1], y: +m[2], w: m[3].length * 5.5 }));
  assert.ok(labels.length >= 2 && labels.length < 5);
  for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) {
    const a = labels[i];
    const b = labels[j];
    assert.ok(Math.abs(a.x - b.x) > (a.w + b.w) / 2 || Math.abs(a.y - b.y) > 10, 'labels overlap');
  }
});

test('N2.3: the axis follows the run range, with both ends labelled and ticks never crowded', async () => {
  const { ticksFor, waterToX: wx, surrogateSvg: sv } = await import('../src/lab/dilution/plots.js');
  assert.deepEqual(ticksFor({ min: 0, max: 30, scale: 'log1p' }), [0, 1, 3, 10, 30], "today's ticks are unchanged");
  for (const [min, max] of [[0.1, 29], [1, 19], [0.5, 19], [7, 16]]) {
    const input = { min, max, scale: 'log1p' };
    const t = ticksFor(input);
    assert.equal(t[0], min);
    assert.equal(t.at(-1), max);
    for (let i = 1; i < t.length; i++) assert.ok(wx(t[i], input) - wx(t[i - 1], input) >= 24, `${min}-${max}: ticks ${t[i - 1]} and ${t[i]} crowd`);
    assert.ok(Math.abs(wx(min, input) - 34) < 1e-9 && Math.abs(wx(max, input) - 312) < 1e-9, 'the range fills the axis');
  }
  const svg = sv({ us: [0, 0.5, 1], points: [], objective: 'x', truth: [3, 1, 2], input: { min: 1, max: 19, scale: 'log1p' } });
  assert.match(svg, /class="p-truth"/);
  assert.match(svg, />19<\/text>/);
});

test('N4.4: under noise the drawn band is wider when the model is told, and the answer draws the true curve and the pick', async () => {
  const { createDilutionLab } = await import('../src/lab/dilution/lab.js');
  const { uToWater } = await import('../src/lab/dilution/plots.js');
  const GRID = Array.from({ length: 121 }, (_, i) => i / 120);
  const draw = (settings) => {
    const lab = createDilutionLab();
    lab.setSettings(settings);
    lab.start({ seed: 2 });
    while (lab.state !== 'done') {
      const r = lab.next();
      if (r.status === 'waiting') r.short.forEach((k) => lab.addSupply(k));
      else lab.complete();
    }
    const opt = lab.optimizer;
    const a = opt.analyze(GRID.map((u) => [u]));
    const input = opt.problem.inputs[0];
    const pick = opt.incumbentRule === 'mean' ? opt.modelPick() : null;
    const svg = surrogateSvg({
      us: GRID, mean: a.mean, std: a.std, input, objective: 'Color distance',
      points: opt.history.map((h) => ({ u: h.u[0], y: h.y, n: h.iter })),
      truth: GRID.map((u) => lab.problem.evaluate([uToWater(u, input)])),
      pick: pick && { u: pick.u[0], mean: pick.mean, sd: pick.sd, truth: lab.problem.evaluate(pick.x) },
    });
    // The band's average width at the tested points, in data units (2 x 2 sd). (Between tests a noise-free model
    // with a short length-scale can be wider; the plan's check is at a tested point.)
    const sd = opt.model().predict(opt.history.map((h) => h.u)).std;
    return { svg, width: sd.reduce((s, v) => s + 4 * v, 0) / sd.length };
  };
  const told = draw({ noise: 1.5 });
  const zero = draw({});
  const off = draw({ noise: 1.5, noiseTold: false });
  assert.ok(told.width > zero.width && told.width > off.width, `band ${told.width} vs ${zero.width} and ${off.width}`);
  assert.match(told.svg, /class="p-truth"/);
  assert.match(told.svg, /class="p-pick"[^>]*><title>Model's pick: [\d.]+ ml, predicted [\d.]+ ± [\d.]+, true value [\d.]+<\/title>/);
  assert.doesNotMatch(zero.svg, /p-pick/, 'no pick without noise');
});
