// The Model page (model.html, step 3). Progress: docs/model-page-progress.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { posteriorSteps, posteriorGrid, doubtRemoved, logLikelihoods } from '../src/site/posterior-steps.js';
import { createGP, BASE_LENGTHSCALES } from '../src/surrogates/gp.js';
import { waterToU } from '../src/site/water-axis.js';
import { trueDeltaE, GRID_U } from '../src/site/method-figure.js';
import { sobolTests, fixedTests, lhsTests } from '../src/site/init-designs.js';
import { mulberry32, randn } from '../src/core/rng.js';

const EXAMPLE = [0.4, 2.3, 6.8, 17.5];
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const nearAll = (a, b, tol, msg) => { assert.equal(a.length, b.length, msg); a.forEach((v, i) => near(v, b[i], tol, `${msg}[${i}]`)); };

test('M1: posteriorSteps equals createGP predict to 1e-9 (2 to 8 tests, both kernels, noise 0 and 3)', () => {
  const rng = mulberry32(5);
  for (const kernel of ['matern52', 'rbf']) {
    const gp = createGP({ id: 't', label: 't', kernel });
    for (const noiseSd of [0, 3]) {
      for (let n = 2; n <= 8; n++) {
        const ml = Array.from({ length: n }, () => 0.1 + rng() * 28.9);
        const y = ml.map((w) => trueDeltaE(w) + noiseSd * randn(rng));
        const model = gp.fit(ml.map((w) => [waterToU(w)]), y, { noiseSd, lengthscale: 0.25 });
        for (const xStarMl of [0.3, 4, 9, 22]) {
          const want = model.predict([[waterToU(xStarMl)]]);
          const got = posteriorSteps({ ml, y, xStarMl, lengthscale: 0.25, noiseSd, kernel });
          near(got.mu, want.mean[0], 1e-9, `${kernel} noise ${noiseSd} n ${n} mu`);
          near(got.sd, want.std[0], 1e-9, `${kernel} noise ${noiseSd} n ${n} sd`);
        }
        const grid = posteriorGrid({ ml, y, lengthscale: 0.25, noiseSd, kernel });
        const want = model.predict(GRID_U);
        nearAll(grid.mean, want.mean, 1e-9, 'grid mean');
        nearAll(grid.sd, want.std, 1e-9, 'grid sd');
      }
    }
  }
});

test('M1: the worked example (four tests, x* = 9 ml, ℓ 0.25, Matérn) and after adding 12 ml', () => {
  const a = posteriorSteps({ ml: EXAMPLE, y: EXAMPLE.map(trueDeltaE), xStarMl: 9 });
  near(a.ym, 30.7, 0.05, 'ȳ');
  near(a.s, 27.5, 0.05, 's');
  nearAll(a.ks, [0.089, 0.371, 0.935, 0.697], 0.0005, 'k*');
  nearAll(a.w, [0.031, -0.132, 0.862, 0.265], 0.005, 'w');
  near(a.muHat, -0.914, 0.0005, 'μ̂');
  near(a.mu, 5.58, 0.05, 'μ');
  near(a.sd, 6.47, 0.05, 'σ');
  const ml = [...EXAMPLE, 12];
  near(trueDeltaE(12), 1.24, 0.005, 'y at 12 ml');
  const b = posteriorSteps({ ml, y: ml.map(trueDeltaE), xStarMl: 9 });
  near(b.ym, 24.8, 0.05, 'ȳ');
  near(b.s, 27.3, 0.05, 's');
  nearAll(b.w, [0.012, -0.052, 0.508, -0.185, 0.711], 0.005, 'w');
  near(b.muHat, -0.791, 0.0005, 'μ̂');
  near(b.mu, 3.23, 0.05, 'μ');
  near(b.sd, 2.94, 0.05, 'σ');
  // K is the old K with one new row and column.
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) assert.equal(b.K[i][j], a.K[i][j]);
});

test('M1: doubt removed at ℓ 0.25, Matérn, no noise', () => {
  const d = (ml) => doubtRemoved({ ml, y: ml.map(trueDeltaE) });
  near(d([...EXAMPLE, 12]), 0.83, 0.01, 'the five tests');
  near(d(sobolTests(4)), 0.78, 0.01, 'Sobol');
  near(d(fixedTests(4)), 0.70, 0.01, 'Fixed');
  near(d(lhsTests(4, 1)), 0.75, 0.01, 'Latin hypercube, seed 1');
  near(d([5, 10, 15, 20]), 0.59, 0.01, '5, 10, 15, 20 ml');
  assert.equal(d([5]), 0, 'one test: 0%');
  assert.equal(d([]), 0);
});

