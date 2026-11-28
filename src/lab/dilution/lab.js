// The dilution lab: the generic run engine wired to the dilution problem, its robot script and its camera.
import { createLab } from '../engine.js';
import { getProblem, instantiate } from '../../problems/index.js';
import { dilutionRGB, labOf, deltaE76 } from '../../problems/color-model.js';
import { DILUTION_LAB } from './config.js';
import { buildScript } from './script.js';

/** What the camera reports for a vial made with `water` ml: its Lab color, the target's, and ΔE (CIE76). */
export function readCamera(water, targetWater = 11) {
  const lab = labOf(dilutionRGB(water));
  const target = labOf(dilutionRGB(targetWater));
  return { lab, target, dE: deltaE76(lab, target) };
}

export function createDilutionLab() {
  const makeProblem = () => instantiate(getProblem(DILUTION_LAB.problemId));
  const targetWater = makeProblem().optimum.x[0];
  return createLab({ makeProblem, config: DILUTION_LAB, buildScript, camera: (x) => readCamera(x, targetWater) });
}
