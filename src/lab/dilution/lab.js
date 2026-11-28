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

export const makeDilutionProblem = () => instantiate(getProblem(DILUTION_LAB.problemId));

export function createDilutionLab() {
  return createLab({
    makeProblem: makeDilutionProblem,
    config: DILUTION_LAB,
    buildScript: ({ vialIndex, x }) => buildScript({ vialIndex, waterMl: x[0] }),
    camera: (x) => readCamera(x[0]),
  });
}
