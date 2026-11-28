// Comparison statistics for saved runs (generic: a run has slot, settings, ys and, for one input, waters).
export const THRESHOLD = 2; // color distance below which two colors are hard to tell apart

/** Best value so far after each test. */
export const bestSoFar = (ys) => ys.reduce((out, y) => [...out, Math.min(y, out.length ? out[out.length - 1] : Infinity)], []);

/** The first test (1-based) whose value is below the threshold, or null for never. */
export function firstBelow(ys, threshold = THRESHOLD) {
  const i = ys.findIndex((y) => y < threshold);
  return i < 0 ? null : i + 1;
}

/** Whether all runs share their first n tests (the starting design). */
export function sharedStart(runs, n, key = (r) => r.waters) {
  if (runs.length < 2) return runs.length === 1;
  const first = key(runs[0]).slice(0, n);
  return runs.every((r) => key(r).slice(0, n).every((v, i) => Math.abs(v - first[i]) < 1e-9));
}

/** The per-test median of several best-so-far curves (all the same length). */
export function medianCurve(curves) {
  return curves[0].map((_, i) => {
    const v = curves.map((c) => c[i]).sort((a, b) => a - b);
    const m = v.length >> 1;
    return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
  });
}
