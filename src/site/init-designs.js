// The four ways to pick the first tests, as shown on initialize.html. Pure functions, no DOM.
// Fixed and Latin hypercube are what the lab offers; Random and Sobol exist only as pictures on this page (they are
// not added to the lab). Positions are chosen on the unit axis and mapped to ml with the site's water axis
// (src/site/water-axis.js, the lab's log1p scale), then kept inside the equipment's range.
import { mulberry32 } from '../core/rng.js';
import { latinHypercube } from '../optimizer.js';
import { DILUTION_LAB } from '../lab/dilution/config.js';
import { DEFAULT_EQUIPMENT, hardwareRange } from '../lab/dilution/equipment.js';
import { waterToU, uToWater } from './water-axis.js';

/** The equipment's water range, [0.1, 29] ml by default. */
export const BOUNDS = hardwareRange(DEFAULT_EQUIPMENT, DILUTION_LAB.dyePerTest);
export const N_MIN = 2;
export const N_MAX = 6;

export const clampMl = (ml) => Math.min(BOUNDS[1], Math.max(BOUNDS[0], ml));
const toMl = (u) => clampMl(uToWater(u));

/** Fixed: the lab's starting tests (2, 25, 5, 18 ml) for n = 4; for other n the first n of 2, 25, 5, 18, 10, 1. */
export const FIXED_EXTENDED = [...DILUTION_LAB.fixedStart, 10, 1];
export function fixedTests(n) {
  return n === DILUTION_LAB.fixedStart.length ? [...DILUTION_LAB.fixedStart] : FIXED_EXTENDED.slice(0, n);
}

/** Random: n independent uniform positions on the unit axis, from a seeded generator. */
export function randomTests(n, seed) {
  const rng = mulberry32(seed);
  return Array.from({ length: n }, () => toMl(rng()));
}

/** Latin hypercube: n equal slices of the unit axis, one random position in each (the optimizer's own function).
 *  Its stream is offset from Random's so that the same seed does not give related pictures. */
export function lhsTests(n, seed) {
  return latinHypercube(n, 1, mulberry32(seed + 1000)).map(([u]) => toMl(u));
}

/** Sobol: an illustration of a scrambled Sobol sequence in one input, not the engine's (the lab has none): with one
 *  input the first n points of such a sequence are one per slice, at the same offset in every slice. */
export function sobolTests(n) {
  return Array.from({ length: n }, (_, i) => toMl((i + 0.4) / n));
}

/** The largest gap between tests on the unit axis, counting the edges 0 and 1. */
export function largestGap(waters) {
  const us = [0, ...waters.map(waterToU).sort((a, b) => a - b), 1];
  let g = 0;
  for (let i = 1; i < us.length; i++) g = Math.max(g, us[i] - us[i - 1]);
  return g;
}

/** The first seed (from 1, up to 200) where Random leaves a gap above 0.42 and Latin hypercube none above 0.34, so
 *  the first view shows the difference. 1 if none qualifies. */
export function firstSeed(n = DILUTION_LAB.startPoints.length, { randomAbove = 0.42, lhsBelow = 0.34, tries = 200 } = {}) {
  for (let s = 1; s <= tries; s++) if (largestGap(randomTests(n, s)) > randomAbove && largestGap(lhsTests(n, s)) < lhsBelow) return s;
  return 1;
}

/** All four designs for n tests; seed drives Random and Latin hypercube. */
export function designs(n, seed) {
  return { fixed: fixedTests(n), random: randomTests(n, seed), lhs: lhsTests(n, seed), sobol: sobolTests(n) };
}
