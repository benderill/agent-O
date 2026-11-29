// P7: the acquisition page's live figure (src/site/acq-figure.js) and its formulas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeFigure, sentences, START_WATERS, FUNCTIONS, testAt, problem } from '../src/site/acq-figure.js';
import { Optimizer } from '../src/optimizer.js';
import { fromUnit } from '../src/core/space.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const start = () => START_WATERS.map(testAt);

/** The optimizer's next point with the same surrogate, function and data. */
function optimizerPick(data, id, { xi = 0.01, kappa = 2 } = {}) {
  const opt = new Optimizer({ problem, surrogate: 'gp-matern', acquisition: id, params: id === 'ucb' ? { kappa } : { xi }, initData: data.map((d) => ({ x: d.x, y: d.y })) });
  return fromUnit(problem, opt.propose().u)[0];
}

test('the figure picks the same next tests as the optimizer (same data, same functions)', () => {
  const settings = [{ xi: 0, kappa: 0 }, { xi: 0.01, kappa: 2 }, { xi: 0.2, kappa: 1 }, { xi: 0.5, kappa: 4 }];
  let data = start();
  for (let round = 0; round < 3; round++) {
    for (const s of settings) {
      const fig = computeFigure(data, s);
      for (const id of FUNCTIONS) assert.equal(fig.picks[id].x, optimizerPick(data, id, s), `${id} ${JSON.stringify(s)} after ${data.length} tests`);
    }
    // "Run the next test" with each function in turn: the figure adds the true value and refits.
    data = [...data, testAt(computeFigure(data).picks[FUNCTIONS[round]].x)];
  }
  assert.equal(data.length, 7);
});

