// N3.2: reusing earlier tests (initData). Reused tests are the model's data from the start, cost no vials, supplies
// or budget, skip the fixed starting design, and are announced in the terminal.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDilutionLab } from '../src/lab/dilution/lab.js';
import { reusable } from '../src/lab/dilution/reuse-controls.js';
import { attachLog } from '../src/lab/log.js';
import { Optimizer } from '../src/optimizer.js';
import { getProblem, instantiate } from '../src/problems/index.js';

function finish(lab) {
  while (lab.state !== 'done') {
    const r = lab.next();
    if (r.status === 'waiting') r.short.forEach((k) => lab.addSupply(k));
    else lab.complete();
  }
  return lab.summary();
}
const best5 = (s) => Math.min(...s.ys.slice(0, 5));

test('Optimizer initData: model data from the start, outside history and the budget', () => {
  const problem = instantiate(getProblem('dilution'));
  const opt = new Optimizer({ problem, budget: 3, nInit: 0, initData: [{ x: [9], y: 2 }, { x: [12], y: 1.5 }] });
  assert.equal(opt.history.length, 0);
  assert.equal(opt.prior.length, 2);
  assert.equal(opt.best, null, 'best is the best of this run');
  assert.equal(opt.incumbent.y, 1.5, 'the incumbent includes the reused data');
  assert.ok(opt.model(), 'two reused points are enough for a model');
  opt.runToBudget();
  assert.equal(opt.history.length, 3, 'the whole budget is new tests');
  assert.deepEqual(opt.history.map((h) => h.source), ['model', 'model', 'model']);
  assert.equal(opt.data.length, 5);
  assert.throws(() => new Optimizer({ problem, initData: [{ x: [1, 2], y: 1 }] }), /initData/);
});

test('narrowed to [7, 16] reusing 4 tests: [reuse] line, model pick at test 1, 10 new tests in vials 1 to 10, better at test 5', () => {
  const lab = createDilutionLab();
  lab.start();
  const full = finish(lab);
  lab.finish();
  lab.emptyVials();
  const pts = reusable(full, [7, 16]).slice(0, 4);
  assert.equal(pts.length, 4);
  lab.setSettings({ searchRange: [7, 16], reuse: { run: full.run, points: pts } });
  const lines = [];
  attachLog(lab, (l) => lines.push(l.line));
  const vials = [];
  const kinds = [];
  for (const ev of ['start-point', 'random', 'acq']) lab.on(ev, () => kinds.push(ev));
  const used = { ...lab.supplies.used() };
  lab.on('tell', () => vials.push(lab.vials().slice(1).filter((v) => v.water).length));
  lab.start();
  const s = finish(lab);
  assert.ok(lines.some((l) => /^\[reuse\] +4 tests from run 1, already measured: /.test(l)), lines.slice(0, 4).join('\n'));
  assert.match(lines[0], /starts=none \(reusing 4 tests\)/);
  assert.equal(kinds[0], 'acq', 'the first test is a model pick');
  assert.ok(!kinds.includes('start-point'), 'no starting design');
  assert.equal(s.xs.length, 10, 'ten new tests: reused ones do not count');
  assert.deepEqual(vials, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'vials 1 to 10 hold the new tests');
  assert.equal(s.reused.length, 4);
  assert.ok(s.xs.every(([w]) => w >= 7 - 1e-9 && w <= 16 + 1e-9));
  assert.equal(Math.round((lab.supplies.used().dye - used.dye) * 1e6) / 1e6, 10, 'dye for 10 tests only');
  // Acceptance: narrowed + reuse beats or equals the full-range run at test 5 (0.29 against 1.62).
  assert.ok(best5(s) <= best5(full), `best at test 5: ${best5(s)} vs ${best5(full)}`);
  assert.equal(Number(best5(full).toFixed(2)), 1.62);
  assert.equal(Number(best5(s).toFixed(2)), 0.29);
});

test('one reused test: no model yet, so test 1 is a random pick; a reused test outside the range is refused', () => {
  const lab = createDilutionLab();
  lab.setSettings({ reuse: { run: 1, points: [{ x: [11], y: 0.1 }] } });
  const kinds = [];
  for (const ev of ['start-point', 'random', 'acq']) lab.on(ev, () => kinds.push(ev));
  lab.start();
  finish(lab);
  assert.equal(kinds[0], 'random');
  assert.equal(kinds[1], 'acq');
  const lab2 = createDilutionLab();
  lab2.setSettings({ searchRange: [7, 16], reuse: { run: 1, points: [{ x: [20], y: 5 }] } });
  assert.throws(() => lab2.start(), /1 reused test lies outside the search range/);
  assert.equal(lab2.state, 'idle');
  lab2.setSettings({ reuse: null });
  lab2.start();
  let first = null;
  lab2.on('start-point', (d) => (first ??= d));
  lab2.next();
  assert.equal(first.seed, 1, 'a refused start does not use up a run number');
});

test('reusable() keeps the tests inside the range', () => {
  const s = { xs: [[2], [9], [16], [16.5]], ys: [30, 2, 4, 5] };
  assert.deepEqual(reusable(s, [7, 16]), [{ x: [9], y: 2 }, { x: [16], y: 4 }]);
});

test('N3.3: Run now with a range and reuse; the record keeps the reused tests apart from its own', async () => {
  const { runCampaign } = await import('../src/lab/dilution/campaign.js');
  const { campaignSettings } = await import('../src/lab/dilution/slot-extra.js');
  const { refitRun } = await import('../src/lab/dilution/refit.js');
  const a = runCampaign({ surrogate: 'gp-rbf', acquisition: 'ei' });
  assert.equal(a.reused, undefined, 'a plain run has no reused field');
  const settings = campaignSettings({ surrogate: 'gp-rbf', acquisition: 'ei', params: { xi: 0.01 }, lo: 7, hi: 16, reuseFrom: 'A' }, (slot) => (slot === 'A' ? a : null));
  assert.deepEqual(settings.searchRange, [7, 16]);
  assert.equal(settings.reuse.points.length, 5);
  const b = runCampaign(settings);
  assert.deepEqual(b.settings.range, [7, 16]);
  assert.equal(b.waters.length, 10);
  assert.equal(b.reused.waters.length, 5);
  assert.deepEqual(b.reused.ys, settings.reuse.points.map((p) => p.y));
  const fit = refitRun(b);
  assert.equal(fit.points.filter((p) => p.reused).length, 5, 'the final model is refit with the reused tests');
  assert.deepEqual(campaignSettings({ surrogate: 'random', acquisition: 'ei', lo: 0.1, hi: 29, reuseFrom: '' }, () => null), { surrogate: 'random', acquisition: 'ei', design: 'fixed' }, 'the full range adds nothing');
  assert.throws(() => campaignSettings({ lo: 20, hi: 29, reuseFrom: 'A' }, () => ({ waters: [2, 5], ys: [30, 15] })), /None of the tests of Run A lie inside 20 to 29 ml/);
  assert.throws(() => runCampaign(campaignSettings({ surrogate: 'gp-rbf', acquisition: 'ei', lo: 10, hi: 11 }, () => null)), /at least 2 ml apart/);
});
