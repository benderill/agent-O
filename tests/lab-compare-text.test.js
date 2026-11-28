import test from 'node:test';
import assert from 'node:assert/strict';
import { takeaway, summaryRows } from '../src/lab/compare.js';

/** A run whose first value below 2 is at test t (null for never). */
const run = (slot, t, best = 0.5) => ({
  slot,
  ys: Array.from({ length: 10 }, (_, i) => (t != null && i + 1 >= t ? (i + 1 === 10 ? best : 1.5) : 9)),
});

test('three runs at different tests, one never', () => {
  assert.equal(takeaway([run('A', 5), run('B', 7), run('C', null)], { shared: true }),
    'Run A got below 2 at test 5, Run B at test 7, and Run C never. All three started from the same four tests.');
});

test('two runs', () => {
  assert.equal(takeaway([run('A', 5), run('B', 7)], { shared: true }), 'Run A got below 2 at test 5, and Run B at test 7. Both started from the same four tests.');
  assert.equal(takeaway([run('A', 8), run('B', null)], { shared: true }), 'Run A got below 2 at test 8, and Run B never. Both started from the same four tests.');
});

test('order follows the data, not the slots', () => {
  assert.equal(takeaway([run('A', 9), run('B', 5)], { shared: true }).split('.')[0], 'Run B got below 2 at test 5, and Run A at test 9');
});

test('ties', () => {
  assert.equal(takeaway([run('A', 5), run('B', 5), run('C', 7)], { shared: true }).split('.')[0], 'Run A and Run B both got below 2 at test 5, and Run C at test 7');
  assert.equal(takeaway([run('A', 6), run('B', null), run('C', null)], { shared: true }).split('.')[0], 'Run A got below 2 at test 6, and Run B and Run C never');
  assert.equal(takeaway([run('A', 5), run('B', 5)], { shared: true }), 'Both got below 2 at test 5. Both started from the same four tests.');
  assert.equal(takeaway([run('A', 5), run('B', 5), run('C', 5)], { shared: true }), 'All three got below 2 at test 5. All three started from the same four tests.');
});

test('never, for all of them', () => {
  assert.equal(takeaway([run('A', null), run('B', null)], { shared: true }).split('. ')[0], 'Neither run got below 2');
  assert.equal(takeaway([run('A', null), run('B', null), run('C', null)], { shared: true }).split('. ')[0], 'None of the three runs got below 2');
});

test('one run only: no sentence; different starting points: said plainly', () => {
  assert.equal(takeaway([run('A', 5)], { shared: true }), '');
  assert.equal(takeaway([], { shared: true }), '');
  assert.equal(takeaway([run('A', 5), run('C', 6)], { shared: false }), 'Run A got below 2 at test 5, and Run C at test 6. They started from different tests, so part of the difference is luck.');
});

test('summary rows in the required order, with "never"', () => {
  const runs = [{ ...run('A', 5, 0.21), waterUsed: 104.6 }, { ...run('B', null), waterUsed: 99 }];
  const rows = summaryRows(runs, {
    surrogate: () => 'GP (RBF)',
    acquisition: () => 'EI',
    water: (r) => `${r.waterUsed.toFixed(1)} ml`,
    dye: () => '10.0 ml',
    refills: () => 'none',
  });
  assert.deepEqual(rows.map((r) => r.label), ['First test below 2', 'Best color distance', 'Test where the best was found', 'Surrogate', 'Acquisition', 'Reused tests', 'Water used', 'Dye used', 'Refills needed']);
  assert.equal(rows[0].lead, true);
  assert.deepEqual(rows[0].cells, ['5', 'never']);
  assert.deepEqual(rows[1].cells, ['0.21', '9.00']);
  assert.deepEqual(rows[2].cells, ['10', '1']);
  assert.deepEqual(rows[5].cells, ['none', 'none']);
  assert.deepEqual(rows[6].cells, ['104.6 ml', '99.0 ml']);
});

test('N3.3: the search range and reused tests in the table and the takeaway', () => {
  const a = run('A', 5, 0.21);
  const b = { ...run('B', 3, 0.1), reused: { waters: [9, 11, 12, 11.7], ys: [1.6, 0.06, 1.4, 0.85] } };
  const rows = summaryRows([a, b], { surrogate: () => '', acquisition: () => '', water: () => '', dye: () => '', refills: () => '', range: (r) => (r.reused ? '7 to 16 ml' : '0.1 to 29 ml') });
  assert.deepEqual(rows.map((r) => r.label).slice(4, 7), ['Acquisition', 'Search range', 'Reused tests']);
  assert.deepEqual(rows[5].cells, ['0.1 to 29 ml', '7 to 16 ml']);
  assert.deepEqual(rows[6].cells, ['none', '4, not counted']);
  assert.equal(takeaway([a, b], { shared: false }), 'Run B got below 2 at test 3, and Run A at test 5. Run B started from 4 reused tests, not counted as tests, so it began with more data.');
});
