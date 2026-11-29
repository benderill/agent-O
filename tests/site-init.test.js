// The Initialize page (initialize.html): designs, figures, state. Progress: docs/initialize-page-progress.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fixedTests, randomTests, lhsTests, sobolTests, largestGap, firstSeed, designs, BOUNDS, FIXED_EXTENDED } from '../src/site/init-designs.js';
import { waterToU } from '../src/site/water-axis.js';
import { DILUTION_LAB } from '../src/lab/dilution/config.js';

const inside = (ws) => ws.every((w) => w >= 0.1 && w <= 29 && Number.isFinite(w));

test('B1: Fixed is the lab\'s start for 4 and the first n of 2, 25, 5, 18, 10, 1 otherwise', () => {
  assert.deepEqual(fixedTests(4), [...DILUTION_LAB.fixedStart]);
  assert.deepEqual(fixedTests(4), [2, 25, 5, 18]);
  assert.deepEqual(FIXED_EXTENDED, [2, 25, 5, 18, 10, 1]);
  assert.deepEqual(fixedTests(2), [2, 25]);
  assert.deepEqual(fixedTests(6), [2, 25, 5, 18, 10, 1]);
  assert.deepEqual(BOUNDS, [0.1, 29]);
});

test('B1: Random and Latin hypercube are deterministic for a seed, and differ between seeds', () => {
  for (const f of [randomTests, lhsTests]) {
    assert.deepEqual(f(4, 7), f(4, 7));
    assert.notDeepEqual(f(4, 7), f(4, 8));
    for (let n = 2; n <= 6; n++) for (let s = 1; s <= 30; s++) assert.ok(inside(f(n, s)) && f(n, s).length === n);
  }
});

test('B1: Latin hypercube has exactly one test per slice; Sobol is evenly spaced', () => {
  for (let n = 2; n <= 6; n++) {
    for (let s = 1; s <= 50; s++) {
      const slices = lhsTests(n, s).map((w) => Math.min(n - 1, Math.floor(waterToU(w) * n))).sort();
      assert.deepEqual(slices, Array.from({ length: n }, (_, i) => i), `n=${n} seed=${s}`);
    }
    const us = sobolTests(n).map(waterToU);
    for (let i = 0; i < n; i++) assert.ok(Math.abs(us[i] - (i + 0.4) / n) < 1e-9 || sobolTests(n)[i] === 0.1, `sobol ${n} ${i}`);
    assert.ok(inside(sobolTests(n)));
  }
});

test('B1: the first seed shows a gap for Random and none for Latin hypercube; the search is deterministic', () => {
  const s = firstSeed(4);
  assert.equal(s, firstSeed(4));
  assert.ok(s >= 1 && s <= 200);
  assert.ok(largestGap(randomTests(4, s)) > 0.42, `random gap ${largestGap(randomTests(4, s))}`);
  assert.ok(largestGap(lhsTests(4, s)) < 0.34, `lhs gap ${largestGap(lhsTests(4, s))}`);
  for (let t = 1; t < s; t++) assert.ok(!(largestGap(randomTests(4, t)) > 0.42 && largestGap(lhsTests(4, t)) < 0.34), `seed ${t} would qualify first`);
  assert.equal(largestGap([]), 1);
  assert.ok(Math.abs(largestGap([uToMlHalf()]) - 0.5) < 1e-9);
  assert.deepEqual(Object.keys(designs(4, s)), ['fixed', 'random', 'lhs', 'sobol']);
});

function uToMlHalf() {
  return Math.exp(0.5 * Math.log(31)) - 1; // 0.5 on the unit axis
}

test('B2: the prior panel has no data points; both axis titles; rotated y title; x ticks are WATER_TICKS', async () => {
  const { modelPanelSvg } = await import('../src/site/init-figure.js');
  const { WATER_TICKS, WATER_AXIS_TITLE } = await import('../src/site/water-axis.js');
  const svg = modelPanelSvg({ strip: 'click' });
  assert.ok(!svg.includes('class="if-test"') && !svg.includes('class="if-pick"'), 'no data points');
  assert.ok(svg.includes('mean: no idea yet') && svg.includes('Click here to place a test'));
  assert.ok(svg.includes(`>${WATER_AXIS_TITLE}</text>`) && svg.includes('>ΔE (lower is better)</text>'));
  assert.match(svg, /transform="rotate\(-90 [\d.]+ [\d.]+\)">ΔE \(lower is better\)/);
  const xt = [...svg.matchAll(/<text class="if-tick" x="[\d.]+" y="[\d.]+" text-anchor="middle">([\d.]+)<\/text>/g)].map((m) => Number(m[1]));
  assert.deepEqual(xt, [...WATER_TICKS]);
  const yt = [...svg.matchAll(/<text class="if-tick" x="[\d.]+" y="[\d.]+" text-anchor="end">([\d.]+)<\/text>/g)].map((m) => Number(m[1]));
  assert.deepEqual(yt, [0, 20, 40, 60, 80]);
  assert.equal(svg, modelPanelSvg({ strip: 'click' }), 'deterministic');
});

