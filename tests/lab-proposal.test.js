// The supply check on every proposal: before a proposal's first test starts, the supplies must cover all of its
// tests (the starting tests as one proposal, then one test at a time). If not, nothing starts and the run waits.
import { todayLab, TODAY } from './helpers/today.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDilutionLab } from '../src/lab/dilution/lab.js';
import { formatEvent } from '../src/lab/log.js';

/** A dilution lab whose reservoirs are drawn down before the run. */
function drawnDown({ dye = 0, water = 0 } = {}) {
  const lab = todayLab();
  if (dye) lab.supplies.draw('dye', dye);
  if (water) lab.supplies.draw('water', water);
  return lab;
}

test('with less than 50 ml of water, the run waits before test 1 and starts after adding water', () => {
  const lab = drawnDown({ water: 90 }); // 30 ml left; [2, 25, 5, 18] need 50 ml
  const shorts = [];
  lab.on('short', (d) => shorts.push(d));
  lab.start();
  const w = lab.next();
  assert.deepEqual(w, { status: 'waiting', short: ['water'], message: 'Out of water. The four starting tests need 50.0 ml and the reservoir has 30.0 ml.' });
  assert.equal(lab.state, 'waiting');
  assert.equal(lab.wait.reason, 'short');
  assert.deepEqual(lab.wait.proposal, { kind: 'start', test: 1, count: 4 });
  assert.equal(lab.optimizer.history.length, 0, 'nothing ran');
  assert.equal(lab.supplies.level('water'), 30, 'nothing was taken');
  assert.deepEqual(shorts.map((s) => [s.need.water, s.have.water]), [[50, 30]]);
  lab.addSupply('water');
  assert.equal(lab.wait, null);
  const r = lab.next();
  assert.equal(r.status, 'ready');
  assert.deepEqual(r.proposal.x, [2]);
  lab.complete();
  for (let i = 0; i < 3; i++) {
    assert.equal(lab.next().status, 'ready', 'tests 2 to 4 are not checked as a group again');
    lab.complete();
  }
  assert.deepEqual(lab.optimizer.history.map((h) => h.x[0]), [2, 25, 5, 18]);
  assert.equal(shorts.length, 1);
});

test('the terminal names the starting tests', () => {
  const lab = drawnDown({ water: 90 });
  const lines = [];
  lab.on('short', (d) => lines.push(...formatEvent('short', d).map((l) => l.line)));
  lab.start();
  lab.next();
  assert.deepEqual(lines, ['[bench]  water reservoir has 30.0 ml, the four starting tests need 50.000 ml', '[bench]  paused: add water to continue']);
});

test('several liquids short for the starting tests, with the numbers for each', () => {
  const lab = drawnDown({ dye: 18, water: 90 }); // 2 ml of dye (need 4) and 30 ml of water (need 50)
  lab.start();
  assert.equal(lab.next().message,
    'Out of dye and water. Refill both to continue. Dye: the four starting tests need 4.0 ml, the reservoir has 2.0 ml. Water: the four starting tests need 50.0 ml, the reservoir has 30.0 ml.');
});

test('a partial addition keeps waiting, and the numbers update', () => {
  const lab = drawnDown({ water: 100 }); // 20 ml left
  const shorts = [];
  lab.on('short', (d) => shorts.push(d.message));
  lab.start();
  lab.next();
  lab.addSupply('water', 10); // 30 ml: still short of 50
  assert.equal(lab.state, 'waiting');
  assert.equal(lab.wait.message, 'Out of water. The four starting tests need 50.0 ml and the reservoir has 30.0 ml.');
  assert.equal(lab.next().status, 'waiting');
  assert.deepEqual(shorts, [
    'Out of water. The four starting tests need 50.0 ml and the reservoir has 20.0 ml.',
    'Out of water. The four starting tests need 50.0 ml and the reservoir has 30.0 ml.',
  ], 'an update only when the numbers change');
  lab.addSupply('water', 25); // 55 ml: enough
  assert.equal(lab.wait, null);
  assert.equal(lab.next().status, 'ready');
});

test('a single-test stop works as before, and leaves the optimizer and the proposed point unchanged', () => {
  const lab = todayLab();
  lab.start();
  for (let i = 0; i < 4; i++) {
    lab.next();
    lab.complete();
  }
  const r5 = lab.next();
  assert.equal(r5.status, 'ready');
  const x = r5.proposal.x;
  lab.supplies.draw('water', lab.supplies.level('water') - 1); // 1 ml left; test 5 needs about 10
  const w = lab.next();
  assert.equal(w.status, 'waiting');
  assert.match(w.message, /^Out of water\. Test 5 needs [\d.]+ ml and the reservoir has 1\.0 ml\.$/);
  const h = JSON.stringify(lab.optimizer.history);
  assert.deepEqual(lab.pending.x, x);
  lab.addSupply('water');
  const r = lab.next();
  assert.deepEqual(r.proposal.x, x, 'the same point runs');
  assert.equal(JSON.stringify(lab.optimizer.history), h, 'waiting did not touch the optimizer');
  lab.complete();
  assert.deepEqual(lab.optimizer.history[4].x, x);
});

test('Pause and Cancel work during a wait; cancel resets cleanly', () => {
  const lab = drawnDown({ water: 90 });
  lab.start();
  lab.next();
  lab.pause();
  assert.equal(lab.state, 'paused');
  lab.addSupply('water', 5); // the level changes at once, even while paused
  assert.equal(lab.supplies.level('water'), 35);
  assert.match(lab.wait.message, /has 35\.0 ml/);
  lab.resume();
  assert.equal(lab.state, 'waiting', 'resume returns to the wait');
  const before = lab.supplies.snapshot();
  lab.cancel();
  assert.equal(lab.state, 'idle');
  assert.equal(lab.wait, null);
  assert.equal(lab.freeVials(), 10);
  assert.deepEqual(lab.supplies.snapshot(), before);
  lab.addSupply('water');
  lab.start();
  assert.equal(lab.next().status, 'ready');
});
