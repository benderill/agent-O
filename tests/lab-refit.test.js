import test from 'node:test';
import assert from 'node:assert/strict';
import { refitRun } from '../src/lab/dilution/refit.js';
import { runCampaign } from '../src/lab/dilution/campaign.js';
import { stripSvg, surrogateSvg, waterToX } from '../src/lab/dilution/plots.js';

test('two refits of the same saved run give identical plot data', () => {
  for (const s of [{ surrogate: 'gp-rbf', acquisition: 'ei' }, { surrogate: 'gp-matern', acquisition: 'ucb' }]) {
    const rec = JSON.parse(JSON.stringify(runCampaign(s))); // as read back from storage
    const a = refitRun(rec);
    const b = refitRun(rec);
    assert.deepEqual(a, b);
    assert.equal(a.mean.length, 121);
    assert.equal(a.points.length, 10);
    assert.equal(surrogateSvg({ ...a, objective: 'x', clipId: 'c1' }), surrogateSvg({ ...b, objective: 'x', clipId: 'c1' }));
  }
});

test('the refit model passes through its own tests (the same fit the plot uses)', async () => {
  const { getSurrogate } = await import('../src/surrogates/index.js');
  const rec = runCampaign({ surrogate: 'gp-rbf', acquisition: 'ei' });
  const fit = refitRun(rec);
  const model = getSurrogate('gp-rbf').fit(fit.points.map((p) => [p.u]), rec.ys);
  const at = model.predict(fit.points.map((p) => [p.u]));
  // The GP has a small jitter on its diagonal, so it smooths a little instead of passing exactly through each point:
  // within 1% of the range of the data (about 0.9 here, where the values run from 0.2 to 89).
  const tol = 0.01 * (Math.max(...rec.ys) - Math.min(...rec.ys));
  at.mean.forEach((m, i) => assert.ok(Math.abs(m - rec.ys[i]) < tol, `test ${i + 1}: ${m} vs ${rec.ys[i]}`));
  assert.ok(fit.std.every((s) => s > 0));
});

test('a random-search run refits to points only', () => {
  const fit = refitRun(runCampaign({ surrogate: 'random', acquisition: 'ei' }));
  assert.equal(fit.random, true);
  assert.equal(fit.mean, undefined);
  const svg = surrogateSvg({ ...fit, objective: 'x', clipId: 'c2' });
  assert.doesNotMatch(svg, /p-band|p-mean/);
});

test('strip: a numbered dot per test, stacked when close, a dashed line at the target', () => {
  const { svg, height } = stripSvg({ waters: [2, 25, 5, 18, 11.2, 11.0, 10.9], targetWater: 11 });
  assert.equal((svg.match(/class="p-strip-dot"/g) || []).length, 7);
  for (let i = 1; i <= 7; i++) assert.ok(svg.includes(`>${i}</text>`));
  assert.ok(svg.includes(`class="p-target" x1="${waterToX(11).toFixed(1)}"`));
  const cys = [...svg.matchAll(/class="p-strip-dot" cx="([\d.]+)" cy="([\d.]+)"/g)].map((m) => [+m[1], +m[2]]);
  for (let i = 0; i < cys.length; i++) for (let j = i + 1; j < cys.length; j++) {
    assert.ok(Math.abs(cys[i][0] - cys[j][0]) >= 15 || Math.abs(cys[i][1] - cys[j][1]) >= 18, 'dots overlap');
  }
  assert.ok(height > stripSvg({ waters: [2, 25], targetWater: 11 }).height, 'stacking makes the strip taller');
});
