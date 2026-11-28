// Constants for the dilution lab. See docs/lab-spec.md.
// Volumes are teaching units: one run uses 10 ml of dye and roughly 110 ml of water, so it needs about one
// refill of each.
import { LOW_FRACTION } from '../config.js';

export const DILUTION_LAB = Object.freeze({
  problemId: 'dilution',
  capacity: Object.freeze({ dye: 6, water: 60 }), // ml; reservoirs start full
  vials: 11, // vial 0 holds the target, vials 1 to 10 are tests
  testVials: 10,
  budget: 10, // tests per run
  fixedStart: Object.freeze([2, 25, 5, 18]), // ml of water for tests 1 to 4 when "same starting points" is on
  dyePerTest: 1, // ml
  lowFraction: LOW_FRACTION,
  storageKey: 'optlive.dilution.runs.v1',
});
