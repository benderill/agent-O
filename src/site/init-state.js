// The student's picks on initialize.html, as pure state functions (no DOM). Picks are water amounts in ml, kept in
// the order they were placed and numbered 1..n; at most N of them. Each function returns { picks, message } where
// message is what the live region announces ('' when nothing changed).
import { uToWater } from './water-axis.js';
import { clampMl } from './init-designs.js';

const tidy = (ml) => Math.round(clampMl(ml) * 10) / 10; // inside the equipment range, to 0.1 ml like the inputs
const ml = (v) => `${String(v)} ml`;

/** A click at u (0 to 1 on the water axis): a new test at uToWater(u), unless N tests are placed already. */
export function place(picks, u, n) {
  if (picks.length >= n || !(u >= 0 && u <= 1)) return { picks, message: '' };
  const w = tidy(uToWater(u));
  return { picks: [...picks, w], message: `Placed test ${picks.length + 1} at ${ml(w)}` };
}

/** Typing a value for test i: moves it, or (for an empty slot) adds it as the next test. Not a number: nothing. */
export function move(picks, i, value, n) {
  const v = Number(value);
  if (value === '' || value == null || !Number.isFinite(v)) return { picks, message: '' };
  const w = tidy(v);
  if (i < picks.length) {
    if (picks[i] === w) return { picks, message: '' };
    const next = [...picks];
    next[i] = w;
    return { picks: next, message: `Moved test ${i + 1} to ${ml(w)}` };
  }
  if (picks.length >= n) return { picks, message: '' };
  return { picks: [...picks, w], message: `Placed test ${picks.length + 1} at ${ml(w)}` };
}

/** Removing test i; the later tests move up one number. */
export function remove(picks, i) {
  if (!(i >= 0 && i < picks.length)) return { picks, message: '' };
  return { picks: picks.filter((_, k) => k !== i), message: `Removed test ${i + 1}` };
}

/** A new N (the First tests slider): picks beyond N are dropped. */
export function limit(picks, n) {
  if (picks.length <= n) return { picks, message: '' };
  const dropped = picks.length - n;
  return { picks: picks.slice(0, n), message: `Removed the last ${dropped === 1 ? 'test' : `${dropped} tests`}: ${n} tests now` };
}

export const reset = () => ({ picks: [], message: 'All tests removed' });
