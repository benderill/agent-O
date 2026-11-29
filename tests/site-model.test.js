// The Model page (model.html, step 3). Progress: docs/model-page-progress.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { posteriorSteps, posteriorGrid, uncertaintyMinimization, logLikelihoods } from '../src/site/posterior-steps.js';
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

test('M1: uncertainty minimization at ℓ 0.25, Matérn, no noise', () => {
  const d = (ml) => uncertaintyMinimization({ ml, y: ml.map(trueDeltaE) });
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
  const all = [m.sandboxSvg({}), m.sandboxSvg({ wide: true }), m.kernelPlotSvg(0.25), m.fitPanelSvg({ tests, lengthscale: 0.25 })];
  for (const html of all) {
    assert.match(html, /^<svg [^>]*role="img" aria-label="[^"]{20,}"/);
    assert.match(html, /<\/svg><p class="visually-hidden">[^<]{20,}<\/p>$/);
    assert.ok(!html.includes('NaN'));
  }
  assert.ok(m.kernelPlotSvg(0.25).includes('Matérn 5/2 (solid)') && m.kernelPlotSvg(0.25).includes('Gaussian (dashed)'));
  assert.equal(m.priorSamplesSvg, undefined, 'the prior-samples plot was removed (F4)');
});

test('M4: the sandbox state: add, move, remove, design, clear, undo, the 12-test limit, noise per position', async () => {
  const s = await import('../src/site/model-state.js');
  let r = s.add([], 12.04);
  assert.deepEqual(r.tests, [{ ml: 12, kind: 'added' }]);
  assert.equal(r.message, 'Added test 1 at 12.0 ml');
  assert.deepEqual(r.prev, []);
  r = s.add(r.tests, 40);
  assert.equal(r.tests[1].ml, 29, 'clamped to 29 ml');
  assert.equal(s.add(r.tests, 0).tests[2].ml, 0.1, 'clamped to 0.1 ml');
  let twelve = [];
  for (let i = 0; i < 12; i++) twelve = s.add(twelve, i + 1).tests;
  const full = s.add(twelve, 5);
  assert.equal(full.tests, twelve);
  assert.equal(full.message, '12 tests is the most. Remove one first.');
  assert.deepEqual(s.move(r.tests, 0, 12.1).tests[0], { ml: 12.1, kind: 'added' });
  assert.equal(s.move(r.tests, 0, 12.1).message, 'Moved test 1 to 12.1 ml');
  assert.equal(s.remove(r.tests, 1).message, 'Removed test 2');
  const d = s.replaceWith([1, 2, 3, 4], 'Sobol');
  assert.ok(d.tests.every((t) => t.kind === 'design') && d.message === 'Started with 4 Sobol tests');
  assert.deepEqual(s.clear().tests, []);
  assert.deepEqual(s.undo([{ ml: 3, kind: 'added' }]).tests, [{ ml: 3, kind: 'added' }]);
  assert.equal(s.undo(null), null);
  // Noise: a fixed draw per position, scaled by the sd; never below 0.
  assert.equal(s.measure(9, 0, 0), trueDeltaE(9));
  near(s.measure(9, 2, 2) - trueDeltaE(9), 2 * s.NOISE_DRAWS[2], 1e-12, 'scaled draw');
  assert.ok(s.measure(11, 0, 5) >= 0);
  assert.deepEqual(s.uncertaintyState(0.912, 5), { percent: 91, reached: true, line: 'Reached 90% with 5 tests' });
  assert.deepEqual(s.uncertaintyState(0.5, 3), { percent: 50, reached: false, line: 'tests used 3' });
  assert.equal(s.MAX_TESTS, 12);
});

