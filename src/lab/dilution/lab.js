// The dilution experiment: the generic run engine wired to the dilution problem, its robot script and its camera.
import { createLab } from '../engine.js';
import { getProblem, instantiate } from '../../problems/index.js';
import { dilutionRGB, labOf, deltaE76 } from '../../problems/color-model.js';
import { DILUTION_LAB } from './config.js';
import { buildScript } from './script.js';
import { DEFAULT_EQUIPMENT, hardwareRange, checkEquipment } from './equipment.js';

/** What the camera reports for a vial made with `water` ml: its Lab color, the target's, and ΔE (CIE76). */
export function readCamera(water, targetWater = DILUTION_LAB.targetVial.water) {
  const lab = labOf(dilutionRGB(water));
  const target = labOf(dilutionRGB(targetWater));
  return { lab, target, dE: deltaE76(lab, target) };
}

/**
 * The dilution problem for a run's settings: the water input spans the equipment's range (or settings.bounds, which
 * reproduces older runs, for example [[0, 30]]). Without either it is the problem's own 0 to 30 ml.
 */
export function makeDilutionProblem(settings = {}) {
  const p = instantiate(getProblem(DILUTION_LAB.problemId));
  const b = settings.bounds ? settings.bounds[0] : settings.equipment ? hardwareRange(settings.equipment, DILUTION_LAB.dyePerTest) : null;
  if (!b) return p;
  return { ...p, inputs: [{ ...p.inputs[0], min: b[0], max: b[1] }] };
}

/** overrides: optional config changes, for example { capacity: { dye: 6, water: 60 } } in a test. */
export function createDilutionLab(overrides = {}) {
  const config = {
    ...DILUTION_LAB,
    // Refuse equipment that cannot reach the target (explicit bounds are trusted: they reproduce older runs).
    validate: (s) => (!s.bounds && s.equipment ? checkEquipment(s.equipment, { targetWater: DILUTION_LAB.targetVial.water }).message : ''),
    // The terminal's setup line: the range and the equipment.
    describeSetup: (s, bounds) => {
      const [lo, hi] = bounds[0];
      const eq = s.bounds ? 'fixed range' : s.equipment ? `${s.equipment.vialSize} ml vial, smallest pipette volume ${s.equipment.pipetteMin} ml` : '';
      return `water range ${Number(lo.toFixed(2))} to ${Number(hi.toFixed(2))} ml${eq ? ` (${eq})` : ''}`;
    },
    ...overrides,
  };
  const lab = createLab({
    makeProblem: makeDilutionProblem,
    config,
    buildScript: ({ vialIndex, x }) => buildScript({ vialIndex, waterMl: x[0], dyeMl: config.dyePerTest, pipetteMax: config.pipetteMax }),
    camera: (x) => readCamera(x[0]),
  });
  lab.setSettings({ equipment: { ...DEFAULT_EQUIPMENT } });
  return lab;
}
