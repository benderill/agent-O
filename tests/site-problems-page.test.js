// The Problems page (problems.html, steps 1 and 2): tabs, panel parts and their data. Progress:
// docs/problems-page-progress.md. The browser checks are in scripts/check-site.mjs (page "problems-define").
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { PROBLEMS } from '../src/site/site.js';
import { problemFromQuery } from '../src/site/problem-list.js';
import { tabsHtml, tabMeta, keyTarget } from '../src/site/problem-tabs.js';
import { headerHtml } from '../src/site/problem-panel.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('S1: three tabs from PROBLEMS with title, input count and status', () => {
  assert.deepEqual(PROBLEMS.map((p) => [p.title, tabMeta(p)]), [
    ['1D dilution problem', '1 input · Built'],
    ['Mixing materials', '1 input · Notebook'],
    ['10D optimization', '10 inputs · Notebook'],
  ]);
  const html = tabsHtml('mixing');
  assert.ok(html.startsWith('<div role="tablist" aria-label="Problems"'));
  assert.equal((html.match(/role="tab"/g) || []).length, 3);
  assert.ok(html.includes('id="tab-mixing" data-id="mixing" aria-selected="true" aria-controls="problemPanel" tabindex="0"'));
  assert.ok(html.includes('id="tab-dilution" data-id="dilution" aria-selected="false" aria-controls="problemPanel" tabindex="-1"'));
});

test('S1: ?problem= parsing (default dilution) and the tab keys', () => {
  assert.equal(problemFromQuery(''), 'dilution');
  assert.equal(problemFromQuery('?problem=tenD&step=define'), 'tenD');
  assert.equal(problemFromQuery('?problem=unknown'), 'dilution');
  assert.equal(keyTarget('ArrowRight', 2, 3), 0, 'wraps');
  assert.equal(keyTarget('ArrowLeft', 0, 3), 2);
  assert.equal(keyTarget('Home', 2, 3), 0);
  assert.equal(keyTarget('End', 0, 3), 2);
  assert.equal(keyTarget('a', 0, 3), null);
});

test('S1: the hero and the selected problem header', () => {
  const html = read('problems.html');
  const hero = html.slice(html.indexOf('<section class="hero problems-hero">'), html.indexOf('</section>'));
  assert.ok(hero.includes('<p class="step-label">Steps 1 and 2</p>') && hero.includes('<h1>Problems</h1>') && hero.includes('<p class="hero-line">Define your problem</p>'));
  assert.equal((html.match(/<h1/g) || []).length, 1, 'one h1');
  const h = headerHtml(PROBLEMS[0]);
  assert.ok(h.includes('<h2 id="problemTitle">1D dilution problem</h2>'));
  assert.ok(h.includes('<p class="problem-desc">Match a target shade by adding water to 1 ml of dye.</p>'));
});