test('M1: the log-likelihood argmax is the ℓ createGP chooses', () => {
  const gp = createGP({ id: 't', label: 't', kernel: 'matern52' });
  for (const ml of [[...EXAMPLE, 12], EXAMPLE, sobolTests(5), [1, 3, 9, 27]]) {
    for (const noiseSd of [0, 2]) {
      const y = ml.map(trueDeltaE);
      const r = logLikelihoods({ ml, y, noiseSd });
      assert.deepEqual(r.rows.map((x) => x.lengthscale), BASE_LENGTHSCALES);
      assert.equal(r.best, gp.fit(ml.map((w) => [waterToU(w)]), y, { noiseSd }).lengthscale, `${ml} noise ${noiseSd}`);
    }
  }
});

test('M3: the sandbox plot: prior with 0 tests, prior and a marker with 1, fitted from 2; marker shapes; x*', async () => {
  const { sandboxSvg, xOf } = await import('../src/site/model-figure.js');
  const empty = sandboxSvg({});
  assert.ok(empty.includes('mean: no idea yet') && !empty.includes('class="mm-test"'));
  const one = sandboxSvg({ tests: [{ ml: 6.8, y: trueDeltaE(6.8), kind: 'added' }], hint: 'One test cannot show how much the values vary. Place one more.' });
  assert.ok(one.includes('mean: no idea yet') && (one.match(/class="mm-test"/g) || []).length === 1 && one.includes('Place one more.'));
  const tests = [{ ml: 2, y: trueDeltaE(2), kind: 'design' }, { ml: 12, y: trueDeltaE(12), kind: 'added' }];
  const model = posteriorGrid({ ml: [2, 12], y: tests.map((t) => t.y) });
  const two = sandboxSvg({ tests, model, xStar: 9, stats: { mu: 5, sd: 2 } });
  assert.ok(!two.includes('mean: no idea yet'));
  assert.ok(/data-kind="design"[^>]*><circle class="mm-design"/.test(two), 'design tests are circles');
  assert.ok(/data-kind="added"[^>]*><polygon class="mm-added"/.test(two), 'added tests are diamonds');
  assert.ok(two.includes('role="slider"') && two.includes('aria-valuenow="9.0"') && two.includes('x* = 9.0 ml: μ 5.0, σ 2.0'));
  // The same x function of ml for tests, x*, means and bands.
  assert.ok(two.includes(`x1="${xOf(9).toFixed(1)}" x2="${xOf(9).toFixed(1)}"`), 'x* line');
  assert.ok(two.includes(`cx="${xOf(2).toFixed(1)}"`), 'design test');
  const meanX = /<polyline class="if-mean" points="([^"]+)"/.exec(two)[1].split(' ').map((p) => Number(p.split(',')[0]));
  GRID_U.forEach(([u], i) => assert.equal(meanX[i], Number(xOf(Math.exp(u * Math.log(31)) - 1).toFixed(1))));
  assert.ok(!two.includes('mm-truth') && sandboxSvg({ tests, model, showTruth: true }).includes('class="mm-truth"'), 'the true curve only when asked');
});

test('M3: every Model page plot has role="img", an aria-label and a hidden text equivalent', async () => {
  const m = await import('../src/site/model-figure.js');
  const tests = EXAMPLE.map((ml) => ({ ml, y: trueDeltaE(ml) }));
  const all = [m.sandboxSvg({}), m.kernelPlotSvg(0.25), m.priorSamplesSvg(), m.fitPanelSvg({ tests, lengthscale: 0.25 })];
  for (const html of all) {
    assert.match(html, /^<svg [^>]*role="img" aria-label="[^"]{20,}"/);
    assert.match(html, /<\/svg><p class="visually-hidden">[^<]{20,}<\/p>$/);
    assert.ok(!html.includes('NaN'));
  }
  assert.ok(m.kernelPlotSvg(0.25).includes('Matérn 5/2 (solid)') && m.kernelPlotSvg(0.25).includes('Gaussian (dashed)'));
  assert.deepEqual(m.SAMPLE_LENGTHSCALES, [0.08, 0.25, 0.6]);
  assert.equal(m.priorSamplesSvg(), m.priorSamplesSvg(), 'seeded');
});