test('M4: the page: hero, sandbox section, controls, live region, bridge, nav; no placeholders', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../model.html', import.meta.url), 'utf8');
  assert.ok(html.includes('<p class="step-label">Step 3</p>') && html.includes('<h1>Choose your model</h1>'));
  assert.ok(html.includes('A model starts with high-uncertainty, and as more tests are performed, uncertainty decreases.'));
  assert.equal((html.match(/<h1/g) || []).length, 1);
  assert.ok(html.includes('<h2 id="hSandbox">1 More tests, less uncertainty</h2>'));
  for (const t of ['aria-label="Start with 4 Sobol tests">Sobol<', 'aria-label="Start with 4 Latin hypercube tests">Latin hypercube<', 'aria-label="Start with 4 random tests">Random<', 'aria-label="Clear tests">Clear<', 'Or click the plot to add a test of your own.', 'Show true curve', 'Band: mean ± 2σ.']) assert.ok(html.includes(t), t);
  assert.ok(!/challenge/i.test(html), 'the challenge sentence is gone');
  assert.ok(html.includes('id="noiseSd" min="0" max="5" step="0.5" value="0"'));
  assert.ok(html.includes('id="modelStatus" aria-live="polite"'));
  assert.ok(!html.includes('Content to come') && !html.includes('placeholder'));
  assert.ok(html.includes('<a href="model.html" aria-current="page">Model</a>'));
  assert.ok(html.includes('The model knows where it is unsure.') && html.includes('So where should we test next? That is the job of the acquisition function.'));
  assert.ok(html.includes('<p id="nextStep">Next: <a href="acquisition.html">4 Choose your acquisition function</a></p>\n      <p><a href="./">Back to the main page</a></p>'));
});