test('S2: the vial strip: five vials (1, 3, 7, 15, 30 ml), labels, the target vial, colors from the lab, no NaN', async () => {
  const { vialStripSvg, STRIP_WATERS } = await import('../src/site/vial-strip.js');
  const { dilutionRGB, rgbCss } = await import('../src/problems/color-model.js');
  const svg = vialStripSvg();
  assert.deepEqual(STRIP_WATERS, [1, 3, 7, 15, 30]);
  assert.equal((svg.match(/class="vial-glass"/g) || []).length, 6, 'five vials and the target');
  const labels = [...svg.matchAll(/<text class="vial-label"[^>]*>([^<]+)<\/text>/g)].map((m) => m[1]);
  assert.deepEqual(labels, ['1 ml', '3 ml', '7 ml', '15 ml', '30 ml', 'target']);
  const fills = [...svg.matchAll(/class="vial-liquid"[^>]*fill="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(fills, [...STRIP_WATERS, 11].map((w) => rgbCss(dilutionRGB(w))));
  assert.ok(!svg.includes('NaN') && !svg.includes('undefined'));
  assert.ok(svg.includes('role="img"') && svg.includes('aria-label="Vials of 1 ml of dye with 1, 3, 7, 15 and 30 ml of water, and the target shade"'));
  // Fuller vials with more water; the target sits between 7 and 15 ml.
  const heights = [...svg.matchAll(/class="vial-liquid"[^>]*height="([\d.]+)"/g)].map((m) => Number(m[1]));
  for (let i = 1; i < 5; i++) assert.ok(heights[i] > heights[i - 1]);
  assert.ok(heights[5] > heights[2] && heights[5] < heights[3]);
  assert.ok(headerHtml(PROBLEMS[0]).includes('<svg class="vial-strip"'));
  assert.ok(!headerHtml(PROBLEMS[1]).includes('placeholder') && !headerHtml(PROBLEMS[1]).includes('vial-strip') && !headerHtml(PROBLEMS[1]).includes('<figure'));
});

test('S3: seven Define tiles and three Initialize tiles, with the values of the lab configuration', async () => {
  const { defineTiles, initTiles, tilesHtml, DEFAULT_NOISE } = await import('../src/site/problem-tiles.js');
  const { DILUTION_LAB } = await import('../src/lab/dilution/config.js');
  const { makeDilutionProblem, createDilutionLab } = await import('../src/lab/dilution/lab.js');
  const { NOISE_MAX } = await import('../src/lab/dilution/noise-controls.js');
  const d = defineTiles();
  assert.deepEqual(d.map((t) => [t.label, t.value, t.hint]), [
    ['Input', 'Water', 'ml, one number'],
    ['Lower bound', '0 ml', 'no water at all'],
    ['Upper bound', '30 ml', 'searched in full'],
    ['Measured', 'ΔE', 'color distance'],
    ['Objective', 'Minimize', 'lowest ΔE wins'],
    ['Budget', '10 tests', 'one vial each'],
    ['Noise', 'Off', 'optional, sd 0 to 3'],
  ]);
  // The same numbers as the lab's own defaults.
  const input = makeDilutionProblem().inputs[0];
  assert.equal(d[1].value, `${input.min} ml`);
  assert.equal(d[2].value, `${input.max} ml`);
  assert.equal(d[5].value, `${DILUTION_LAB.budget} tests`);
  assert.equal(createDilutionLab().settings.noise, DEFAULT_NOISE);
  assert.equal(NOISE_MAX, 3);
  // A different configuration changes the tiles (nothing is hard-coded).
  const other = defineTiles({ ...DILUTION_LAB, budget: 12 }, { min: 0.5, max: 18 });
  assert.deepEqual(other.slice(1, 3).map((t) => t.value).concat(other[5].value), ['0.5 ml', '18 ml', '12 tests']);
  const i = initTiles();
  assert.deepEqual(i.map((t) => [t.label, t.value, t.hint]), [
    ['Prior', 'Fixed', 'how first tests are picked'],
    ['First tests', '4', 'before the model steps in'],
    ['Earlier tests', 'None', 'each run starts fresh'],
  ]);
  assert.equal(i[1].value, String(DILUTION_LAB.startPoints.length));
  assert.equal((tilesHtml(d, '1 Define').match(/<li class="tile">/g) || []).length, 7);
  assert.equal((tilesHtml(i, '2 Initialize').match(/<li class="tile">/g) || []).length, 3);
});

test('S4: the Method figure in its prior state: deterministic, both axis titles, no data, no "next test", no spoiler', async () => {
  const { methodFigure, priorSamples, trueDeltaE, GRID_U, PRIOR } = await import('../src/site/method-figure.js');
  const { readCamera } = await import('../src/lab/dilution/lab.js');
  const { KERNELS } = await import('../src/surrogates/gp.js');
  const a = methodFigure({});
  assert.equal(a, methodFigure({}), 'the same string twice');
  assert.ok(a.startsWith('<svg class="method-svg"') && a.includes('role="img" aria-label="The model before any test:'));
  assert.ok(a.includes('ΔE (lower is better)') && a.includes('score (higher is better)'), 'both y axis titles');
  assert.equal((a.match(/>water \(ml, log scale\)</g) || []).length, 2, 'both x axis titles say log');
  assert.ok(a.includes('mean: no idea yet'));
  assert.ok(a.includes('Flat: no water amount looks better than another, so the first tests can go anywhere.'));
  assert.ok(!a.includes('<circle'), 'no data points');
  assert.ok(!/next test/i.test(a), 'no next test marker');
  for (const t of ['0', '1', '3', '10', '30']) assert.ok(a.includes(`text-anchor="middle">${t}</text>`), `x tick ${t}`);
  for (const t of ['0', '20', '40', '60', '80']) assert.ok(a.includes(`text-anchor="end">${t}</text>`), `y tick ${t}`);
  assert.ok(!a.includes('text-anchor="end">10</text>'), 'no old 0 to 40 ticks');
  // Spoiler off: nothing about the true curve or its minimum.
  for (const s of ['truth', 'true', 'minimum', '11 ml']) assert.ok(!a.includes(s), `spoiler off but found "${s}"`);
  const b = methodFigure({ showTruth: true });
  assert.ok(b.includes('class="mf-truth-line"') && b.includes('class="mf-truth-min"') && b.includes('true minimum, 11 ml'));
  // Three samples from the engine's Matérn 5/2 kernel with length scale 0.22, fixed seeds.
  assert.equal((a.match(/class="mf-sample /g) || []).length, 3);
  const s = priorSamples();
  assert.deepEqual(s, priorSamples());
  assert.equal(s.length, 3);
  assert.ok(s.every((c) => c.length === GRID_U.length && c.every(Number.isFinite)));
  assert.equal(PRIOR.lengthscale, 0.22);
  assert.equal(KERNELS.matern52(0, 0.22), 1);
  // The truth is the lab camera's color distance.
  for (const w of [1, 7, 11, 25]) assert.equal(trueDeltaE(w), readCamera(w).dE);
  assert.ok(!a.includes('NaN'));
});

test('S4: the figure can later take tests and the engine\'s model (posterior and the real EI score)', async () => {
  const { methodFigure, GRID_U } = await import('../src/site/method-figure.js');
  const { Optimizer } = await import('../src/optimizer.js');
  const { makeDilutionProblem } = await import('../src/lab/dilution/lab.js');
  const problem = makeDilutionProblem({ bounds: [[0, 30]] });
  const tests = [2, 25, 5, 18].map((w) => ({ x: [w], y: problem.evaluate([w]) }));
  const opt = new Optimizer({ problem, surrogate: 'gp-matern', acquisition: 'ei', initData: tests });
  const a = opt.analyze(GRID_U);
  const svg = methodFigure({ tests, model: { mean: a.mean, sd: a.std, score: a.score } });
  assert.equal((svg.match(/class="mf-test"/g) || []).length, 4);
  assert.match(svg, /next test, [\d.]+ ml/);
  assert.throws(() => methodFigure({ tests }), /pass the fitted model/);
});

test('S4: the Method section: chips from the registries and the note', async () => {
  const { methodHtml } = await import('../src/site/problem-panel.js');
  const html = methodHtml();
  for (const c of ['Model: Gaussian process (Matérn 5/2)', 'Acquisition: expected improvement', 'Tests so far: 0']) assert.ok(html.includes(c), c);
  assert.ok(html.includes('<input type="checkbox" id="spoiler"> Reveal the true curve (spoiler)'));
  assert.ok(html.includes('Illustrative. With no tests the model has no data, so it has no preference.'));
});

test('S5: a notebook problem shows its header, the Colab section and the page-end links; no Define row, figure or lab button', async () => {
  const { panelHtml } = await import('../src/site/problem-panel.js');
  const nb = PROBLEMS.filter((x) => x.status === 'notebook');
  assert.deepEqual(nb.map((p) => p.id), ['mixing', 'tenD']);
  for (const p of nb) {
    const html = panelHtml(p);
    assert.ok(html.includes(`<h2 id="problemTitle">${p.title}</h2>`) && html.includes(`<p class="problem-desc">${p.description}</p>`));
    assert.ok(html.includes('<section class="nb-section"') && html.includes('id="nextStep"') && html.includes('Back to the main page'));
    assert.ok(!html.includes('To come') && !/Planned/i.test(html) && !html.includes('placeholder'));
    assert.ok(!html.includes('<li class="tile">') && !html.includes('method-svg') && !html.includes('Open the lab'));
  }
  const built = panelHtml(PROBLEMS[0]);
  assert.ok(built.includes('<a class="btn primary" href="lab/dilution.html">Open the lab</a>'));
  assert.ok(!built.includes('nb-section'));
});

test('Notebooks: Mixing materials and 10D get a "Run it in Colab" section; the built problem does not', async () => {
  const { panelHtml, notebookHtml } = await import('../src/site/problem-panel.js');
  const want = { mixing: ['color_mixing_fading.ipynb', 'Run it in Colab: two dyes that fade', 4], tenD: ['color_mixing_template.ipynb', 'Run it in Colab: a template for many inputs', 3] };
  for (const [id, [file, heading, nFig]] of Object.entries(want)) {
    const p = PROBLEMS.find((x) => x.id === id);
    assert.equal(p.status, 'notebook');
    assert.equal(p.notebook.file, file);
    const html = panelHtml(p);
    assert.ok(html.includes(`<section class="nb-section" aria-labelledby="hNotebook-${id}">`) && html.includes(`<h3 id="hNotebook-${id}">${heading}</h3>`));
    assert.ok(html.includes(`<a class="btn primary" href="https://colab.research.google.com/github/benderill/agent-O/blob/main/downloads/${file}" target="_blank" rel="noopener">Open in Colab<span class="ext" aria-label="(opens in a new tab)">↗</span></a>`));
    assert.ok(html.includes(`<a class="btn" href="downloads/${file}" download>Download notebook</a>`));
    assert.ok(read(`downloads/${file}`).includes('"cells"'), `${file} exists and is a notebook`);
    assert.equal(p.notebook.figures.length, nFig);
    assert.equal((html.match(/<figure><img /g) || []).length, nFig);
    for (const f of p.notebook.figures) {
      assert.ok(f.alt.trim().length > 0 && f.caption.trim().length > 0, `${f.src} has alt text and a caption`);
      assert.ok(html.includes(`<img src="${f.src}" alt="`) && html.includes('loading="lazy"'));
      assert.ok(existsSync(new URL(`../${f.src}`, import.meta.url)), `${f.src} exists`);
    }
    assert.equal(p.notebook.paragraphs.length, 2);
    assert.ok(p.notebook.note.length > 0 && html.includes('<p class="nb-note">'));
  }
  assert.equal(notebookHtml(PROBLEMS[0]), '');
  assert.ok(!panelHtml(PROBLEMS[0]).includes('nb-section'));
});

test('S5: the Next line follows ?step=; both step headings exist for the built problem', async () => {
  const { panelHtml, linksHtml, STEP_TARGETS } = await import('../src/site/problem-panel.js');
  assert.ok(linksHtml(PROBLEMS[0], null).includes('Next: <a href="initialize.html">2 Initialize</a>'));
  assert.ok(linksHtml(PROBLEMS[0], 'define').includes('Next: <a href="initialize.html">2 Initialize</a>'));
  assert.ok(linksHtml(PROBLEMS[0], 'initialize').includes('Next: <a href="model.html">3 Choose your model</a>'));
  const html = panelHtml(PROBLEMS[0], 'define');
  for (const t of Object.values(STEP_TARGETS)) assert.ok(html.includes(`<h3 id="${t.id}">`));
});

test('S6: design.html still lists the problems with the shared list and links the built one to its lab', async () => {
  const { listHtml } = await import('../src/site/problem-list.js');
  const page = read('src/site/design-page.js');
  assert.ok(page.includes('mountProblemList(') && page.includes("{ mode: 'open' })"));
  const html = listHtml('open');
  assert.equal((html.match(/class="problem-item"/g) || []).length, 3);
  assert.ok(html.includes('href="lab/dilution.html"'));
  assert.ok(read('design.html').includes('src="src/site/design-page.js"'));
});

test('A1: every Problems panel ends with the page-end nav: Next, then Back to the main page', async () => {
  const { panelHtml } = await import('../src/site/problem-panel.js');
  for (const p of PROBLEMS) {
    for (const step of [null, 'define', 'initialize']) {
      const html = panelHtml(p, step);
      const nav = html.slice(html.indexOf('<nav class="page-end" aria-label="Next step">'));
      assert.ok(nav.length < html.length, `${p.id} ${step}: page-end nav`);
      assert.match(nav, /<p id="nextStep">Next: [^\n]*<\/p>\s*<p><a href="\.\/">Back to the main page<\/a><\/p>/, `${p.id} ${step}`);
    }
  }
});

test('A2: the mean label has a white halo and stays inside the plot', async () => {
  const { methodFigure } = await import('../src/site/method-figure.js');
  const m = /<text class="mf-mean-label" x="([\d.]+)"[^>]*paint-order="stroke" stroke="#ffffff" stroke-width="4"[^>]*>mean: no idea yet<\/text>/.exec(methodFigure({}));
  assert.ok(m, 'halo attributes');
  assert.ok(Number(m[1]) <= 764 - 4, 'anchored inside the right edge of the plot');
});

test('A3: the Method figure\'s ΔE axis runs 0 to 80; prior mean 40, sd 15; the spoiler is clipped, not clamped', async () => {
  const { methodFigure, PRIOR, DE_MAX, DE_TICKS, trueDeltaE, priorSamples } = await import('../src/site/method-figure.js');
  assert.equal(DE_MAX, 80);
  assert.deepEqual(DE_TICKS, [0, 20, 40, 60, 80]);
  assert.deepEqual([PRIOR.mean, PRIOR.sd, PRIOR.seeds], [40, 15, [11, 23, 37]]);
  assert.ok(trueDeltaE(0.1) > 80, 'the real ΔE at 0.1 ml is above the axis');
  const a = methodFigure({});
  // The mean line sits at 40: halfway between the plot's top (y 30) and bottom (y 178).
  const mean = /<polyline class="mf-mean" points="([^"]+)"/.exec(a)[1].split(' ').map((p) => Number(p.split(',')[1]));
  assert.ok(mean.every((y) => y === 104), `mean at y=104 (${mean[0]})`);
  // The band runs from 10 to 70.
  const band = /<polygon class="mf-band" points="([^"]+)"/.exec(a)[1].split(' ').map((p) => Number(p.split(',')[1]));
  assert.deepEqual([Math.min(...band), Math.max(...band)], [178 - (70 / 80) * 148, 178 - (10 / 80) * 148].map((v) => Number(v.toFixed(1))));
  const s = priorSamples();
  assert.ok(s.flat().some((v) => v > 55) && s.flat().some((v) => v < 25), 'the samples spread around 40');
  const b = methodFigure({ showTruth: true });
  const truth = /<polyline class="mf-truth-line" clip-path="url\(#mfPlot\)" points="([^"]+)"/.exec(b)[1].split(' ').map((p) => Number(p.split(',')[1]));
  assert.ok(Math.min(...truth) < 30, 'above 80 the true curve leaves the plot (clipped), it is not held at the top edge');
});

