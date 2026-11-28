import { todayLab, TODAY } from './helpers/today.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { runCampaign } from '../src/lab/dilution/campaign.js';
import { createDilutionLab } from '../src/lab/dilution/lab.js';

const SETTINGS = [
  { surrogate: 'gp-rbf', acquisition: 'ei' },
  { surrogate: 'gp-matern', acquisition: 'ei' },
  { surrogate: 'gp-rbf', acquisition: 'pi' },
  { surrogate: 'gp-rbf', acquisition: 'ucb' },
  { surrogate: 'gp-matern', acquisition: 'ucb', params: { kappa: 0.5 } },
  { surrogate: 'random', acquisition: 'ei' },
];

/** The same run driven by hand through the lab engine, as the Run tab does. */
function labRun(s) {
  const lab = todayLab();
  lab.setSettings({ surrogate: s.surrogate, acquisition: s.acquisition, ...(s.params ? { params: s.params } : {}) });
  lab.start();
  while (lab.state !== 'done') {
    const r = lab.next();
    if (r.status === 'waiting') r.short.forEach((k) => lab.addSupply(k));
    else lab.complete();
  }
  return lab.summary();
}

for (const s of SETTINGS) {
  test(`Run now equals a lab-engine run: ${s.surrogate} + ${s.acquisition}`, () => {
    const rec = runCampaign({ ...s, ...TODAY });
    const ref = labRun(s);
    assert.deepEqual(rec.waters, ref.xs.map((x) => x[0]));
    assert.deepEqual(rec.ys, ref.ys);
    assert.equal(rec.source, 'quick');
    assert.equal(rec.settings.design, 'fixed');
    assert.equal(rec.settings.budget, 10);
    assert.deepEqual(rec.waters.slice(0, 4), [2, 25, 5, 18]);
    assert.equal(rec.dyeUsed, 10);
    assert.ok(Math.abs(rec.waterUsed - rec.waters.reduce((a, b) => a + b, 0)) < 1e-6);
  });
}

test('the same settings give the same result every time', () => {
  for (const s of SETTINGS) assert.deepEqual(runCampaign({ ...s, ...TODAY }), runCampaign({ ...s, ...TODAY }));
});

test('refills count how often each reservoir would have needed refilling', () => {
  const full = runCampaign({ ...TODAY, surrogate: 'gp-rbf', acquisition: 'ei' });
  assert.deepEqual(full.refills, { dye: 0, water: 0 }, 'a typical run needs no refill with 20 and 120 ml');
  const small = runCampaign({ ...TODAY, surrogate: 'gp-rbf', acquisition: 'ei' }, { overrides: { capacity: { dye: 6, water: 60 } } });
  assert.deepEqual(small.refills, { dye: 1, water: 1 }, '6 ml of dye covers 6 tests; 60 ml of water runs out at test 7');
  assert.deepEqual(small.ys, full.ys, 'refilling does not change the run');
  const four = runCampaign({ ...TODAY, surrogate: 'gp-rbf', acquisition: 'ei' }, { overrides: { capacity: { dye: 4, water: 120 } } });
  assert.equal(four.refills.dye, 2, '4 ml of dye covers the four starting tests, then refills before tests 5 and 9');
  assert.throws(() => runCampaign({ ...TODAY, surrogate: 'gp-rbf', acquisition: 'ei' }, { overrides: { capacity: { dye: 2, water: 120 } } }),
    /The run cannot go on: Out of dye. The four starting tests need 4.0 ml and the reservoir has 2.0 ml. Even a full reservoir is not enough./,
    'starting tests that need more than a full reservoir stop with a clear message');
});

test('the seed only matters for random picks; the fixed start is the same for every seed', () => {
  const a = runCampaign({ ...TODAY, surrogate: 'gp-rbf', acquisition: 'ei' }, { seed: 1 });
  const b = runCampaign({ ...TODAY, surrogate: 'gp-rbf', acquisition: 'ei' }, { seed: 7 });
  assert.deepEqual(a.ys, b.ys);
  const r1 = runCampaign({ ...TODAY, surrogate: 'random', acquisition: 'ei' }, { seed: 1 });
  const r2 = runCampaign({ ...TODAY, surrogate: 'random', acquisition: 'ei' }, { seed: 2 });
  assert.deepEqual(r1.waters.slice(0, 4), r2.waters.slice(0, 4));
  assert.notDeepEqual(r1.waters.slice(4), r2.waters.slice(4));
});

test('sanity check from the owner: first test below 2 and best, fixed start, 10 tests', () => {
  const first = (ys) => ys.findIndex((y) => y < 2) + 1;
  const best = (ys) => Math.min(...ys);
  const cases = [
    [{ surrogate: 'gp-rbf', acquisition: 'ei' }, 5, 0.21],
    [{ surrogate: 'gp-matern', acquisition: 'ei' }, 5, 0.06],
    [{ surrogate: 'gp-rbf', acquisition: 'pi' }, 7, 0.06],
    [{ surrogate: 'gp-rbf', acquisition: 'ucb' }, 6, 0.06],
  ];
  for (const [s, t, b] of cases) {
    const rec = runCampaign({ ...s, ...TODAY });
    assert.equal(first(rec.ys), t, `${s.surrogate} + ${s.acquisition}: first below 2`);
    assert.equal(best(rec.ys).toFixed(2), b.toFixed(2), `${s.surrogate} + ${s.acquisition}: best`);
  }
});
