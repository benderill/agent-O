import { todayLab, TODAY } from './helpers/today.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { formatEvent, attachLog } from '../src/lab/log.js';
import { createDilutionLab } from '../src/lab/dilution/lab.js';

const lines = (ev, d) => formatEvent(ev, d).map((l) => l.line);
const ml = ['ml'];

test('the spec examples, with the spec numbers', () => {
  assert.deepEqual(lines('fit', { kernel: 'RBF', lengthscale: 0.3104, jitter: 1e-4, n: 4 }), ['[bo]     fit GP(kernel=RBF, lengthscale=0.31, jitter=1e-4) on n=4']);
  assert.deepEqual(lines('acq', { label: 'EI', best: 4.1234, x: [9.31], units: ml, value: 0.41812 }), ['[bo]     acq=EI best_f=4.12 argmax x=9.310 ml value=0.418']);
  assert.deepEqual(lines('aspirate', { liquid: 'dye', ml: 1, vial: 5, level: 3 }), ['[bench]  aspirate(dye, 1.000 ml) -> vial 5 | dye 3.0 ml']);
  assert.deepEqual(lines('dispense', { liquid: 'water', ml: 4.655, vial: 5, trip: 1, trips: 1 }), ['[bench]  dispense(water, 4.655 ml) -> vial 5']);
  assert.deepEqual(lines('aspirate', { liquid: 'water', ml: 4.655, vial: 5, level: 45.7, trip: 1, trips: 2 }), ['[bench]  aspirate(water, 4.655 ml) -> vial 5 | water 45.7 ml (trip 1 of 2)']);
  assert.deepEqual(lines('dispense', { liquid: 'water', ml: 4.655, vial: 5, trip: 2, trips: 2 }), ['[bench]  dispense(water, 4.655 ml) -> vial 5 (trip 2 of 2)']);
  assert.deepEqual(lines('camera', { lab: [78.21, -2.12, -14.83], target: [81.49, -1.04, -10.9], dE: 5.1404 }), ['[camera] Lab=(78.2, -2.1, -14.8) target=(81.5, -1.0, -10.9) dE76=5.14']);
  assert.deepEqual(lines('tell', { x: [9.31], units: ml, y: 5.1404, best: 4.1234, remaining: 5 }), ['[bo]     tell(x=9.310, y=5.14) best=4.12 remaining=5']);
  assert.deepEqual(lines('short', { short: ['dye'], have: { dye: 0.6 }, need: { dye: 1 } }), ['[bench]  dye reservoir has 0.6 ml, needs 1.000 ml', '[bench]  paused: add dye to continue']);
  assert.deepEqual(lines('added', { kind: 'dye', level: 6 }), ['[you]    added dye, reservoir now 6.0 ml']);
  assert.deepEqual(lines('cancelled', { tests: 4 }), ['[you]    run cancelled after 4 tests']);
  assert.deepEqual(lines('start-point', { i: 3, of: 4, x: [7], units: ml }), ['[bo]     start point 3 of 4: x=7.000 ml']);
  assert.deepEqual(lines('random', { x: [12.1304], units: ml }), ['[bo]     random x=12.130 ml']);
});

