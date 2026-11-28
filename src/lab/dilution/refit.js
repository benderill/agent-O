// The final surrogate model of a saved run, refit from its tests. Deterministic: the same run always gives the
// same plot data. Random search has no model, so only its points are drawn.
import { getSurrogate } from '../../surrogates/index.js';
import { waterToU, WATER_INPUT } from './plots.js';

export const GRID = Array.from({ length: 121 }, (_, i) => i / 120);

/** The water input of a saved run (its range, or today's 0 to 30 ml for older records). */
export const runInput = (run) => (run.settings.range ? { min: run.settings.range[0], max: run.settings.range[1], scale: 'log1p' } : WATER_INPUT);

/** run: { settings: { surrogate, range? }, waters, ys, reused? }. Returns the data surrogateSvg draws. Reused tests
 *  are part of the model's data, drawn hollow and labelled R. */
export function refitRun(run) {
  const sur = getSurrogate(run.settings.surrogate);
  const input = runInput(run);
  const reused = run.reused ? run.reused.waters.map((w, i) => ({ u: waterToU(w, input), y: run.reused.ys[i], n: 'R', water: w, reused: true })) : [];
  const points = [...reused, ...run.waters.map((w, i) => ({ u: waterToU(w, input), y: run.ys[i], n: i + 1, water: w }))];
  if (sur.random) return { us: GRID, random: true, points, input };
  // Under noise, refit the way the run did: told about the noise (noiseSd) or not (jitter only).
  const noiseSd = run.settings.noise > 0 && run.settings.noiseTold !== false ? run.settings.noise : 0;
  const model = sur.fit(points.map((p) => [p.u]), points.map((p) => p.y), { noiseSd });
  const { mean, std } = model.predict(GRID.map((u) => [u]));
  return { us: GRID, mean, std, points, random: false, input };
}
