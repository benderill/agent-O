// The dilution run record kept by the Compare tab (docs/lab-spec.md, Compare tab):
// { id, slot, source: 'lab' | 'quick', settings: { surrogate, acquisition, params, design: 'fixed', budget },
//   waters[10], ys[10], dyeUsed, waterUsed, refills: { dye, water }, savedAt }
// N2 added settings.equipment and settings.range; N3 adds reused: { waters, ys } when the run started from earlier
// tests (they are not among waters/ys, which are the run's own tests).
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
      ...(s.equipment ? { equipment: { ...s.equipment } } : {}),
      ...(summary.bounds ? { range: [...summary.bounds[0]] } : {}),
      // N4: noise (only when there was some) and the seed that drew it, so the run can be repeated.
      ...(s.noise > 0 ? { noise: s.noise, noiseTold: s.noiseTold !== false, seed: summary.seed } : {}),
      // N5: tests per round, when more than 1.
      ...(s.batch > 1 ? { batch: s.batch } : {}),
    },
    // N4.3: under noise, the model's pick (lowest model mean) is the run's answer.
    ...(summary.modelPick ? { modelPick: { water: summary.modelPick.x[0], mean: summary.modelPick.mean, sd: summary.modelPick.sd } } : {}),
    ...(summary.reused && summary.reused.length ? { reused: { waters: summary.reused.map((p) => p.x[0]), ys: summary.reused.map((p) => p.y) } } : {}),
    waters: summary.xs.map((x) => x[0]),
    ys: [...summary.ys],
    dyeUsed: r6(summary.used.dye || 0),
    waterUsed: r6(summary.used.water || 0),
    refills: { dye: summary.refills.dye || 0, water: summary.refills.water || 0 },
  };
}
