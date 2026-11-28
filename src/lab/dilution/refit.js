// The final surrogate model of a saved run, refit from its tests. Deterministic: the same run always gives the
// same plot data. Random search has no model, so only its points are drawn.
import { getSurrogate } from '../../surrogates/index.js';
import { waterToU } from './plots.js';

export const GRID = Array.from({ length: 121 }, (_, i) => i / 120);

/** run: { settings: { surrogate }, waters, ys }. Returns the data surrogateSvg draws. */
export function refitRun(run) {
  const sur = getSurrogate(run.settings.surrogate);
  const points = run.waters.map((w, i) => ({ u: waterToU(w), y: run.ys[i], n: i + 1, water: w }));
  if (sur.random) return { us: GRID, random: true, points };
  const model = sur.fit(points.map((p) => [p.u]), run.ys);
  const { mean, std } = model.predict(GRID.map((u) => [u]));
  return { us: GRID, mean, std, points, random: false };
}
