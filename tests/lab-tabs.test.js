// S4: the optimizer controls as tabs (src/lab/ui/model-tabs.js): labels from the registries, keys, neutral names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { modelTabs, acquisitionTabs, tabKey, splitLabel, RANDOM_TEXT } from '../src/lab/ui/model-tabs.js';
import { ACQUISITIONS } from '../src/acquisition/index.js';

test('model tabs: registry ids, name then kernel (or random search)', () => {
  assert.deepEqual(modelTabs(), [
    { id: 'gp-rbf', lines: ['Gaussian process', 'RBF'] },
    { id: 'gp-matern', lines: ['Gaussian process', 'Matérn 5/2'] },
    { id: 'random', lines: ['No model', 'random search'] },
  ]);
  assert.deepEqual(splitLabel('Plain'), ['Plain', '']);
});

test('acquisition tabs: name then short name; neutral parameter names', () => {
  assert.deepEqual(acquisitionTabs().map((t) => t.lines), [['Expected improvement', 'EI'], ['Probability of improvement', 'PI'], ['Upper confidence bound', 'UCB']]);
  assert.deepEqual(ACQUISITIONS.map((a) => a.params[0].label), ['Margin ξ', 'Margin ξ', 'Uncertainty weight κ']);
  assert.ok(ACQUISITIONS.every((a) => !/explor/i.test(a.params[0].label)));
  assert.equal(RANDOM_TEXT, 'Random search has no acquisition function: it picks any spot.');
});

test('tab keys: Left and Right wrap, Home and End jump, other keys do nothing', () => {
  assert.equal(tabKey('ArrowRight', 2, 3), 0);
  assert.equal(tabKey('ArrowLeft', 0, 3), 2);
  assert.equal(tabKey('Home', 2, 3), 0);
  assert.equal(tabKey('End', 0, 3), 2);
  assert.equal(tabKey('ArrowDown', 0, 3), null);
});
