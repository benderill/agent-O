import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScript, splitTrips } from '../src/lab/dilution/script.js';
import { DILUTION_LAB } from '../src/lab/dilution/config.js';

const MAX = DILUTION_LAB.pipetteMax;
const short = (a) => [a.type, a.to ?? a.into ?? a.liquid ?? '', a.vial ?? '', a.ml ?? '', a.trip ? `${a.trip}/${a.trips}` : ''].join(':');
const trips = (s, liquid) => s.filter((a) => a.type === 'aspirate' && a.liquid === liquid);

test('the pipette holds 5 ml, a config value', () => {
  assert.equal(MAX, 5);
});

test('one test within the pipette size: dye, then water, mix, camera on target then test vial, home', () => {
  const s = buildScript({ vialIndex: 5, waterMl: 4.5 });
  assert.deepEqual(s.map(short), [
    'move:dye:::', 'dip:dye:::', 'aspirate:dye::1:1/1', 'lift::::', 'move:vial:5::', 'dip:vial:5::', 'dispense:dye:5:1:1/1', 'lift::::',
    'move:water:::', 'dip:water:::', 'aspirate:water::4.5:1/1', 'lift::::', 'move:vial:5::', 'dip:vial:5::', 'dispense:water:5:4.5:1/1', 'lift::::',
    'mix::5::', 'camera::::', 'move:home:::',
  ]);
  assert.deepEqual(s.find((a) => a.type === 'camera').vials, [0, 5]);
});

test('a larger transfer is split into equal trips, each the full move-dip-aspirate-lift-move-dip-dispense-lift sequence', () => {
  const s = buildScript({ vialIndex: 3, waterMl: 9.97 });
  const w = trips(s, 'water');
  assert.deepEqual(w.map((a) => [a.trip, a.trips]), [[1, 2], [2, 2]]);
  assert.ok(Math.abs(w[0].ml - 4.985) < 1e-12 && Math.abs(w[1].ml - 4.985) < 1e-12, 'equal halves, no tiny remainder');
  const water = s.slice(8, 8 + 16).map(short);
  assert.deepEqual(water.slice(0, 8), ['move:water:::', 'dip:water:::', `aspirate:water::${w[0].ml}:1/2`, 'lift::::', 'move:vial:3::', 'dip:vial:3::', `dispense:water:3:${w[0].ml}:1/2`, 'lift::::']);
  assert.equal(water[10], `aspirate:water::${w[1].ml}:2/2`);
});

test('every aspirate is at most the pipette size, and the trips add up to the requested volume', () => {
  for (const w of [0.001, 1, 4.999, 5, 5.001, 9.97, 10, 12.3, 18, 25, 29.999, 30]) {
    const s = buildScript({ vialIndex: 1, waterMl: w });
    const asp = trips(s, 'water');
    const disp = s.filter((a) => a.type === 'dispense' && a.liquid === 'water');
    assert.ok(asp.every((a) => a.ml <= MAX + 1e-12), `${w} ml: a trip over ${MAX} ml`);
    assert.ok(Math.abs(asp.reduce((t, a) => t + a.ml, 0) - w) < 1e-12, `${w} ml: trips do not add up`);
    assert.deepEqual(disp.map((a) => a.ml), asp.map((a) => a.ml), 'each trip dispenses what it took');
    assert.equal(asp.length, Math.ceil(w / MAX - 1e-9));
    const sizes = asp.map((a) => a.ml);
    assert.ok(Math.max(...sizes) - Math.min(...sizes) < 1e-12, `${w} ml: trips not equal`);
    assert.deepEqual(trips(s, 'dye').map((a) => [a.ml, a.trips]), [[1, 1]], 'dye stays one 1 ml trip');
  }
});

test('a 0 ml water test has no water trip at all', () => {
  const s = buildScript({ vialIndex: 2, waterMl: 0 });
  assert.equal(s.filter((a) => a.liquid === 'water' || a.to === 'water' || a.into === 'water').length, 0);
  assert.deepEqual(splitTrips(0, MAX), []);
  assert.equal(s.at(-2).type, 'camera');
});

test('the fixed starting design [2, 25, 5, 18] takes 1, 5, 1 and 4 water trips', () => {
  assert.deepEqual([2, 25, 5, 18].map((w) => trips(buildScript({ vialIndex: 1, waterMl: w }), 'water').length), [1, 5, 1, 4]);
});

test('every dip is followed by a lift before the next move, and the tip is up at the end', () => {
  for (const w of [0, 3, 18, 30]) {
    const s = buildScript({ vialIndex: 10, waterMl: w });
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
  }
});

test('rejects vials outside 1 to 10, bad volumes and a bad pipette size', () => {
  assert.throws(() => buildScript({ vialIndex: 0, waterMl: 3 }), /vialIndex/);
  assert.throws(() => buildScript({ vialIndex: 11, waterMl: 3 }), /vialIndex/);
  assert.throws(() => buildScript({ vialIndex: 2, waterMl: -1 }), /waterMl/);
  assert.throws(() => buildScript({ vialIndex: 2, waterMl: NaN }), /waterMl/);
  assert.throws(() => splitTrips(3, 0), /pipetteMax/);
});
