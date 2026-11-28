// The robot's actions for one dilution test, in order. The scene plays them; the engine updates supplies and
// the log as each one starts or ends. Data only, no DOM.
//
// Action shapes:
//   { type: 'move', to: 'dye' | 'water' | 'vial' | 'home', vial? }
//   { type: 'dip', into: 'dye' | 'water' | 'vial', vial? }
//   { type: 'aspirate', liquid: 'dye' | 'water', ml }
//   { type: 'lift' }
//   { type: 'dispense', liquid: 'dye' | 'water', ml, vial }
//   { type: 'mix', vial }
//   { type: 'camera', vials: [0, k] }      0 is the target vial
import { DILUTION_LAB } from './config.js';

/** vialIndex: 1 to 10, the empty test vial. waterMl: the water the optimizer chose. */
export function buildScript({ vialIndex, waterMl, dyeMl = DILUTION_LAB.dyePerTest }) {
  if (!(Number.isInteger(vialIndex) && vialIndex >= 1 && vialIndex <= DILUTION_LAB.testVials)) {
    throw new Error(`vialIndex must be 1 to ${DILUTION_LAB.testVials}, got ${vialIndex}`);
  }
  if (!(waterMl >= 0) || !Number.isFinite(waterMl)) throw new Error(`waterMl must be a non-negative number, got ${waterMl}`);
  const k = vialIndex;
  const transfer = (liquid, ml) => [
    { type: 'move', to: liquid },
    { type: 'dip', into: liquid },
    { type: 'aspirate', liquid, ml },
    { type: 'lift' },
    { type: 'move', to: 'vial', vial: k },
    { type: 'dip', into: 'vial', vial: k },
    { type: 'dispense', liquid, ml, vial: k },
    { type: 'lift' },
  ];
  return [
    ...transfer('dye', dyeMl), // dye first, into the empty vial
    ...transfer('water', waterMl),
    { type: 'mix', vial: k },
    { type: 'camera', vials: [0, k] },
    { type: 'move', to: 'home' },
  ];
}
