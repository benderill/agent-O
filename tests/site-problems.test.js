// P5: the shared problem list (src/site/problem-list.js), the step data and the Next line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { PROBLEMS, STEPS } from '../src/site/site.js';
import { listHtml, visualHtml, problemFromQuery, VISUALS } from '../src/site/problem-list.js';
import { nextStepHtml } from '../src/site/step-nav.js';

const root = new URL('../', import.meta.url);

test('the problem list data is the one given for P5', () => {
  assert.deepEqual(PROBLEMS.map((p) => [p.id, p.status, p.inputs]), [['dilution', 'built', 1], ['mixing', 'planned', 2], ['tenD', 'planned', 10]]);
  assert.equal(PROBLEMS[0].lab, 'lab/dilution.html');
  for (const p of PROBLEMS) assert.ok(VISUALS[p.id], `visual line for ${p.id}`);
});

test('a step is "ready" exactly when its page exists', () => {
  for (const s of STEPS) assert.equal(s.ready, existsSync(new URL(s.href.split('?')[0], root)), s.id);
});

test('select mode: buttons, the current one has aria-current="true"; title, input count, badge, blurb', () => {
  const html = listHtml('select', 'mixing');
  assert.equal((html.match(/<button type="button" class="problem-item"/g) || []).length, 3);
  assert.ok(html.includes('data-id="mixing" aria-current="true"') && html.includes('data-id="dilution" aria-current="false"'));
  assert.ok(html.includes('1 input<') && html.includes('2 inputs<') && html.includes('10 inputs<'));
  assert.ok(html.includes('<span class="badge built">Built</span>') && html.includes('<span class="badge planned">Planned</span>'));
  assert.ok(!html.includes('href='), 'no links to labs on the Problems page');
});

test('open mode: the built problem links to its lab; planned ones are aria-disabled and not links', () => {
  const html = listHtml('open');
  assert.equal((html.match(/<a /g) || []).length, 1);
  assert.ok(html.includes('<a class="problem-item" data-id="dilution" href="lab/dilution.html">'));
  assert.ok(html.includes('<span class="p-title">1D dilution problem</span>'));
  assert.equal((html.match(/aria-disabled="true"/g) || []).length, 2);
});

test('visual placeholder text, query parsing and the Next line', () => {
  assert.ok(visualHtml(PROBLEMS[1]).includes('Visual placeholder: Mixing materials'));
  assert.equal(problemFromQuery('?problem=tenD'), 'tenD');
  assert.equal(problemFromQuery('?problem=nope'), 'dilution');
  assert.equal(nextStepHtml(1), 'Next: <a href="problems.html?step=initialize">2 Initialize</a>');
  assert.match(nextStepHtml(5), /^Next: 6 Make/);
  const s3 = STEPS[2];
  assert.equal(nextStepHtml(2), s3.ready ? `Next: <a href="model.html">3 Choose your model</a>` : 'Next: 3 Choose your model (page coming soon)');
});

test('the pages: Problems has no lab links; Design has "All problems"; both end with Back to the main page', () => {
  const p = readFileSync(new URL('problems.html', root), 'utf8');
  const d = readFileSync(new URL('design.html', root), 'utf8');
  assert.ok(p.includes('<h1>Problems</h1>') && d.includes('<h1>Design</h1>'));
  assert.ok(d.includes('Step 5: pick a problem to open its lab.'));
  assert.ok(d.includes('<a href="problems.html">All problems</a>'));
  for (const html of [p, d]) assert.ok(html.includes('<a href="./">Back to the main page</a>') && html.includes('id="nextStep"'));
  const main = p.slice(p.indexOf('<main'), p.indexOf('</main>'));
  assert.ok(!main.includes('href="lab/'), 'no links to labs on the Problems page');
});

test('P6: the Model page has its outline, marked placeholders and the Next line of step 3', async () => {
  const html = readFileSync(new URL('model.html', root), 'utf8');
  assert.ok(html.includes('<h1>Choose your model</h1>') && html.includes('<p class="step-label">Step 3</p>'));
  const h2 = [...html.matchAll(/<h2 id="\w+">([^<]+)<\/h2>/g)].map((m) => m[1]);
  assert.deepEqual(h2, ['Why a Gaussian kernel', 'Where the posterior comes from']);
  assert.equal((html.match(/class="figure-ph"/g) || []).length, 2);
  assert.ok((html.match(/Content to come/g) || []).length >= 5, 'every placeholder carries the tag');
  assert.ok(html.includes(`<p id="nextStep">${nextStepHtml(3)}</p>`), 'Next line matches step 4\'s state');
});
