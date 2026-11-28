import test from 'node:test';
import assert from 'node:assert/strict';
import { formatEvent, attachLog } from '../src/lab/log.js';
import { createDilutionLab } from '../src/lab/dilution/lab.js';

const lines = (ev, d) => formatEvent(ev, d).map((l) => l.line);

test('the spec examples, with the spec numbers', () => {
  assert.deepEqual(lines('fit', { kernel: 'RBF', lengthscale: 0.3104, jitter: 1e-4, n: 4 }), ['[bo]     fit GP(kernel=RBF, lengthscale=0.31, jitter=1e-4) on n=4']);
  assert.deepEqual(lines('acq', { label: 'EI', best: 4.1234, x: 9.31, value: 0.41812 }), ['[bo]     acq=EI best_f=4.12 argmax x=9.310 ml value=0.418']);
  assert.deepEqual(lines('aspirate', { liquid: 'dye', ml: 1, vial: 5, level: 3 }), ['[bench]  aspirate(dye, 1.000 ml) -> vial 5 | dye 3.0 ml']);
  assert.deepEqual(lines('dispense', { liquid: 'water', ml: 9.31, vial: 5, level: 41.04 }), ['[bench]  dispense(water, 9.310 ml) -> vial 5 | water 41.0 ml']);
  assert.deepEqual(lines('camera', { lab: [78.21, -2.12, -14.83], target: [81.49, -1.04, -10.9], dE: 5.1404 }), ['[camera] Lab=(78.2, -2.1, -14.8) target=(81.5, -1.0, -10.9) dE76=5.14']);
  assert.deepEqual(lines('tell', { x: 9.31, y: 5.1404, best: 4.1234, remaining: 5 }), ['[bo]     tell(x=9.310, y=5.14) best=4.12 remaining=5']);
  assert.deepEqual(lines('short', { short: 'dye', have: 0.6, need: 1 }), ['[bench]  dye reservoir has 0.6 ml, needs 1.000 ml', '[bench]  paused: add dye to continue']);
  assert.deepEqual(lines('added', { kind: 'dye', level: 6 }), ['[you]    added dye, reservoir now 6.0 ml']);
  assert.deepEqual(lines('cancelled', { tests: 4 }), ['[you]    run cancelled after 4 tests']);
  assert.deepEqual(lines('start-point', { i: 3, of: 4, x: 7 }), ['[bo]     start point 3 of 4: x=7.000 ml']);
  assert.deepEqual(lines('random', { x: 12.1304 }), ['[bo]     random x=12.130 ml']);
});

test('the other events', () => {
  assert.deepEqual(lines('cancelled', { tests: 1 }), ['[you]    run cancelled after 1 test']);
  assert.deepEqual(lines('paused', {}), ['[you]    paused']);
  assert.deepEqual(lines('resumed', {}), ['[you]    resumed']);
  assert.deepEqual(lines('notice', { message: 'Cancel the run first.' }), ['[you]    Cancel the run first.']);
  assert.deepEqual(lines('emptied', { free: 10 }), ['[you]    emptied the vials, 10 free']);
  assert.deepEqual(lines('started', { settings: { surrogate: 'gp-matern', acquisition: 'ucb', params: { kappa: 2 } }, initX: [2, 25, 5, 18] }),
    ['[you]    start run: surrogate=gp-matern, acq=UCB(kappa=2), starts=2.000 25.000 5.000 18.000 ml']);
  assert.deepEqual(lines('started', { settings: { surrogate: 'random', acquisition: 'ei', params: { xi: 0.01 } }, initX: [2] }),
    ['[you]    start run: surrogate=random, starts=2.000 ml']);
  assert.deepEqual(lines('done', { best: 0.2121, ys: new Array(10), dyeUsed: 10, waterUsed: 104.62 }), ['[bo]     done: best=0.21 after 10 tests, dye 10.0 ml, water 104.6 ml']);
  assert.deepEqual(formatEvent('unknown', {}), []);
  assert.deepEqual(formatEvent('tell', { x: 1, y: 2, best: 2, remaining: 0 })[0].tag, 'bo');
});

test('a headless run: every tell line carries the engine history numbers', () => {
  const lab = createDilutionLab();
  const out = [];
  attachLog(lab, (l) => out.push(l));
  lab.start();
  while (lab.state !== 'done') {
    const r = lab.next();
    if (r.status === 'waiting') lab.addSupply(r.short);
    else lab.complete();
  }
  const tells = out.filter((l) => l.text.startsWith('tell('));
  const h = lab.optimizer.history;
  assert.equal(tells.length, 10);
  tells.forEach((l, i) => assert.ok(l.text.startsWith(`tell(x=${h[i].x[0].toFixed(3)}, y=${h[i].y.toFixed(2)})`), l.text));
  assert.ok(out.every((l) => /^\[(bo|bench|camera|you)\] +\S/.test(l.line) && l.line.indexOf(l.text) === 9));
});