test('the figure calls the repo\'s GP and acquisition code and does not copy a formula', () => {
  const src = read('src/site/acq-figure.js');
  assert.match(src, /from '\.\.\/surrogates\/index\.js'/);
  assert.match(src, /from '\.\.\/acquisition\/index\.js'/);
  assert.match(src, /getAcquisition\(id\)\.score\(/);
  for (const bad of ['normalCdf', 'normalPdf', 'erf', 'Math.exp']) assert.ok(!src.includes(bad), `acq-figure.js should not compute ${bad}`);
  // No piece of a score: the EI/PI numerator y* − μ − ξ, or μ ± κσ.
  assert.ok(!/best\s*-\s*[\w.]*mean[^;\n]*xi/.test(src), 'no y* − μ − ξ');
  assert.ok(!/kappa\s*\*\s*[\w.]*(sd|std)/.test(src), 'no κσ');
  for (const p of ['src/site/acquisition-page.js']) assert.ok(!/normalCdf|normalPdf|Math\.exp/.test(read(p)), p);
});

test('a larger ξ moves the EI and PI picks toward uncertain settings; a larger κ does the same for UCB', () => {
  const data = start();
  for (const id of ['ei', 'pi']) {
    const sds = [0, 0.1, 0.2, 0.3, 0.5].map((xi) => computeFigure(data, { xi }).picks[id].sd);
    for (let i = 1; i < sds.length; i++) assert.ok(sds[i] >= sds[i - 1] - 1e-9, `${id}: σ at the pick ${sds}`);
    assert.ok(sds.at(-1) > sds[0], `${id} should move`);
  }
  const ucb = [0, 1, 2, 4].map((kappa) => computeFigure(data, { kappa }).picks.ucb.sd);
  for (let i = 1; i < ucb.length; i++) assert.ok(ucb[i] >= ucb[i - 1] - 1e-9, `ucb: ${ucb}`);
  // With ξ = 0.01 and κ = 2 after the four starting tests: EI at 10.8 ml, PI at 16.7 ml, UCB at 10.0 ml.
  const fig = computeFigure(data, { xi: 0.01, kappa: 2 });
  assert.deepEqual(FUNCTIONS.map((id) => fig.picks[id].x.toFixed(1)), ['10.8', '16.7', '10.0']);
  const s = sentences(fig);
  assert.match(s.ei, /^EI picks 10\.8 ml: /);
  assert.match(s.pi, /^PI picks 16\.7 ml: the model gives it a \d+% chance of beating the best so far/);
  assert.match(s.ucb, /^UCB picks 10\.0 ml: the optimistic value μ − κσ = /);
});

test('the page: MathML with spoken labels and plain-text lines, the exact definitions, links', () => {
  const html = read('acquisition.html');
  assert.ok(html.includes('<h1>Choose your acquisition function</h1>') && html.includes('<p class="step-label">Step 4</p>'));
  const maths = [...html.matchAll(/<math display="block" aria-label="([^"]+)">/g)];
  assert.equal(maths.length, 5, 'x_next, z, EI, PI, UCB');
  for (const line of ['x_next = argmax α(x)', 'z(x) = (y* − μ(x) − ξ) / σ(x)', 'EI(x) = (y* − μ(x) − ξ)·Φ(z(x)) + σ(x)·φ(z(x))', 'PI(x) = Φ(z(x))', 'UCB(x) = −μ(x) + κ·σ(x)']) {
    assert.ok(html.includes(`<p class="formula-text"><code>${line}</code></p>`), line);
  }
  assert.ok(html.includes('μ(<i>x</i>) − κσ(<i>x</i>)'), 'UCB as the smallest lower confidence bound');
  assert.ok(html.includes('ξ is in units of the spread (standard deviation) of the measured values'));
  for (const [href, text] of [['lab/dilution.html', 'See it in the lab'], ['lab/dilution-compare.html', 'Compare them'], ['lessons/surrogate-acquisition.html', 'Older lesson'], ['design.html', '5 Design']]) {
    assert.ok(html.includes(`<a href="${href}">${text}</a>`), text);
  }
  for (const [id, min, max, step] of [['xi', 0, 0.5, 0.01], ['kappa', 0, 4, 0.1]]) assert.ok(html.includes(`id="${id}" min="${min}" max="${max}" step="${step}"`), id);
  // The sliders' ranges are the registry's.
  const reg = read('src/acquisition/index.js');
  assert.ok(reg.includes("{ id: 'xi', label: 'Margin ξ', min: 0, max: 0.5, step: 0.01, default: 0.01 }"));
  assert.ok(reg.includes("{ id: 'kappa', label: 'Uncertainty weight κ', min: 0, max: 4, step: 0.1, default: 2 }"));
});

test('C2: the figure uses the shared log water axis; picks line up across the panels; the note shows once', async () => {
  const { modelSvg, acqSvg, LOG_AXIS_NOTE } = await import('../src/site/acq-figure.js');
  const { WATER_TICKS, waterToU } = await import('../src/site/water-axis.js');
  const data = start();
  const fig = computeFigure(data);
  const top = modelSvg(fig, data);
  const ticks = [...top.matchAll(/<text class="tick" x="[\d.]+" y="[\d.]+" text-anchor="middle">([\d.]+)<\/text>/g)].map((m) => Number(m[1]));
  assert.deepEqual(ticks, [...WATER_TICKS]);
  assert.ok(top.includes('>Water (ml, log scale)</text>'));
  assert.ok(!top.includes('>15</text>') && !top.includes('>25</text>'), 'no linear ticks');
  // Each pick's dashed line has the same x in the model panel and in its own score panel, and it is the log position.
  const topLines = [...top.matchAll(/<line class="pick" x1="([\d.]+)"/g)].map((m) => Number(m[1]));
  FUNCTIONS.forEach((id, k) => {
    const x = Number(/<line class="pick" x1="([\d.]+)"/.exec(acqSvg(fig, id))[1]);
    assert.equal(x, topLines[k], id);
    assert.ok(Math.abs(x - (52 + waterToU(fig.picks[id].x) * (600 - 52 - 14))) < 1e-9, `${id} on the log axis`);
  });
  // The tested points sit on the same mapping.
  const cx = [...top.matchAll(/<circle class="pt" cx="([\d.]+)"/g)].map((m) => Number(m[1]));
  data.forEach((d, i) => assert.ok(Math.abs(cx[i] - (52 + waterToU(d.x[0]) * 534)) < 1e-9));
  const html = read('acquisition.html');
  assert.equal((html.match(/id="axisNote"/g) || []).length, 1);
  assert.ok(read('src/site/acquisition-page.js').includes("getElementById('axisNote').textContent = LOG_AXIS_NOTE"));
  assert.match(LOG_AXIS_NOTE, /^The water axis is stretched at the low end/);
});
