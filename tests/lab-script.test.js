import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScript } from '../src/lab/dilution/script.js';

const short = (a) => [a.type, a.to ?? a.into ?? a.liquid ?? '', a.vial ?? '', a.ml ?? ''].join(':');

test('one test: dye into the empty vial, then water, mix, camera on target then test vial, home', () => {
  const s = buildScript({ vialIndex: 5, waterMl: 9.31 });
  assert.deepEqual(s.map(short), [
    'move:dye::', 'dip:dye::', 'aspirate:dye::1', 'lift:::', 'move:vial:5:', 'dip:vial:5:', 'dispense:dye:5:1', 'lift:::',
    'move:water::', 'dip:water::', 'aspirate:water::9.31', 'lift:::', 'move:vial:5:', 'dip:vial:5:', 'dispense:water:5:9.31', 'lift:::',
    'mix::5:', 'camera:::', 'move:home::',
  ]);
  assert.deepEqual(s.find((a) => a.type === 'camera').vials, [0, 5]);
});

test('dye is exactly 1 ml and water equals the input', () => {
  for (const w of [0, 2, 11, 29.999]) {
    const s = buildScript({ vialIndex: 1, waterMl: w });
    const vol = (type, liquid) => s.filter((a) => a.type === type && a.liquid === liquid).map((a) => a.ml);
    assert.deepEqual(vol('aspirate', 'dye'), [1]);
    assert.deepEqual(vol('dispense', 'dye'), [1]);
    assert.deepEqual(vol('aspirate', 'water'), [w]);
    assert.deepEqual(vol('dispense', 'water'), [w]);
  }
});

test('every dip is followed by a lift before the next move, and the tip is up at the end', () => {
  const s = buildScript({ vialIndex: 10, waterMl: 18 });
  let down = false;
  for (const a of s) {
    if (a.type === 'dip') {
      assert.ok(!down, 'dip while already down');
      down = true;
    } else if (a.type === 'lift') {
      assert.ok(down, 'lift without a dip');
      down = false;
    } else if (a.type === 'move' || a.type === 'mix' || a.type === 'camera') {
      assert.ok(!down, `${a.type} while the tip is down`);
    }
  }
  assert.ok(!down);
  assert.equal(s.filter((a) => a.type === 'dip').length, s.filter((a) => a.type === 'lift').length);
});

test('rejects vials outside 1 to 10 and bad volumes', () => {
  assert.throws(() => buildScript({ vialIndex: 0, waterMl: 3 }), /vialIndex/);
  assert.throws(() => buildScript({ vialIndex: 11, waterMl: 3 }), /vialIndex/);
  assert.throws(() => buildScript({ vialIndex: 2, waterMl: -1 }), /waterMl/);
  assert.throws(() => buildScript({ vialIndex: 2, waterMl: NaN }), /waterMl/);
});
