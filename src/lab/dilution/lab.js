// The dilution experiment: the generic run engine wired to the dilution problem, its robot script and its camera.
import { createLab } from '../engine.js';
import { getProblem, instantiate } from '../../problems/index.js';
import { dilutionRGB, labOf, deltaE76 } from '../../problems/color-model.js';
import { DILUTION_LAB } from './config.js';
import { buildScript } from './script.js';

/** What the camera reports for a vial made with `water` ml: its Lab color, the target's, and ΔE (CIE76). */
export function readCamera(water, targetWater = DILUTION_LAB.targetVial.water) {
  const lab = labOf(dilutionRGB(water));
  const target = labOf(dilutionRGB(targetWater));
  return { lab, target, dE: deltaE76(lab, target) };
}

/** The dilution problem: water from 0 to 30 ml on the log1p axis, searched in full (fixed by the bench). */
export function makeDilutionProblem() {
  return instantiate(getProblem(DILUTION_LAB.problemId));
}

/** overrides: optional config changes, for example { capacity: { dye: 6, water: 60 } } in a test. */
export function createDilutionLab(overrides = {}) {
  const config = {
    ...DILUTION_LAB,
    ...overrides,
  };
  const lab = createLab({
    makeProblem: makeDilutionProblem,
    config,
    buildScript: ({ vialIndex, x }) => buildScript({ vialIndex, waterMl: x[0], dyeMl: config.dyePerTest, pipetteMax: config.pipetteMax }),
    camera: (x) => readCamera(x[0]),
  });
  return lab;
}
