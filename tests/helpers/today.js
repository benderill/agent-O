// The lab with its fixed water range, 0 to 30 ml (the problem's own), so the fixed start is exactly [2, 25, 5, 18].
// Kept as a helper so the engine tests read as they did before the lab was simplified.
import { createDilutionLab } from '../../src/lab/dilution/lab.js';

export const TODAY = Object.freeze({});

/** A dilution lab (its range is always 0 to 30 ml). */
export function todayLab(overrides) {
  return createDilutionLab(overrides);
}
