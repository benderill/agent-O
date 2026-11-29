// The dilution run record kept by the Compare tab (docs/lab-spec.md, Compare tab):
// { id, slot, source: 'lab' | 'quick', settings: { surrogate, acquisition, params, design: 'fixed', budget },
//   waters[10], ys[10], dyeUsed, waterUsed, refills: { dye, water }, savedAt }
// id, slot and savedAt are added by the run store when the record is saved.
import { DILUTION_LAB } from './config.js';

const r6 = (v) => Math.round(v * 1e6) / 1e6;

/** Builds a record (without id, slot, savedAt) from the engine's summary() of a finished run. */
export function toRecord(summary, source) {
  const s = summary.settings;
  return {
    source,
    settings: {
      surrogate: s.surrogate,
      acquisition: s.acquisition,
      params: { ...s.params },
      design: s.sameStart === false ? 'seeded' : 'fixed',
      budget: DILUTION_LAB.budget,
      // S5: the length scale, 'auto' or the number set; for a GP also the last fitted value.
      lengthscale: s.lengthscale ?? 'auto',
      // N4: noise (only when there was some) and the seed that drew it, so the run can be repeated.
      ...(s.noise > 0 ? { noise: s.noise, noiseTold: s.noiseTold !== false, seed: summary.seed } : {}),
    },
    // N4.3: under noise, the model's pick (lowest model mean) is the run's answer.
    ...(summary.modelPick ? { modelPick: { water: summary.modelPick.x[0], mean: summary.modelPick.mean, sd: summary.modelPick.sd } } : {}),
    ...(summary.fittedLengthscale ? { fittedLengthscale: summary.fittedLengthscale } : {}),
    waters: summary.xs.map((x) => x[0]),
    ys: [...summary.ys],
    dyeUsed: r6(summary.used.dye || 0),
    waterUsed: r6(summary.used.water || 0),
    refills: { dye: summary.refills.dye || 0, water: summary.refills.water || 0 },
  };
}
