// The Problems page (problems.html, steps 1 and 2): tabs, panel parts and their data. Progress:
// docs/problems-page-progress.md. The browser checks are in scripts/check-site.mjs (page "problems-define").
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PROBLEMS } from '../src/site/site.js';
import { problemFromQuery } from '../src/site/problem-list.js';
import { tabsHtml, tabMeta, keyTarget } from '../src/site/problem-tabs.js';
import { headerHtml } from '../src/site/problem-panel.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('S1: three tabs from PROBLEMS with title, input count and status', () => {
  assert.deepEqual(PROBLEMS.map((p) => [p.title, tabMeta(p)]), [
    ['1D dilution problem', '1 input · Built'],
    ['Mixing materials', '2 inputs · Planned'],
    ['10D optimization', '10 inputs · Planned'],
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
  assert.ok(headerHtml(PROBLEMS[1]).includes('Visual placeholder: Mixing materials') && !headerHtml(PROBLEMS[1]).includes('vial-strip'));
});

test('S3: seven Define tiles and three Initialize tiles, with the values of the lab configuration', async () => {
  const { defineTiles, initTiles, tilesHtml, DEFAULT_NOISE } = await import('../src/site/problem-tiles.js');
  const { DILUTION_LAB } = await import('../src/lab/dilution/config.js');
  const { DEFAULT_EQUIPMENT } = await import('../src/lab/dilution/equipment.js');
  const { makeDilutionProblem, createDilutionLab } = await import('../src/lab/dilution/lab.js');
  const { NOISE_MAX } = await import('../src/lab/dilution/noise-controls.js');
  const d = defineTiles();
  assert.deepEqual(d.map((t) => [t.label, t.value, t.hint]), [
    ['Input', 'Water', 'ml, one number'],
    ['Lower bound', '0.1 ml', 'pipette minimum'],
    ['Upper bound', '29 ml', 'vial minus 1 ml of dye'],
    ['Measured', 'ΔE', 'color distance'],
    ['Objective', 'Minimize', 'lowest ΔE wins'],
    ['Budget', '10 tests', 'one vial each'],
    ['Noise', 'Off', 'optional, sd 0 to 3'],
  ]);
  // The same numbers as the lab's own defaults.
  const input = makeDilutionProblem({ equipment: DEFAULT_EQUIPMENT }).inputs[0];
  assert.equal(d[1].value, `${input.min} ml`);
  assert.equal(d[2].value, `${input.max} ml`);
  assert.equal(d[5].value, `${DILUTION_LAB.budget} tests`);
  assert.equal(createDilutionLab().settings.noise, DEFAULT_NOISE);
  assert.equal(NOISE_MAX, 3);
  // A different configuration changes the tiles (nothing is hard-coded).
  const other = defineTiles({ ...DILUTION_LAB, budget: 12, dyePerTest: 2 }, { vialSize: 20, pipetteMin: 0.5 });
  assert.deepEqual(other.slice(1, 3).map((t) => t.value).concat(other[5].value), ['0.5 ml', '18 ml', '12 tests']);
  const i = initTiles();
  assert.deepEqual(i.map((t) => [t.label, t.value, t.hint]), [
    ['Prior', 'Fixed spread', 'how first tests are picked'],
    ['First tests', '4', 'before the model steps in'],
    ['Earlier tests', 'None', 'reuse after a run'],
  ]);
  assert.equal(i[1].value, String(DILUTION_LAB.startPoints.length));
  assert.equal((tilesHtml(d, '1 Define').match(/<li class="tile">/g) || []).length, 7);
  assert.equal((tilesHtml(i, '2 Initialize').match(/<li class="tile">/g) || []).length, 3);
});
