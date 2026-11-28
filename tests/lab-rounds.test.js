// N5.1: tests per round. The plan of rounds for a budget.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planRounds, planText, roundStarts } from '../src/lab/rounds.js';

test('round planning: 10 tests in rounds of 1, 2 and 3', () => {
  assert.deepEqual(planRounds(10, 1), [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual(planRounds(10, 2), [2, 2, 2, 2, 2]);
  assert.deepEqual(planRounds(10, 3), [3, 3, 3, 1]);
  assert.equal(planText(planRounds(10, 3)), 'rounds: 3, 3, 3, 1');
  assert.deepEqual(roundStarts([3, 3, 3, 1]), [1, 4, 7, 10]);
  assert.throws(() => planRounds(10, 0), /whole number/);
});
