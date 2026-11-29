// P5: the shared problem list (src/site/problem-list.js), the step data and the Next line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { PROBLEMS, STEPS } from '../src/site/site.js';
import { listHtml, visualHtml, problemFromQuery, VISUALS } from '../src/site/problem-list.js';
import { nextStepHtml } from '../src/site/step-nav.js';

const root = new URL('../', import.meta.url);

test('the problem list data is the one given for P5', () => {
  assert.deepEqual(PROBLEMS.map((p) => [p.id, p.status, p.inputs]), [['dilution', 'built', 1], ['mixing', 'notebook', 1], ['tenD', 'notebook', 10]]);
  assert.equal(PROBLEMS[0].lab, 'lab/dilution.html');
  for (const p of PROBLEMS.filter((x) => x.status === 'built')) assert.ok(VISUALS[p.id], `visual line for ${p.id}`);
  assert.ok(!VISUALS.mixing && !VISUALS.tenD, 'no placeholder lines for the notebook problems');
});

test('a step is "ready" exactly when its page exists', () => {
  for (const s of STEPS) assert.equal(s.ready, existsSync(new URL(s.href.split('?')[0], root)), s.id);
});

test('select mode: buttons, the current one has aria-current="true"; title, input count, badge, blurb', () => {
  const html = listHtml('select', 'mixing');
  assert.equal((html.match(/<button type="button" class="problem-item"/g) || []).length, 3);
  assert.ok(html.includes('data-id="mixing" aria-current="true"') && html.includes('data-id="dilution" aria-current="false"'));
  assert.equal((html.match(/1 input</g) || []).length, 2);
  assert.ok(html.includes('10 inputs<'));
  assert.ok(html.includes('<span class="badge built">Built</span>') && html.includes('<span class="badge notebook">Notebook</span>'));
  assert.ok(!html.includes('href='), 'no links to labs on the Problems page');
});

test('open mode: the built problem links to its lab; notebook problems link to problems.html', () => {
  const html = listHtml('open');
  assert.equal((html.match(/<a /g) || []).length, 3);
  assert.ok(html.includes('<a class="problem-item" data-id="mixing" href="problems.html?problem=mixing">'));
  assert.ok(html.includes('<a class="problem-item" data-id="tenD" href="problems.html?problem=tenD">'));
  assert.ok(html.includes('<a class="problem-item" data-id="dilution" href="lab/dilution.html">'));
  assert.ok(html.includes('<span class="p-title">1D dilution problem</span>'));
  assert.ok(!html.includes('aria-disabled'));
});

test('the visual box, query parsing and the Next line', () => {
  assert.ok(visualHtml(PROBLEMS[0]).includes('Visual placeholder: 1D dilution problem'));
  assert.ok(visualHtml(PROBLEMS[1]).includes('Mixing materials') && !visualHtml(PROBLEMS[1]).includes('placeholder'));
  assert.equal(problemFromQuery('?problem=tenD'), 'tenD');
  assert.equal(problemFromQuery('?problem=nope'), 'dilution');
  assert.equal(nextStepHtml(1), 'Next: <a href="initialize.html">2 Initialize</a>');
  assert.match(nextStepHtml(5), /^Next: 6 Make/);
  const s3 = STEPS[2];
  assert.equal(nextStepHtml(2), s3.ready ? `Next: <a href="model.html">3 Choose your model</a>` : 'Next: 3 Choose your model (page coming soon)');
});

test('the Design page: "All problems", Next and Back to the main page', () => {
  const d = readFileSync(new URL('design.html', root), 'utf8');
  assert.ok(d.includes('<h1>Design</h1>') && d.includes('Step 5: pick a problem to open its lab.'));
  assert.ok(d.includes('<a href="problems.html">All problems</a>'));
  assert.ok(d.includes('<a href="./">Back to the main page</a>') && d.includes('id="nextStep"'));
});

test('no problem is planned; "Planned" is gone from the list and the problems page for mixing and tenD', async () => {
  const { panelHtml } = await import('../src/site/problem-panel.js');
  const { tabsHtml } = await import('../src/site/problem-tabs.js');
  assert.ok(PROBLEMS.every((p) => ['built', 'notebook'].includes(p.status)));
  assert.ok(!PROBLEMS.some((p) => p.status === 'planned'));
  for (const id of ['mixing', 'tenD']) {
    const p = PROBLEMS.find((x) => x.id === id);
    for (const html of [panelHtml(p), tabsHtml(id), listHtml('select', id), listHtml('open'), visualHtml(p)]) assert.ok(!/Planned/i.test(html), `${id}: no "Planned"`);
  }
});

// P6 (the Model page outline with placeholders) was replaced by the real page: tests/site-model.test.js.
