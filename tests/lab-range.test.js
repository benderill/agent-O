// N3.1: the search range. Validation, the suggestion from earlier tests, and runs inside a narrowed range.
import test from 'node:test';
import assert from 'node:assert/strict';
import { validateRange, suggestRange } from '../src/lab/dilution/range.js';
import { createDilutionLab, makeDilutionProblem } from '../src/lab/dilution/lab.js';
import { runCampaign } from '../src/lab/dilution/campaign.js';

const HW = [0.1, 29];

test('validateRange accepts a range inside the hardware range and refuses the rest with messages', () => {
  assert.equal(validateRange([7, 16], HW), '');
  assert.equal(validateRange([0.1, 29], HW), '');
  assert.equal(validateRange([0.1, 2.1], HW), '', 'exactly 2 ml apart is fine');
  assert.match(validateRange([16, 7], HW), /lowest water must be less than the highest/);
  assert.match(validateRange([10, 10], HW), /lowest water must be less than the highest/);
  assert.match(validateRange([10, 11.5], HW), /at least 2 ml apart \(now 1\.5 ml\)/);
  assert.match(validateRange([0, 16], HW), /inside the hardware range, 0\.1 to 29 ml/);
  assert.match(validateRange([7, 30], HW), /inside the hardware range/);
  assert.match(validateRange([NaN, 16], HW), /Enter a number/);
});

test('suggestRange pads the span of the tests below 10 by 20% (at least 1 ml), clamped, and says how', () => {
  const tests = [
    { water: 2, y: 30 }, { water: 25, y: 12 }, { water: 9, y: 4 }, { water: 13, y: 3 }, { water: 11.2, y: 0.4 },
  ];
  const s = suggestRange(tests, HW);
  // span 9 to 13 = 4 ml; 20% is 0.8 ml, so at least 1 ml: 8 to 14.
  assert.deepEqual(s.range, [8, 14]);
  assert.match(s.text, /^3 tests had a color distance below 10, between 9 and 13 ml; padded by 20% .* \(at least 1 ml\) .*: 8 to 14 ml\.$/);
  const wide = suggestRange([{ water: 4, y: 5 }, { water: 24, y: 5 }], HW);
  assert.deepEqual(wide.range, [0.1, 28], '20% of 20 ml is 4 ml; the low end is clamped to 0.1');
  assert.equal(validateRange(wide.range, HW), '');
  const one = suggestRange([{ water: 28.9, y: 1 }], HW);
  assert.deepEqual(one.range, [27, 29], 'one test at the edge still gives a valid 2 ml range');
  assert.match(one.text, /^1 test had a color distance below 10, at 28\.9 ml/);
  const none = suggestRange([{ water: 2, y: 30 }], HW);
  assert.equal(none.range, null);
  assert.match(none.text, /No test had a color distance below 10/);
});

test('a run narrowed to [7, 16]: every test is inside, the start is scaled into it, the terminal says so', () => {
  const lab = createDilutionLab();
  lab.setSettings({ searchRange: [7, 16] });
  assert.deepEqual([lab.problem.inputs[0].min, lab.problem.inputs[0].max], [7, 16], 'the plots show the next run range');
  let started = null;
  lab.on('started', (d) => (started = d));
  lab.start();
  assert.deepEqual(started.bounds, [[7, 16]]);
  assert.match(started.setup, /^water range 7 to 16 ml \(narrowed from 0\.1 to 29 ml; 30 ml vial, smallest pipette volume 0\.1 ml\)$/);
  while (lab.state !== 'done') {
    const r = lab.next();
    if (r.status === 'waiting') r.short.forEach((k) => lab.addSupply(k));
    else lab.complete();
  }
  const s = lab.summary();
  assert.equal(s.xs.length, 10);
  assert.ok(s.xs.every(([w]) => w >= 7 - 1e-9 && w <= 16 + 1e-9), `all inside: ${s.xs.map((x) => x[0].toFixed(2))}`);
});

test('an invalid search range is refused at start with its message, and drawn as the hardware range meanwhile', () => {
  for (const [range, re] of [[[16, 7], /less than the highest/], [[10, 11], /at least 2 ml apart/], [[0, 12], /inside the hardware range/]]) {
    const lab = createDilutionLab();
    lab.setSettings({ searchRange: range });
    assert.throws(() => lab.start(), re);
    assert.equal(lab.state, 'idle');
  }
  const p = makeDilutionProblem({ equipment: { vialSize: 30, pipetteMin: 0.1 }, searchRange: [16, 7] });
  assert.deepEqual([p.inputs[0].min, p.inputs[0].max], [0.1, 29]);
});

test('Run now accepts a search range and the record keeps it', () => {
  const r = runCampaign({ surrogate: 'gp-rbf', acquisition: 'ei', searchRange: [7, 16] });
  assert.deepEqual(r.settings.range, [7, 16]);
  assert.ok(r.waters.every((w) => w >= 7 - 1e-9 && w <= 16 + 1e-9));
});