test('C3: the Method figure uses the shared water axis and ticks; the log note shows once under it', async () => {
  const { methodFigure } = await import('../src/site/method-figure.js');
  const { methodHtml } = await import('../src/site/problem-panel.js');
  const { WATER_TICKS, waterToU, LOG_AXIS_NOTE } = await import('../src/site/water-axis.js');
  const a = methodFigure({});
  const xt = [...a.matchAll(/<text class="mf-tick" x="[\d.]+" y="[\d.]+" text-anchor="middle">([\d.]+)<\/text>/g)].map((m) => Number(m[1]));
  assert.deepEqual(xt, [...WATER_TICKS, ...WATER_TICKS], 'both panels');
  assert.ok(!a.includes('log scale as in the lab'));
  const b = methodFigure({ showTruth: true });
  const cx = Number(/<circle class="mf-truth-min" cx="([\d.]+)"/.exec(b)[1]);
  assert.ok(Math.abs(cx - (62 + waterToU(11) * (764 - 62))) < 0.06, 'the true minimum sits at 11 ml on the shared axis');
  const html = methodHtml();
  assert.equal(html.split(LOG_AXIS_NOTE).length - 1, 1);
  const src = readFileSync(new URL('../src/site/method-figure.js', import.meta.url), 'utf8');
  assert.ok(!/Math\.log\(1 \+/.test(src), 'no private log mapping');
});
