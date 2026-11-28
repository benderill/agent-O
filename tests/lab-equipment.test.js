import test from 'node:test';
import assert from 'node:assert/strict';
import { hardwareRange, checkEquipment, rangeText, VIAL_SIZES, PIPETTE_MINS, DEFAULT_EQUIPMENT } from '../src/lab/dilution/equipment.js';

test('the water range is [smallest pipette volume, vial size - 1 ml of dye]', () => {
  assert.deepEqual(hardwareRange({ vialSize: 30, pipetteMin: 0.1 }), [0.1, 29]);
  assert.deepEqual(hardwareRange({ vialSize: 5, pipetteMin: 0.1 }), [0.1, 4]);
  assert.deepEqual(hardwareRange({ vialSize: 20, pipetteMin: 1 }), [1, 19]);
  assert.deepEqual(hardwareRange({ vialSize: 10, pipetteMin: 0.5 }), [0.5, 9]);
  assert.equal(rangeText([0.1, 29]), 'Water range: 0.1 to 29 ml');
  assert.deepEqual({ ...DEFAULT_EQUIPMENT }, { vialSize: 30, pipetteMin: 0.1 });
});

test('combinations that cannot reach the 11 ml target are refused with a message', () => {
  for (const vialSize of VIAL_SIZES) {
    for (const pipetteMin of PIPETTE_MINS) {
      const c = checkEquipment({ vialSize, pipetteMin });
      assert.equal(c.ok, vialSize >= 20, `${vialSize} ml vial, ${pipetteMin} ml pipette`);
    }
  }
  assert.equal(checkEquipment({ vialSize: 5, pipetteMin: 0.1 }).message,
    'The target needs 11 ml of water, but a 5 ml vial holds at most 4 ml with the dye. Choose a 20 or 30 ml vial.');
  assert.equal(checkEquipment({ vialSize: 10, pipetteMin: 1 }).message,
    'The target needs 11 ml of water, but a 10 ml vial holds at most 9 ml with the dye. Choose a 20 or 30 ml vial.');
  assert.equal(checkEquipment({ vialSize: 7, pipetteMin: 0.1 }).ok, false);
});
