import { todayLab, TODAY } from './helpers/today.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRunner, timedPlayer } from '../src/lab/ui/runner.js';
import { createDilutionLab } from '../src/lab/dilution/lab.js';

const until = async (cond, ms = 5000) => {
  const t0 = Date.now();
  while (!cond()) {
    if (Date.now() - t0 > ms) throw new Error('timed out');
    await new Promise((ok) => setTimeout(ok, 5));
  }
};

test('runner: a pause between two tests holds the run, and resume finishes it', async () => {
  const lab = todayLab();
  lab.on('tell', (d) => d.test === 3 && lab.pause()); // right between test 3 and test 4
  lab.on('short', (d) => setTimeout(() => d.short.forEach((k) => lab.addSupply(k)), 0));
  const runner = createRunner(lab, timedPlayer(lab, 0));
  runner.start();
  await until(() => lab.state === 'paused');
  await new Promise((ok) => setTimeout(ok, 100));
  assert.equal(lab.optimizer.history.length, 3, 'nothing happens while paused');
  lab.resume();
  await until(() => lab.state === 'done');
  assert.equal(lab.optimizer.history.length, 10);
});

test('runner: a pause in the middle of a test, a stop for supplies, and a cancel', async () => {
  const lab = todayLab({ capacity: { dye: 6, water: 60 } }); // small, so the run stops at test 7
  const runner = createRunner(lab, timedPlayer(lab, 5)); // slow enough to cancel in the middle of test 9
  let paused = false;
  lab.on('aspirate', () => {
    if (!paused && lab.optimizer.history.length === 1) {
      paused = true;
      lab.pause();
      setTimeout(() => lab.resume(), 50);
    }
  });
  runner.start();
  await until(() => lab.state === 'waiting');
  assert.equal(lab.optimizer.history.length, 6);
  lab.addSupply('dye');
  lab.addSupply('water');
  await until(() => lab.optimizer.history.length >= 8);
  lab.cancel();
  assert.equal(lab.state, 'idle');
  await new Promise((ok) => setTimeout(ok, 50));
  assert.equal(lab.state, 'idle', 'the runner stops after a cancel');
  assert.equal(lab.optimizer, null);
});
