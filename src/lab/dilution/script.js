// The robot's actions for one dilution test, in order. The scene plays them; the engine updates supplies and
// the log as each one starts or ends. Data only, no DOM.
//
// The pipette holds at most `pipetteMax` ml, so a larger transfer is split into ceil(volume / pipetteMax) trips of
// equal size (9.97 ml is 4.985 + 4.985, never a tiny remainder). A transfer of 0 ml makes no trip at all.
//
// Action shapes:
//   { type: 'move', to: 'dye' | 'water' | 'vial' | 'home', vial? }
//   { type: 'dip', into: 'dye' | 'water' | 'vial', vial? }
//   { type: 'aspirate', liquid: 'dye' | 'water', ml, trip, trips }
//   { type: 'lift' }
//   { type: 'dispense', liquid: 'dye' | 'water', ml, vial, trip, trips }
//   { type: 'mix', vial }
//   { type: 'camera', vials: [0, k] }      0 is the target vial
import { DILUTION_LAB } from './config.js';

/** Equal trips for a transfer: [ml per trip...], summing exactly to `ml`. Empty for 0 ml. */
export function splitTrips(ml, pipetteMax) {
  if (!(pipetteMax > 0)) throw new Error(`pipetteMax must be positive, got ${pipetteMax}`);
  if (ml <= 0) return [];
  const n = Math.ceil(ml / pipetteMax - 1e-9);
  const each = ml / n;
  return Array.from({ length: n }, (_, i) => (i < n - 1 ? each : ml - each * (n - 1)));
}

/** vialIndex: 1 to 10, the empty test vial. waterMl: the water the optimizer chose. */
export function buildScript({ vialIndex, waterMl, dyeMl = DILUTION_LAB.dyePerTest, pipetteMax = DILUTION_LAB.pipetteMax }) {
  if (!(Number.isInteger(vialIndex) && vialIndex >= 1 && vialIndex <= DILUTION_LAB.testVials)) {
    throw new Error(`vialIndex must be 1 to ${DILUTION_LAB.testVials}, got ${vialIndex}`);
  }
  if (!(waterMl >= 0) || !Number.isFinite(waterMl)) throw new Error(`waterMl must be a non-negative number, got ${waterMl}`);
  const k = vialIndex;
  const transfer = (liquid, ml) => {
    const trips = splitTrips(ml, pipetteMax);
    return trips.flatMap((v, i) => [
      { type: 'move', to: liquid },
      { type: 'dip', into: liquid },
      { type: 'aspirate', liquid, ml: v, trip: i + 1, trips: trips.length },
      { type: 'lift' },
      { type: 'move', to: 'vial', vial: k },
      { type: 'dip', into: 'vial', vial: k },
      { type: 'dispense', liquid, ml: v, vial: k, trip: i + 1, trips: trips.length },
      { type: 'lift' },
    ]);
  };
  return [
    ...transfer('dye', dyeMl), // dye first, into the empty vial
    ...transfer('water', waterMl),
    { type: 'mix', vial: k },
    { type: 'camera', vials: [0, k] },
    { type: 'move', to: 'home' },
  ];
}
