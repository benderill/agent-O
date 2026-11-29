import test from 'node:test';
import assert from 'node:assert/strict';
import { DILUTION_LAB as C } from '../src/lab/dilution/config.js';
import { LOW_FRACTION, GP_JITTER, MAX_SAVED_RUNS } from '../src/lab/config.js';
import { getProblem, instantiate } from '../src/problems/index.js';
import { JITTER } from '../src/surrogates/gp.js';

test('dilution lab constants match the spec', () => {
  assert.deepEqual({ ...C.capacity }, { dye: 20, water: 120 });
  assert.equal(C.vials, 11);
  assert.equal(C.testVials, 10);
  assert.equal(C.budget, 10);
  assert.deepEqual([...C.fixedStart], [2, 25, 5, 18]);
  assert.equal(C.dyePerTest, 1);
  assert.equal(C.lowFraction, 0.25);
  assert.equal(LOW_FRACTION, 0.25);
  assert.equal(GP_JITTER, 1e-4);
  assert.equal(GP_JITTER, JITTER, 'read from gp.js');
  assert.deepEqual(C.startPoints.map((x) => [...x]), [[2], [25], [5], [18]]);
  assert.deepEqual({ ...C.targetVial }, { dye: 1, water: 11 });
  assert.equal(MAX_SAVED_RUNS, 3);
  assert.equal(C.storageKey, 'optlive.dilution.runs.v2');
  assert.ok(Object.isFrozen(C) && Object.isFrozen(C.fixedStart));
});

test('the fixed start misses the target region, so every run has to explore', () => {
  const p = instantiate(getProblem(C.problemId));
  const target = p.optimum.x[0];
  assert.equal(target, 11);
  assert.equal(C.targetVial.water, target, 'the target vial is made like the problem target');
  for (const w of C.fixedStart) {
    assert.ok(Math.abs(w - target) > 3, `${w} ml is within 3 ml of the target`);
    assert.ok(w >= p.inputs[0].min && w <= p.inputs[0].max);
  }
  assert.equal(C.fixedStart.length, 4);
  assert.ok(C.fixedStart.length < C.budget);
});