test('both shortages in one stop, the bound note, and the seed on the first [bo] line', () => {
  assert.deepEqual(lines('short', { short: ['dye', 'water'], have: { dye: 0, water: 0.04 }, need: { dye: 1, water: 11.161 } }), [
    '[bench]  dye reservoir has 0.0 ml, needs 1.000 ml',
    '[bench]  water reservoir has 0.0 ml, needs 11.161 ml',
    '[bench]  paused: add dye and water to continue',
  ]);
  assert.deepEqual(lines('bound', { side: 'lower', name: 'Water', value: 0, unit: 'ml', acquisitionLabel: 'Expected improvement', dims: 1 }),
    ['[bo]     proposal at lower bound (0 ml): expected improvement is highest in the unexplored region']);
  assert.deepEqual(lines('bound', { side: 'upper', name: 'Yellow', value: 6, unit: 'ml', acquisitionLabel: 'Upper confidence bound', dims: 2 }),
    ['[bo]     proposal at upper bound of Yellow (6 ml): upper confidence bound is highest in the unexplored region']);
  assert.deepEqual(lines('start-point', { i: 1, of: 4, x: [2], units: ml, seed: 1, sameStart: true }), ['[bo]     start point 1 of 4: x=2.000 ml (fixed start, seed 1)']);
  assert.deepEqual(lines('start-point', { i: 1, of: 4, x: [6.4], units: ml, seed: 3, sameStart: false }), ['[bo]     start point 1 of 4: x=6.400 ml (seeded start, seed 3)']);
});

test('points with several inputs', () => {
  assert.deepEqual(lines('tell', { x: [1, 2.5], units: ['ml', 'ml'], y: 0.5, best: 0.5, remaining: 3 }), ['[bo]     tell(x=(1.000, 2.500), y=0.50) best=0.50 remaining=3']);
  assert.deepEqual(lines('random', { x: [1, 2.5], units: ['ml', 'ml'] }), ['[bo]     random x=(1.000, 2.500)']);
  assert.deepEqual(lines('started', { settings: { surrogate: 'random', acquisition: 'ei', params: {} }, initX: [[1, 2], [3, 4]], units: ['ml', 'ml'] }),
    ['[you]    start run: surrogate=random, starts=(1.000, 2.000) (3.000, 4.000)']);
});

test('the other events', () => {
  assert.deepEqual(lines('cancelled', { tests: 1 }), ['[you]    run cancelled after 1 test']);
  assert.deepEqual(lines('paused', {}), ['[you]    paused']);
  assert.deepEqual(lines('resumed', {}), ['[you]    resumed']);
  assert.deepEqual(lines('notice', { message: 'Cancel the run first.' }), ['[you]    Cancel the run first.']);
  assert.deepEqual(lines('emptied', { free: 10 }), ['[you]    emptied the vials, 10 free']);
  assert.deepEqual(lines('started', { settings: { surrogate: 'gp-matern', acquisition: 'ucb', params: { kappa: 2 } }, initX: [[2], [25], [5], [18]], units: ml }),
    ['[you]    start run: surrogate=gp-matern, acq=UCB(kappa=2), starts=2.000 25.000 5.000 18.000 ml']);
  assert.deepEqual(lines('done', { best: 0.2121, ys: new Array(10), used: { dye: 10, water: 104.62 } }), ['[bo]     done: best=0.21 after 10 tests, used dye 10.0 ml, water 104.6 ml']);
  assert.deepEqual(formatEvent('unknown', {}), []);
});

test('a headless run: every tell line carries the engine history numbers', () => {
  const lab = todayLab();
  const out = [];
  attachLog(lab, (l) => out.push(l));
  lab.start();
  while (lab.state !== 'done') {
    const r = lab.next();
    if (r.status === 'waiting') r.short.forEach((k) => lab.addSupply(k));
    else lab.complete();
  }
  const tells = out.filter((l) => l.text.startsWith('tell('));
  const h = lab.optimizer.history;
  assert.equal(tells.length, 10);
  tells.forEach((l, i) => assert.ok(l.text.startsWith(`tell(x=${h[i].x[0].toFixed(3)}, y=${h[i].y.toFixed(2)})`), l.text));
  assert.ok(out.every((l) => /^\[(bo|bench|camera|you)\] +\S/.test(l.line) && l.line.indexOf(l.text) === 9));
  assert.ok(out.some((l) => l.text.startsWith('proposal at lower bound (0 ml)')));
  assert.ok(out.filter((l) => l.text.startsWith('dispense(')).every((l) => !l.text.includes('|')), 'no reservoir level on dispense lines');
});
