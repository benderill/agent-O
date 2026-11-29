import test from 'node:test';
import assert from 'node:assert/strict';
import { Optimizer } from '../src/optimizer.js';
import { getProblem, instantiate } from '../src/problems/index.js';

const dilution = () => instantiate(getProblem('dilution'));

test('initX: the given starting points are evaluated first, exactly and in order, then the model picks', () => {
  const opt = new Optimizer({ problem: dilution(), initX: [[2], [25], [5], [18]], budget: 10 });
  assert.equal(opt.nInit, 4);
  opt.runToBudget();
  assert.deepEqual(opt.history.slice(0, 4).map((h) => h.x), [[2], [25], [5], [18]]);
  assert.deepEqual(opt.history.slice(0, 4).map((h) => h.source), ['init', 'init', 'init', 'init']);
  assert.ok(opt.history.slice(4).every((h) => h.source === 'model'), 'tests 5 to 10 are chosen by the model');
  assert.equal(opt.history.length, 10);
  const starts = new Set(['2', '25', '5', '18']);
  assert.ok(opt.history.slice(4).every((h) => !starts.has(String(h.x[0]))), 'no starting point is repeated');
});

test('initX: the same starts for every seed and surrogate; different seeds still differ without initX', () => {
  for (const surrogate of ['gp-rbf', 'gp-matern', 'random']) {
    for (const seed of [1, 2]) {
      const opt = new Optimizer({ problem: dilution(), surrogate, seed, initX: [[2], [25], [5], [18]], budget: 4 });
      opt.runToBudget();
      assert.deepEqual(opt.history.map((h) => h.x[0]), [2, 25, 5, 18]);
    }
  }
  const a = new Optimizer({ problem: dilution(), seed: 1, budget: 2 });
  const b = new Optimizer({ problem: dilution(), seed: 2, budget: 2 });
  a.runToBudget();
  b.runToBudget();
  assert.notDeepEqual(a.history.map((h) => h.x), b.history.map((h) => h.x));
});

test('initX: rejects points with the wrong number of inputs', () => {
  assert.throws(() => new Optimizer({ problem: dilution(), initX: [[2, 3]] }), /initX/);
  assert.throws(() => new Optimizer({ problem: dilution(), initX: [] }), /initX/);
});

test('initData: model data from the start, outside history and the budget (used by the site pages)', () => {
  const problem = instantiate(getProblem('dilution'));
  const opt = new Optimizer({ problem, budget: 3, nInit: 0, initData: [{ x: [9], y: 2 }, { x: [12], y: 1.5 }] });
  assert.equal(opt.history.length, 0);
  assert.equal(opt.data.length, 2);
  assert.equal(opt.incumbent.y, 1.5, 'the incumbent includes the prior data');
  assert.ok(opt.model(), 'two prior points are enough for a model');
  opt.runToBudget();
  assert.equal(opt.history.length, 3, 'the budget counts only new evaluations');
  assert.deepEqual(opt.history.map((h) => h.source), ['model', 'model', 'model']);
  assert.throws(() => new Optimizer({ problem, initData: [{ x: [1, 2], y: 1 }] }), /initData/);
});
