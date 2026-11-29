// Constants for the dilution lab. See docs/lab-spec.md.
// Volumes are teaching units: a run uses 10 ml of dye and about 105 to 116 ml of water, so a typical run needs
// no refill.
import { LOW_FRACTION } from '../config.js';

const TARGET_WATER_ML = 11; // the same target as src/problems/dilution.js (tested)

export const DILUTION_LAB = Object.freeze({
  problemId: 'dilution',
  capacity: Object.freeze({ dye: 20, water: 120 }), // ml; reservoirs start full
  vials: 11, // vial 0 holds the target, vials 1 to 10 are tests
  testVials: 10,
  budget: 10, // tests per run
  fixedStart: Object.freeze([2, 25, 5, 18]), // ml of water for tests 1 to 4 when "same starting points" is on
  startPoints: Object.freeze([[2], [25], [5], [18]]), // the same, as points (one value per input)
  dyePerTest: 1, // ml
  pipetteMax: 5, // ml the pipette holds at once; larger transfers take several trips
  targetVial: Object.freeze({ dye: 1, water: TARGET_WATER_ML }),
  lowFraction: LOW_FRACTION,
  noiseFloor: 0, // a color distance is never below 0, also with measurement noise
  // S7: v2 since the lab was simplified; runs saved under v1 (with equipment, range, reuse, batch) are ignored, not deleted.
  storageKey: 'optlive.dilution.runs.v2',
});
