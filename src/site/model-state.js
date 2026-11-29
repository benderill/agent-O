// The Model page sandbox's tests, as pure state functions (no DOM).
// A test is { ml, kind: 'design' | 'added' }; tests keep their order and are numbered 1..n. Its measured ΔE is
// trueDeltaE(ml) plus a fixed noise draw for its position (index) times the Noise sd, so moving the noise slider
// rescales the same draw. Each change returns { tests, prev, message }; prev is the list before the last change that
// added a test (for "Undo last test").
import { trueDeltaE } from './method-figure.js';
import { mulberry32, randn } from '../core/rng.js';
import { clampMl } from './init-designs.js';

export const MAX_TESTS = 12;
export const NOISE_SEED = 2026;
/** One standard normal draw per test position, fixed (seeded). */
export const NOISE_DRAWS = (() => {
  const rng = mulberry32(NOISE_SEED);
  return Array.from({ length: MAX_TESTS }, () => randn(rng));
})();

const tidy = (ml) => Math.round(clampMl(ml) * 10) / 10;
const ml1 = (v) => `${v.toFixed(1)} ml`;

/** The measured ΔE of the test at position i: never below 0, as the lab's camera. */
export const measure = (ml, i, noiseSd) => Math.max(0, trueDeltaE(ml) + noiseSd * NOISE_DRAWS[i]);

/** The tests with their measurements: [{ ml, kind, y }]. */
export const measured = (tests, noiseSd) => tests.map((t, i) => ({ ...t, y: measure(t.ml, i, noiseSd) }));

/** A test added by the student (click or typed); ignored at MAX_TESTS. */
export function add(tests, ml, kind = 'added') {
  const v = Number(ml);
  if (!Number.isFinite(v)) return { tests, prev: null, message: '' };
  if (tests.length >= MAX_TESTS) return { tests, prev: null, message: `${MAX_TESTS} tests is the most. Remove one first.` };
  const t = { ml: tidy(v), kind };
  return { tests: [...tests, t], prev: tests, message: `Added test ${tests.length + 1} at ${ml1(t.ml)}` };
}

/** Moving test i to ml (arrow keys move by 0.1 ml). */
export function move(tests, i, ml) {
  if (!(i >= 0 && i < tests.length)) return { tests, prev: null, message: '' };
  const w = tidy(ml);
  if (w === tests[i].ml) return { tests, prev: null, message: '' };
  const next = tests.map((t, k) => (k === i ? { ...t, ml: w } : t));
  return { tests: next, prev: null, message: `Moved test ${i + 1} to ${ml1(w)}` };
}

export function remove(tests, i) {
  if (!(i >= 0 && i < tests.length)) return { tests, prev: null, message: '' };
  return { tests: tests.filter((_, k) => k !== i), prev: null, message: `Removed test ${i + 1}` };
}

/** "Start with 4 …": replaces the tests with a design (kind 'design'). */
export function replaceWith(mls, name) {
  return { tests: mls.slice(0, MAX_TESTS).map((ml) => ({ ml: tidy(ml), kind: 'design' })), prev: null, message: `Started with ${mls.length} ${name} tests` };
}

export const clear = () => ({ tests: [], prev: null, message: 'All tests cleared' });

/** Undo the last added test: back to the list before it. */
export function undo(prev) {
  if (!prev) return null;
  return { tests: prev, prev: null, message: 'Undid the last test' };
}

/** The uncertainty minimization state: the share of the starting uncertainty removed (0 to 1), the goal and whether it is reached. */
export const GOAL = 0.9;
export function uncertaintyState(um, n) {
  const reached = n >= 2 && um >= GOAL - 1e-12;
  return { percent: Math.round(um * 100), reached, line: reached ? `Reached 90% with ${n} tests` : `Tests used: ${n}` };
}

/** x*: kept inside the equipment range, to 0.1 ml. */
export const clampXStar = (ml) => tidy(ml);
