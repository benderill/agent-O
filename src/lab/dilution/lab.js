// The dilution experiment: the generic run engine wired to the dilution problem, its robot script and its camera.
import { createLab } from '../engine.js';
import { getProblem, instantiate } from '../../problems/index.js';
import { dilutionRGB, labOf, deltaE76 } from '../../problems/color-model.js';
import { DILUTION_LAB } from './config.js';
import { buildScript } from './script.js';
import { DEFAULT_EQUIPMENT, hardwareRange, checkEquipment } from './equipment.js';
import { validateRange } from './range.js';

/** What the camera reports for a vial made with `water` ml: its Lab color, the target's, and ΔE (CIE76). */
export function readCamera(water, targetWater = DILUTION_LAB.targetVial.water) {
  const lab = labOf(dilutionRGB(water));
  const target = labOf(dilutionRGB(targetWater));
  return { lab, target, dE: deltaE76(lab, target) };
}

/**
 * The dilution problem for a run's settings: the water input spans settings.bounds when given (it reproduces older
 * runs, for example [[0, 30]]), else the narrowed settings.searchRange (N3), else the equipment's range. Without any
 * of them it is the problem's own 0 to 30 ml.
 */
export function makeDilutionProblem(settings = {}) {
  const p = instantiate(getProblem(DILUTION_LAB.problemId));
  // An invalid search range (start() refuses it with a message) is drawn as the hardware range meanwhile.
  const sr = settings.searchRange;
  const srOk = sr && Number.isFinite(sr[0]) && Number.isFinite(sr[1]) && sr[0] < sr[1];
  const b = settings.bounds ? settings.bounds[0] : srOk ? sr : settings.equipment ? hardwareRange(settings.equipment, DILUTION_LAB.dyePerTest) : null;
  if (!b) return p;
  return { ...p, inputs: [{ ...p.inputs[0], min: b[0], max: b[1] }] };
}

/** overrides: optional config changes, for example { capacity: { dye: 6, water: 60 } } in a test. */
export function createDilutionLab(overrides = {}) {
  const config = {
    ...DILUTION_LAB,
    // Refuse equipment that cannot reach the target, and a search range outside the hardware range or too narrow
    // (explicit bounds are trusted: they reproduce older runs).
    validate: (s) => {
      if (s.bounds || !s.equipment) return '';
      const eq = checkEquipment(s.equipment, { targetWater: DILUTION_LAB.targetVial.water });
      if (!eq.ok) return eq.message;
      return s.searchRange ? validateRange(s.searchRange, eq.range) : '';
    },
    // The terminal's setup line: the range and the equipment.
    describeSetup: (s, bounds) => {
      const [lo, hi] = bounds[0];
      const f = (v) => Number(v.toFixed(2));
      const hw = s.equipment ? hardwareRange(s.equipment, DILUTION_LAB.dyePerTest) : null;
      const narrowed = !s.bounds && s.searchRange && hw ? `narrowed from ${f(hw[0])} to ${f(hw[1])} ml; ` : '';
      const eq = s.bounds ? 'fixed range' : s.equipment ? `${narrowed}${s.equipment.vialSize} ml vial, smallest pipette volume ${s.equipment.pipetteMin} ml` : '';
      return `water range ${f(lo)} to ${f(hi)} ml${eq ? ` (${eq})` : ''}`;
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
