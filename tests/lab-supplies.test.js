import test from 'node:test';
import assert from 'node:assert/strict';
import { createSupplies } from '../src/lab/supplies.js';

const make = () => createSupplies({ dye: 6, water: 60 });

test('reservoirs start full and report fractions', () => {
  const s = make();
  assert.equal(s.level('dye'), 6);
  assert.equal(s.level('water'), 60);
  assert.equal(s.fraction('water'), 1);
  assert.equal(s.status('dye'), 'ok');
});

test('exact boundary: 1.000 ml available and 1.000 ml needed is ok, after floating-point draws', () => {
  const s = make();
  for (let i = 0; i < 5; i++) s.drawDye(1);
  assert.equal(s.level('dye'), 1);
  assert.deepEqual(s.canRun({ waterMl: 10 }), { ok: true, short: null, have: null, need: null });
  s.drawDye(1);
  assert.equal(s.level('dye'), 0);
  assert.deepEqual(s.canRun({ waterMl: 10 }), { ok: false, short: 'dye', have: 0, need: 1 });
  // Water drawn in awkward amounts still sums exactly.
  const w = createSupplies({ dye: 6, water: 0.3 });
  w.drawWater(0.1);
  w.drawWater(0.1);
  assert.equal(w.level('water'), 0.1);
  assert.ok(w.canRun({ waterMl: 0.1 }).ok);
});

test('short water is reported with what is there and what is needed; dye is checked first', () => {
  const s = make();
  s.drawWater(55);
  assert.deepEqual(s.canRun({ waterMl: 9.31 }), { ok: false, short: 'water', have: 5, need: 9.31 });
  for (let i = 0; i < 6; i++) s.drawDye(1);
  assert.equal(s.canRun({ waterMl: 9.31 }).short, 'dye');
});

test('never goes negative: an over-draw throws and leaves the level unchanged', () => {
  const s = make();
  s.drawDye(5.5);
  assert.throws(() => s.drawDye(1), /Not enough dye/);
  assert.equal(s.level('dye'), 0.5);
  assert.throws(() => s.drawWater(-1), /Cannot draw/);
  assert.throws(() => s.level('milk'), /Unknown supply/);
});

test('refills go back to capacity and are counted only when something was missing', () => {
  const s = make();
  s.refill('dye');
  assert.equal(s.refills().dye, 0);
  s.drawDye(4);
  s.drawWater(30);
  assert.equal(s.refill('dye'), 6);
  assert.equal(s.refill('water'), 60);
  assert.deepEqual(s.refills(), { dye: 1, water: 1 });
  assert.deepEqual(s.used(), { dye: 4, water: 30 });
});

test('status: low at 25% and below, empty when the next test cannot run', () => {
  const s = make();
  s.drawDye(4.4); // 1.6 of 6 = 26.7%
  assert.equal(s.status('dye', 1), 'ok');
  s.drawDye(0.1); // 1.5 of 6 = 25%
  assert.equal(s.status('dye', 1), 'low');
  s.drawDye(0.6); // 0.9
  assert.equal(s.status('dye', 1), 'empty');
  assert.equal(s.status('dye'), 'low', 'without a need, 0.9 ml is low but not empty');
  s.drawWater(45); // 15 of 60 = 25%
  assert.equal(s.status('water'), 'low');
  assert.equal(s.status('water', 20), 'empty');
  s.drawWater(15);
  assert.equal(s.status('water'), 'empty');
});