test('B2: with picks the drawn mean is the createGP prediction at the grid (Matérn 5/2, length scale 0.25)', async () => {
  const { modelPanelSvg, fitModel, LENGTHSCALE } = await import('../src/site/init-figure.js');
  const { createGP } = await import('../src/surrogates/gp.js');
  const { GRID_U, trueDeltaE } = await import('../src/site/method-figure.js');
  const picks = [1.5, 8.4, 20];
  const gp = createGP({ id: 't', label: 't', kernel: 'matern52' }).fit(picks.map((w) => [waterToU(w)]), picks.map(trueDeltaE), { lengthscale: 0.25 });
  const want = gp.predict(GRID_U);
  const got = fitModel(picks);
  assert.equal(LENGTHSCALE, 0.25);
  assert.deepEqual(got.mean, want.mean);
  assert.deepEqual(got.sd, want.std);
  const svg = modelPanelSvg({ picks, fitted: true, strip: 'picks' });
  const ys = /<polyline class="if-mean" points="([^"]+)"/.exec(svg)[1].split(' ').map((p) => Number(p.split(',')[1]));
  const py = (de) => 196 - (Math.max(0, Math.min(80, de)) / 80) * 182;
  ys.forEach((y, i) => assert.equal(y, Number(py(want.mean[i]).toFixed(1))));
  assert.equal((svg.match(/class="if-test"/g) || []).length, 3);
  assert.equal((svg.match(/class="if-pick"/g) || []).length, 3);
  assert.equal(fitModel([5]), null, 'one test: no model yet, as in the engine');
  assert.ok(modelPanelSvg({ picks: [5], fitted: true }).includes('mean: no idea yet'));
});

test('B2: the student overlay adds orange elements only and changes nothing else', async () => {
  const { strategyPlotSvg } = await import('../src/site/init-figure.js');
  const base = strategyPlotSvg({ waters: [2, 25, 5, 18], name: 'Fixed' });
  const over = strategyPlotSvg({ waters: [2, 25, 5, 18], name: 'Fixed', student: [1, 9, 12] });
  assert.ok(!base.includes('if-student'));
  assert.equal((over.match(/<g class="if-student">/g) || []).length, 1);
  assert.ok(over.includes('class="if-st-band"') && over.includes('class="if-st-mean"') && (over.match(/class="if-st-test"/g) || []).length === 3);
  const strip = (s) => s.replace(/<g class="if-student">[\s\S]*?<\/g>/, '').replace(/ aria-label="[^"]*"/, '');
  assert.equal(strip(over), strip(base));
  const sliced = strategyPlotSvg({ waters: [2, 25, 5, 18], slices: 4 });
  assert.equal((sliced.match(/class="if-slice"/g) || []).length, 3, 'N - 1 slice lines');
});

test('B3: site wiring: SITE_PAGES, the Initialize step, the main page card, Next lines, Back to the main page', async () => {
  const { SITE_PAGES, STEPS } = await import('../src/site/site.js');
  const { nextStepHtml } = await import('../src/site/step-nav.js');
  const { readFileSync } = await import('node:fs');
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  assert.ok(SITE_PAGES.includes('initialize.html'));
  assert.equal(STEPS[1].href, 'initialize.html');
  assert.ok(read('index.html').includes('<a href="initialize.html">Initialize</a>'));
  assert.equal(nextStepHtml(1), 'Next: <a href="initialize.html">2 Initialize</a>');
  const html = read('initialize.html');
  assert.ok(html.includes('<p class="step-label">Step 2</p>') && html.includes('<h1>Initialize</h1>') && html.includes('<p class="hero-line">Choose how the first tests are picked.</p>'));
  assert.equal((html.match(/<h1/g) || []).length, 1);
  assert.ok(html.includes(`<p id="nextStep">${nextStepHtml(2)}</p>\n      <p><a href="./">Back to the main page</a></p>`));
  assert.ok(html.includes('<a class="btn primary" href="lab/dilution.html">Open the lab</a>'));
  assert.ok(html.includes('<h2 id="hChoices">Your choices</h2><span class="row-sub">1D dilution problem</span>'));
});

