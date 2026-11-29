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
