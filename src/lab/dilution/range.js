// N3: narrowing the search range inside the hardware range, and a suggestion from earlier tests. Pure, no DOM.

export const MIN_WIDTH = 2; // ml: a narrower range leaves the optimizer almost nothing to learn
export const SUGGEST_BELOW = 10; // color distance: tests below this count as "near the target"
export const SUGGEST_PAD = 0.2; // the suggestion pads the tests' span by 20% on each side
export const SUGGEST_MIN_PAD = 1; // ml: and by at least this much, so one good test still gives a usable range

const fmt = (v) => String(Number(v.toFixed(2)));
const EPS = 1e-9;

/**
 * Checks a search range [lo, hi] against the hardware range [hlo, hhi]. Returns '' when it is fine, otherwise a
 * message that says what to change.
 */
export function validateRange(range, hardware) {
  const [lo, hi] = range;
  const [hlo, hhi] = hardware;
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return 'Enter a number for both the lowest and the highest water.';
  if (lo < hlo - EPS || hi > hhi + EPS) return `The search range must lie inside the hardware range, ${fmt(hlo)} to ${fmt(hhi)} ml.`;
  if (lo >= hi) return 'The lowest water must be less than the highest water.';
  if (hi - lo < MIN_WIDTH - EPS) return `Keep the lowest and highest water at least ${MIN_WIDTH} ml apart (now ${fmt(hi - lo)} ml).`;
  return '';
}

/**
 * A range around the tests that came close to the target (color distance below 10): the lowest and highest water of
 * those tests, padded on each side by 20% of their span (at least 1 ml), rounded outward to 0.1 ml and clamped to the
 * hardware range. tests: [{ water, y }]. Returns { range, text } (range null when no test was close enough).
 */
export function suggestRange(tests, hardware, { below = SUGGEST_BELOW, pad = SUGGEST_PAD, minPad = SUGGEST_MIN_PAD } = {}) {
  const good = tests.filter((t) => t.y < below);
  if (!good.length) return { range: null, text: `No test had a color distance below ${below}, so there is nothing to narrow around yet.` };
  const ws = good.map((t) => t.water);
  const lo = Math.min(...ws);
  const hi = Math.max(...ws);
  const p = Math.max(pad * (hi - lo), minPad);
  let a = Math.max(hardware[0], Math.floor((lo - p) * 10 + EPS) / 10);
  let b = Math.min(hardware[1], Math.ceil((hi + p) * 10 - EPS) / 10);
  // Keep the suggestion valid: widen a range that ended up too narrow at the hardware edge.
  if (b - a < MIN_WIDTH) {
    if (a + MIN_WIDTH <= hardware[1]) b = a + MIN_WIDTH;
    else a = b - MIN_WIDTH;
  }
  a = Number(a.toFixed(2));
  b = Number(b.toFixed(2));
  const n = good.length;
  const span = n === 1 ? `at ${fmt(lo)} ml` : `between ${fmt(lo)} and ${fmt(hi)} ml`;
  const how = `padded by ${Math.round(pad * 100)}% of that span on each side (at least ${minPad} ml) and kept inside the hardware range`;
  return { range: [a, b], text: `${n} ${n === 1 ? 'test' : 'tests'} had a color distance below ${below}, ${span}; ${how}: ${fmt(a)} to ${fmt(b)} ml.` };
}
