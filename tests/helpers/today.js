// The lab as it behaved before N2 (water range 0 to 30 ml, so the fixed start is exactly [2, 25, 5, 18]).
// Tests of engine mechanics pin this so they keep checking the same numbers; new behavior has its own tests.
import { createDilutionLab } from '../../src/lab/dilution/lab.js';

export const TODAY = Object.freeze({ bounds: [[0, 30]] });

/** A dilution lab with today's water range. */
export function todayLab(overrides) {
  const lab = createDilutionLab(overrides);
  lab.setSettings({ bounds: [[0, 30]] });
  return lab;
}
