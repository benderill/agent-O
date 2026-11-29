// C1: the site's shared water axis (src/site/water-axis.js) is the lab's axis.
import test from 'node:test';
import assert from 'node:assert/strict';
import { waterToU, uToWater, WATER_TICKS, LOG_AXIS_NOTE, WATER_INPUT } from '../src/site/water-axis.js';
import * as lab from '../src/lab/dilution/plots.js';

test('the mapping is the lab\'s log1p mapping and round-trips', () => {
  assert.equal(WATER_INPUT, lab.WATER_INPUT);
  for (const ml of [0, 0.1, 1, 3, 10, 11, 29, 30]) assert.equal(waterToU(ml), lab.waterToU(ml));
  for (const ml of [0.1, 1, 3, 10, 29]) assert.ok(Math.abs(uToWater(waterToU(ml)) - ml) < 1e-12, `${ml}`);
  assert.equal(waterToU(0), 0);
  assert.ok(Math.abs(waterToU(30) - 1) < 1e-12);
  assert.ok(waterToU(3) > 0.4, 'stretched at the low end: 3 ml is past 40% of the axis');
});

test('the ticks are the lab\'s, and the note reads as agreed', () => {
  assert.deepEqual([...WATER_TICKS], lab.ticksFor(lab.WATER_INPUT));
  assert.deepEqual([...WATER_TICKS], [0, 1, 3, 10, 30]);
  assert.ok(Object.isFrozen(WATER_TICKS));
  assert.equal(LOG_AXIS_NOTE, 'The water axis is stretched at the low end: the first few ml change the color much more than the last few.');
});
