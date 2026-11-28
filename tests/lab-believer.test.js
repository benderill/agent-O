// N5.2: proposing a round with the kriging believer, in the Optimizer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Optimizer } from '../src/optimizer.js';
import { getProblem, instantiate } from '../src/problems/index.js';
import { getSurrogate } from '../src/surrogates/index.js';

const problem = instantiate(getProblem('dilution'));
const opt6 = () => {
  const opt = new Optimizer({ problem, initX: [[2], [25], [5], [18], [10], [0.5]], budget: 10, seed: 1 });
  for (let i = 0; i < 6; i++) opt.step();
  return opt;
};

test('a round of 3: different points, the 2nd and 3rd tagged believer; one real fit', () => {
  const opt = opt6();
  const fits = opt.fits;
  const props = opt.proposeBatch(3);
  assert.equal(props.length, 3);
  assert.deepEqual(props.map((p) => p.believer), [false, true, true]);
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) assert.ok(Math.abs(props[i].u[0] - props[j].u[0]) > 0.005, `${props.map((p) => p.u[0])}`);
  assert.ok(opt.fits - fits <= 1, 'at most one fit to real data');
  assert.equal(opt.data.length, 6, 'the believed points are dropped afterwards');
});

test('the first pick of a round is the single-test pick; a round of 1 is the usual proposal', () => {
  const opt = opt6();
  assert.deepEqual(opt.proposeBatch(1)[0].u, opt.propose().u);
  assert.deepEqual(opt.proposeBatch(3)[0].u, opt.propose().u);
});

test('the GP can be refit with a given length scale (the believer keeps the round model length scale)', () => {
  const gp = getSurrogate('gp-rbf');
  const X = [[0.1], [0.4], [0.8]];
  const free = gp.fit(X, [3, 1, 2]);
  const fixed = gp.fit(X, [3, 1, 2], { lengthscale: 0.6 });
  assert.equal(fixed.lengthscale, 0.6);
  assert.notEqual(free.lengthscale, undefined);
});

test('step({ x }) records a point chosen earlier', () => {
  const opt = opt6();
  const rec = opt.step({ x: [11] });
  assert.deepEqual(rec.x, [11]);
  assert.equal(rec.source, 'batch');
});
