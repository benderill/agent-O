import test from 'node:test';
import assert from 'node:assert/strict';
import { createSupplies } from '../src/lab/supplies.js';

const make = () => createSupplies({ dye: 20, water: 120 }); // the dilution lab's capacities

test('canRun over a list of tests: needs are summed per liquid', () => {
  const s = make();
  s.draw('water', 90); // 30 ml left
  const starts = [2, 25, 5, 18].map((w) => ({ dye: 1, water: w }));
  assert.deepEqual(s.canRun(starts), { ok: false, short: ['water'], have: { water: 30 }, need: { water: 50 } });
  assert.ok(s.canRun(starts.slice(0, 2)).ok, '27 ml for the first two');
  assert.deepEqual(s.canRun([{ dye: 1, water: 2 }]), s.canRun({ dye: 1, water: 2 }), 'one test as a list or an object');
  assert.ok(s.canRun([]).ok);
});

test('add: by an amount, capped at capacity, counted as a refill', () => {
  const s = make();
  s.draw('water', 100);
  assert.equal(s.add('water', 10), 30);
  assert.equal(s.add('water', 500), 120);
  assert.equal(s.refills().water, 2);
  assert.throws(() => s.add('water', 0), /Cannot add/);
});

test('reservoirs start full and report fractions', () => {
  const s = make();
  assert.deepEqual(s.kinds, ['dye', 'water']);
  assert.equal(s.level('dye'), 20);
  assert.equal(s.level('water'), 120);
  assert.equal(s.fraction('water'), 1);
  assert.equal(s.status('dye'), 'ok');
});

test('exact boundary: 1.000 ml available and 1.000 ml needed is ok, after floating-point draws', () => {
  const s = make();
  for (let i = 0; i < 19; i++) s.draw('dye', 1);
  assert.equal(s.level('dye'), 1);
  assert.deepEqual(s.canRun({ dye: 1, water: 10 }), { ok: true, short: [], have: {}, need: {} });
  s.draw('dye', 1);
  assert.equal(s.level('dye'), 0);
  assert.deepEqual(s.canRun({ dye: 1, water: 10 }), { ok: false, short: ['dye'], have: { dye: 0 }, need: { dye: 1 } });
  const w = createSupplies({ dye: 20, water: 0.3 });
  w.draw('water', 0.1);
  w.draw('water', 0.1);
  assert.equal(w.level('water'), 0.1);
  assert.ok(w.canRun({ water: 0.1 }).ok);
});

test('every short liquid is reported at once, with what is there and what is needed', () => {
  const s = make();
  s.draw('water', 115);
  assert.deepEqual(s.canRun({ dye: 1, water: 9.31 }), { ok: false, short: ['water'], have: { water: 5 }, need: { water: 9.31 } });
  for (let i = 0; i < 20; i++) s.draw('dye', 1);
  assert.deepEqual(s.canRun({ dye: 1, water: 9.31 }), { ok: false, short: ['dye', 'water'], have: { dye: 0, water: 5 }, need: { dye: 1, water: 9.31 } });
  assert.ok(s.canRun({}).ok, 'a test that needs nothing can run');
});

test('works for any set of liquids', () => {
  const s = createSupplies({ blue: 5, yellow: 5, water: 40 });
  s.draw('yellow', 4.5);
  assert.deepEqual(s.canRun({ blue: 1, yellow: 1, water: 3 }).short, ['yellow']);
  assert.equal(s.status('yellow', 1), 'empty');
});

test('never goes negative: an over-draw throws and leaves the level unchanged', () => {
  const s = make();
  s.draw('dye', 19.5);
  assert.throws(() => s.draw('dye', 1), /Not enough dye/);
  assert.equal(s.level('dye'), 0.5);
  assert.throws(() => s.draw('water', -1), /Cannot draw/);
  assert.throws(() => s.level('milk'), /Unknown supply/);
});

test('refills go back to capacity and are counted only when something was missing', () => {
  const s = make();
  s.refill('dye');
  assert.equal(s.refills().dye, 0);
  s.draw('dye', 4);
  s.draw('water', 30);
  assert.equal(s.refill('dye'), 20);
  assert.equal(s.refill('water'), 120);
  assert.deepEqual(s.refills(), { dye: 1, water: 1 });
  assert.deepEqual(s.used(), { dye: 4, water: 30 });
});

test('status: low at 25% and below, empty when the next test cannot run', () => {
  const s = make();
  s.draw('dye', 14.9); // 5.1 of 20 ml
  assert.equal(s.status('dye', 1), 'ok');
  s.draw('dye', 0.1); // 5 of 20 = 25%
  assert.equal(s.status('dye', 1), 'low');
  s.draw('dye', 4.1); // 0.9
  assert.equal(s.status('dye', 1), 'empty');
  assert.equal(s.status('dye'), 'low', 'without a need, 0.9 ml is low but not empty');
  s.draw('water', 89.9); // 30.1 of 120 ml
  assert.equal(s.status('water'), 'ok');
  s.draw('water', 0.1); // 30 of 120 = 25%
  assert.equal(s.status('water'), 'low');
  assert.equal(s.status('water', 40), 'empty');
  s.draw('water', 30);
  assert.equal(s.status('water'), 'empty');
});