test('B4: placing, moving, removing; clamped to 0.1 to 29 ml; at most N; numbered in click order', async () => {
  const { place, move, remove, limit, reset } = await import('../src/site/init-state.js');
  let s = place([], waterToU(8.4), 4);
  assert.deepEqual(s, { picks: [8.4], message: 'Placed test 1 at 8.4 ml' });
  s = place(s.picks, 0, 4);
  assert.deepEqual(s.picks, [8.4, 0.1], 'clamped to the pipette minimum');
  s = place(s.picks, 1, 4);
  assert.deepEqual(s.picks, [8.4, 0.1, 29], 'clamped to the vial');
  s = place(s.picks, waterToU(2), 4);
  assert.equal(s.message, 'Placed test 4 at 2 ml');
  const full = place(s.picks, 0.5, 4);
  assert.equal(full.picks, s.picks, 'the fifth click is ignored');
  assert.equal(full.message, '');
  assert.equal(place([], 1.2, 4).message, '', 'outside the axis');
  let m = move(s.picks, 1, '5.04', 4);
  assert.deepEqual([m.picks, m.message], [[8.4, 5, 29, 2], 'Moved test 2 to 5 ml']);
  assert.deepEqual(move(m.picks, 0, '40', 4).picks[0], 29);
  assert.equal(move(m.picks, 0, 'abc', 4).message, '');
  assert.deepEqual(move([3], 3, '12', 4), { picks: [3, 12], message: 'Placed test 2 at 12 ml' }, 'an empty slot adds the next test');
  const r = remove(m.picks, 2);
  assert.deepEqual([r.picks, r.message], [[8.4, 5, 2], 'Removed test 3']);
  assert.equal(remove(r.picks, 9).message, '');
  assert.deepEqual(limit([1, 2, 3, 4, 5], 3).picks, [1, 2, 3]);
  assert.equal(limit([1, 2], 3).message, '');
  assert.deepEqual(reset().picks, []);
});

test('B5: four strategy cards with tags, descriptions, plots, advantages; the student overlay is the same on all four', async () => {
  const { cardsHtml, STRATEGIES } = await import('../src/site/init-strategies.js');
  const { fixedTests } = await import('../src/site/init-designs.js');
  const html = cardsHtml(4, 1);
  assert.deepEqual([...html.matchAll(/<h3 id="h-\w+">([^<]+)<\/h3>/g)].map((m) => m[1]), ['Fixed', 'Random', 'Latin hypercube', 'Sobol']);
  for (const t of ['>BUILT<', '>TO ADD<', '>BEST FOR MANY INPUTS<', '>PLANNED<']) assert.ok(html.includes(t), t);
  assert.ok(html.includes('The same four tests every time.') && html.includes('4 equal slices of the axis (dashed lines), one random test in each.'));
  assert.equal((html.match(/<strong>Advantage:<\/strong>/g) || []).length, 4);
  assert.equal((html.match(/<strong>Disadvantage:<\/strong>/g) || []).length, 2, 'Fixed and Random only');
  assert.equal((html.match(/class="if-slice"/g) || []).length, 6, 'Latin hypercube and Sobol: 3 lines each');
  assert.ok(!html.includes('if-student'));
  const over = cardsHtml(4, 1, [1, 9, 20]);
  const groups = [...over.matchAll(/<g class="if-student">[\s\S]*?<\/g>/g)].map((m) => m[0]);
  assert.equal(groups.length, 4);
  assert.ok(groups.every((g) => g === groups[0]), 'the same overlay on every card');
  // The strategies' own models do not change when the student picks; Fixed never changes with the seed.
  const strip = (s) => s.replace(/<g class="if-student">[\s\S]*?<\/g>/g, '').replace(/ aria-label="[^"]*"/g, '');
  assert.equal(strip(over), strip(html));
  const fixedCard = (s) => /<article class="strategy-card" data-strategy="fixed"[\s\S]*?<\/article>/.exec(s)[0];
  assert.equal(fixedCard(cardsHtml(4, 1)), fixedCard(cardsHtml(4, 9)));
  assert.notEqual(cardsHtml(4, 1), cardsHtml(4, 2));
  assert.ok(cardsHtml(6, 1).includes('The same six tests every time.'));
  assert.equal(STRATEGIES.length, 4);
  assert.deepEqual(fixedTests(4), [2, 25, 5, 18]);
});

test('B6: Best practice band: four tiles, "Many inputs?" marked, "How many?" from the lab budget', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../initialize.html', import.meta.url), 'utf8');
  const band = html.slice(html.indexOf('<section class="practice-band"'), html.indexOf('</section>', html.indexOf('<section class="practice-band"')));
  assert.ok(band.includes('>Best practice</h2>'));
  assert.deepEqual([...band.matchAll(/<h3>([^<]+)<\/h3>/g)].map((m) => m[1]), ['Know little about the process?', 'Many inputs?', 'Comparing methods?', 'How many?']);
  assert.ok(band.includes('<li class="practice-tile many"><h3>Many inputs?</h3>'));
  const src = readFileSync(new URL('../src/site/initialize-page.js', import.meta.url), 'utf8');
  assert.ok(src.includes('Here: ${n} of ${budget}, which leaves ${budget - n} for the model.') && src.includes('budget = DILUTION_LAB.budget'));
});
