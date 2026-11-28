// N5: tests per round. A run of `budget` tests is made in rounds of k (the last round may be smaller): 10 tests in
// rounds of 3 are 3, 3, 3, 1. Generic and pure.

/** Round sizes for a budget in rounds of k: planRounds(10, 3) -> [3, 3, 3, 1]. */
export function planRounds(budget, k = 1) {
  if (!Number.isInteger(k) || k < 1) throw new Error(`Tests per round must be a whole number from 1: ${k}`);
  const out = [];
  for (let left = budget; left > 0; left -= k) out.push(Math.min(k, left));
  return out;
}

/** "rounds: 3, 3, 3, 1". */
export const planText = (rounds) => `rounds: ${rounds.join(', ')}`;

/** The test numbers (1-based) where each round starts: [1, 4, 7, 10] for [3, 3, 3, 1]. */
export function roundStarts(rounds) {
  const out = [];
  let t = 1;
  for (const r of rounds) {
    out.push(t);
    t += r;
  }
  return out;
}