test('M5: the code window is the Python file\'s posterior(), with badges in the flowchart\'s order', async () => {
  const { readFileSync } = await import('node:fs');
  const { POSTERIOR_CODE, codeHtml } = await import('../src/site/model-flow.js');
  const py = readFileSync(new URL('../downloads/gp_posterior.py', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const start = py.indexOf('def posterior(');
  const body = py.slice(start, py.indexOf('\n\n\nif __name__', start));
  const strip = (s) => s.split('\n').slice(1).join('\n');
  assert.equal(strip(POSTERIOR_CODE), strip(body), 'the body after the signature');
  assert.equal(POSTERIOR_CODE.split('\n')[0], body.split('\n')[0]);
  const html = codeHtml({ lengthscale: 0.4, noiseSd: 2 });
  assert.ok(html.startsWith('<span class="code-line">def posterior(u, y, x_star, l=0.40, noise_sd=2.0, verbose=True):'));
  const badges = [...html.matchAll(/aria-label="flowchart step (\d)">\d</g)].map((m) => Number(m[1]));
  assert.deepEqual(badges, [1, 2, 3, 4, 5, 6, 7], 'the badge of each block is the step in its own comment');
  for (const n of badges) assert.ok(html.includes(`# Step ${n}:`));
});

test('M5: the printed block and box 7: the worked example, before -> after adding 12 ml', async () => {
  const { printedBlock, flowchartSvg } = await import('../src/site/model-flow.js');
  const ml = [...EXAMPLE, 12];
  const p = printedBlock({ ml, y: ml.map(trueDeltaE), xStarMl: 9, lengthscale: 0.25, noiseSd: 0, kernel: 'matern52' });
  const want = posteriorSteps({ ml, y: ml.map(trueDeltaE), xStarMl: 9 });
  assert.equal(p.after.mu, want.mu);
  assert.ok(p.text.includes('w        = [0.031 -0.132 0.862 0.265]'));
  assert.ok(p.text.includes('        -> [0.012 -0.052 0.508 -0.185 0.711]'));
  assert.ok(p.text.includes('mu_hat   = -0.914  ->  -0.791'));
  assert.ok(p.text.includes('(mu, sd) = (5.58, 6.47)  ->  (3.23, 2.94)'));
  const flow = flowchartSvg({ newTest: { ml: 12, y: trueDeltaE(12) }, xStar: 9, mu: p.after.mu, sd: p.after.sd });
  assert.ok(flow.includes('>μ 3.23 · σ 2.94</text>'), 'box 7 shows the printed (mu, sd)');
  assert.ok(flow.includes('The last test added: 12.0 ml gives ΔE 1.24, so u and y each grow by one.'));
  assert.equal((flow.match(/class="fl-box/g) || []).length, 7);
  assert.ok(flow.includes('how close x* (9.0 ml) is to each test'));
  assert.equal(printedBlock({ ml: [1, 2], y: [3, 4], xStarMl: 9, lengthscale: 0.25, noiseSd: 0, kernel: 'matern52' }).text, 'Add tests to see the printed numbers');
});

test('M6: the length scale panels: too short at 0.05, the engine\'s choice at 0.0, too long at 0.9; example tests', async () => {
  const h = await import('../src/site/model-hyper.js');
  const lt = h.lengthTests([{ ml: 1, y: 50 }, { ml: 5, y: 10 }]);
  assert.ok(lt.example);
  assert.deepEqual(lt.tests.map((t) => t.ml), [0.4, 2.3, 6.8, 17.5, 12]);
  assert.equal(h.lengthTests([{ ml: 1, y: 50 }, { ml: 5, y: 10 }, { ml: 9, y: 3 }]).example, false);
  const panels = h.lengthPanels(lt.tests);
  const { best } = logLikelihoods({ ml: lt.tests.map((t) => t.ml), y: lt.tests.map((t) => t.y) });
  assert.deepEqual(panels.map((p) => p.lengthscale), [0.05, best, 0.9]);
  assert.equal(h.relText(panels[1].rel), 'log-likelihood 0.0');
  assert.ok(panels[0].rel <= 0 && panels[2].rel <= 0, 'the chosen ℓ scores best');
  assert.equal(h.relText(-2.44), 'log-likelihood −2.4');
});

test('M6: the noise panels use the five example tests with seeded readings (sd 4)', async () => {
  const h = await import('../src/site/model-hyper.js');
  const n = h.noisyExample();
  assert.deepEqual(n.map((t) => t.ml), [0.4, 2.3, 6.8, 17.5, 12]);
  assert.deepEqual(n, h.noisyExample(), 'seeded');
  near(n[2].y, 4.44, 0.005, 'reading at 6.8 ml');
  near(n[4].y, 1.46, 0.005, 'reading at 12 ml');
  const { fitPanelSvg } = await import('../src/site/model-figure.js');
  const ignored = posteriorGrid({ ml: n.map((t) => t.ml), y: n.map((t) => t.y), lengthscale: 0.25, noiseSd: 0 });
  const told = posteriorGrid({ ml: n.map((t) => t.ml), y: n.map((t) => t.y), lengthscale: 0.25, noiseSd: 4 });
  const at = (g, ml) => g.sd[GRID_U.findIndex(([u]) => u >= waterToU(ml))];
  assert.ok(at(told, 6.8) > 3 * at(ignored, 6.8), 'told: the band does not pinch at a reading');
  assert.ok(fitPanelSvg({ tests: n, lengthscale: 0.25, noiseSd: 4 }).includes('role="img"'));
});

test('M6: the page section: MathML kernels, headings, two Compare links', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../model.html', import.meta.url), 'utf8');
  for (const id of ['hHyper', 'hLength', 'hNoise']) assert.ok(html.includes(`id="${id}"`), id);
  assert.equal((html.match(/<math display="block" aria-label="/g) || []).length, 2);
  assert.ok(html.includes('Length scale defines how much each measurement impacts the overall model') && html.includes('Noise increases uncertainty'));
  assert.equal((html.match(/<a class="btn" href="lab\/dilution-compare.html">/g) || []).length, 2);
  assert.ok(html.includes('Try your own ℓ in Compare →') && html.includes('Try noise on and off in Compare →'));
});

test('M7: five questions, three options each, one correct at A, B, C, A, B; scoring; review links', async () => {
  const { QUESTIONS, check, score } = await import('../src/site/model-quiz.js');
  assert.equal(QUESTIONS.length, 5);
  assert.ok(QUESTIONS.every((q) => q.options.length === 3 && Number.isInteger(q.correct) && q.correct >= 0 && q.correct < 3));
  assert.deepEqual(QUESTIONS.map((q) => 'ABC'[q.correct]), ['A', 'B', 'C', 'A', 'B']);
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../model.html', import.meta.url), 'utf8');
  for (const q of QUESTIONS) assert.ok(html.includes(`id="${q.review.id}"`), `review target ${q.review.id} exists`);
  const right = check(QUESTIONS[0], 0);
  assert.ok(right.right && right.html.startsWith('<strong>Right.</strong>') && !right.html.includes('Review:'));
  const wrong = check(QUESTIONS[1], 0);
  assert.ok(!wrong.right && wrong.html.startsWith('<strong>Not quite.</strong>'));
  assert.ok(wrong.html.endsWith('<a href="#hNoise">Review: Noise increases uncertainty</a>'));
  assert.deepEqual(score({ q1: true, q2: false }), { checked: 2, right: 1, done: false, text: '' });
  assert.equal(score({ q1: true, q2: false, q3: true, q4: true, q5: false }).text, 'You got 3 of 5.');
  assert.ok(html.includes('<h2 id="hCheck">4 Check yourself</h2>'));
});

test('F1: captions: "It is stiff"; the pill text', async () => {
  const { lengthPanels, EXAMPLE_TESTS } = await import('../src/site/model-hyper.js');
  const long = lengthPanels(EXAMPLE_TESTS.map((ml) => ({ ml, y: trueDeltaE(ml) })))[2];
  assert.equal(`It ${long.text}.`, 'It is stiff: it misses the bends.');
  const { flowchartSvg } = await import('../src/site/model-flow.js');
  assert.ok(flowchartSvg({ xStar: 9 }).includes('A new test is added: u and y each grow by one'));
});

test('F3: the flowchart has six forward arrows and one return arrow into step 2, and says so in words', async () => {
  const { flowchartSvg, alignedLayout, evenLayout, FLOW } = await import('../src/site/model-flow.js');
  const svg = flowchartSvg({ xStar: 9, mu: 3.23, sd: 2.94 });
  assert.equal((svg.match(/<line class="fl-arrow"[^>]*marker-end="url\(#flHead\)"/g) || []).length, 6);
  assert.equal((svg.match(/<path class="fl-return"[^>]*marker-end="url\(#flHead\)"/g) || []).length, 1);
  assert.ok(svg.includes('<marker id="flHead"'), 'arrowheads drawn in the SVG');
  assert.ok(svg.includes('>add a test</text>') && svg.includes('A new test is added: u and y each grow by one'));
  const loop = 'Seven steps in order. After step 7, a new test sends you back to step 2.';
  assert.ok(svg.includes(`aria-label="${loop}"`) && svg.includes(`<desc>${loop} Step 1 leads to step 2.`));
  for (let i = 1; i <= 6; i++) assert.ok(svg.includes(`Step ${i} leads to step ${i + 1}.`));
  assert.match(svg, /<\/svg><p class="visually-hidden">Seven steps in order\. After step 7, a new test sends you back to step 2\./);
  // The return arrow ends at box 2's level.
  const ys = evenLayout().ys;
  assert.ok(svg.includes(`V${ys[1] + FLOW.BOX_H / 2} H`));
  // Aligned layout: boxes at the code blocks when they are far enough apart, else the even layout.
  const tops = [200, 300, 400, 480, 560, 660, 760];
  assert.deepEqual(alignedLayout(tops, 900).ys, tops);
  assert.deepEqual(alignedLayout([200, 230, 400, 480, 560, 660, 760], 900), evenLayout(), 'too close: even');
  assert.deepEqual(alignedLayout(tops, 700), evenLayout(), 'too short: even');
});

test('F4: section 3 opens with "The rule" and the similarity card side by side, then the length scale', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../model.html', import.meta.url), 'utf8');
  assert.ok(!html.includes('samplesFig') && !html.includes('Curves the model finds plausible'));
  const top = html.slice(html.indexOf('<div class="hyper-top">'), html.indexOf('<section class="hyper-sub" aria-labelledby="hLength">'));
  assert.deepEqual([...top.matchAll(/<h3 id="(\w+)">/g)].map((m) => m[1]), ['hRule', 'hSimilarity']);
  assert.ok(top.includes('<div class="init-fig" id="kernelFig"></div>'));
  const rule = top.slice(0, top.indexOf('aria-labelledby="hSimilarity"'));
  assert.equal((rule.match(/<math /g) || []).length, 2, 'The rule keeps both formulas');
  assert.ok(!rule.includes('kernelFig'));
});

test('G1: "Uncertainty minimization" replaces "Doubt removed" on the Model page; the number is unchanged', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../model.html', import.meta.url), 'utf8');
  assert.ok(html.includes('Uncertainty minimization <strong id="umPct">0%</strong>'));
  assert.ok(html.includes('role="meter" id="umBar" aria-label="Uncertainty minimization" aria-describedby="umWhat"'));
  assert.ok(html.includes('<p class="visually-hidden" id="umWhat">The share of the starting uncertainty that the tests have removed.</p>'));
  for (const f of ['../model.html', '../src/site/model-page.js', '../src/site/model-state.js', '../src/site/posterior-steps.js']) {
    assert.ok(!/doubt/i.test(readFileSync(new URL(f, import.meta.url), 'utf8')), `${f} still says doubt`);
  }
  const { uncertaintyMinimization } = await import('../src/site/posterior-steps.js');
  near(uncertaintyMinimization({ ml: [...EXAMPLE, 12], y: [...EXAMPLE, 12].map(trueDeltaE) }), 0.831, 0.001, 'the same number as before');
});

test('G3: one ℓ slider, under the similarity plot; the sandbox dashboard has no length scale control', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../model.html', import.meta.url), 'utf8');
  assert.equal((html.match(/id="lengthscale2"/g) || []).length, 1);
  assert.ok(!html.includes('id="lengthscale"') && !html.includes('lengthscaleVal"'), 'the sandbox slider and its output are gone');
  const card = html.slice(html.indexOf('aria-labelledby="hSimilarity"'), html.indexOf('</section>', html.indexOf('aria-labelledby="hSimilarity"')));
  assert.ok(card.indexOf('id="kernelFig"') < card.indexOf('id="lengthscale2"') && card.includes('id="letDataChoose"'), 'slider and button directly under the plot');
  const dash = html.slice(html.indexOf('<div class="init-card dash">'), html.indexOf('</section>\n      </div>', html.indexOf('<div class="init-card dash">')));
  assert.ok(!/type="range" id="lengthscale/.test(dash) && dash.includes('<a class="dash-ls" id="lsLink" href="#lengthscale2">'));
  assert.ok(!html.includes('hyper-controls'), 'no empty row left under the length scale panels');
});

test('the code window links to the notebook in Colab (not the .py download)', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../model.html', import.meta.url), 'utf8');
  assert.ok(html.includes('<a class="btn primary" href="https://colab.research.google.com/github/benderill/agent-O/blob/main/downloads/gp_posterior.ipynb" target="_blank" rel="noopener">Open in Colab<span class="ext" aria-label="(opens in a new tab)">↗</span></a>'));
  assert.ok(!html.includes('Full script: gp_posterior.py'));
  assert.ok(readFileSync(new URL('../downloads/gp_posterior.ipynb', import.meta.url), 'utf8').includes('"cells"'));
});
