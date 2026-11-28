// Preset comparisons for the Compare tab: three settings each, run instantly into slots A, B and C.
import { getAcquisition } from '../../acquisition/index.js';

const xiRange = getAcquisition('ei').params.find((p) => p.id === 'xi');
const xi = (v) => ({ xi: Math.max(xiRange.min, Math.min(xiRange.max, v)) }); // kept inside the registry's range

export const PRESETS = [
  {
    id: 'surrogates',
    label: 'Compare surrogate models',
    runs: [
      { surrogate: 'gp-rbf', acquisition: 'ei', params: xi(0.01) },
      { surrogate: 'gp-matern', acquisition: 'ei', params: xi(0.01) },
      { surrogate: 'random', acquisition: 'ei', params: xi(0.01) },
    ],
  },
  {
    id: 'acquisitions',
    label: 'Compare acquisition functions',
    runs: [
      { surrogate: 'gp-rbf', acquisition: 'ei', params: xi(0.01) },
      { surrogate: 'gp-rbf', acquisition: 'pi', params: xi(0.01) },
      { surrogate: 'gp-rbf', acquisition: 'ucb', params: { kappa: getAcquisition('ucb').params[0].default } },
    ],
  },
  {
    id: 'exploration',
    label: 'Compare exploration settings',
    runs: [0.01, 0.1, 0.5].map((v) => ({ surrogate: 'gp-rbf', acquisition: 'ei', params: xi(v) })),
  },
  // N4.5: noise. Same settings and seed; the model is told about the noise.
  {
    id: 'noise',
    label: 'Compare noise: none, small, large',
    runs: [0, 0.75, 2].map((v) => ({ surrogate: 'gp-rbf', acquisition: 'ei', params: xi(0.01), noise: v, noiseTold: true, seed: 1 })),
  },
  // N5.4: tests per round, otherwise the same settings.
  {
    id: 'batch',
    label: 'Compare tests per round: 1, 2, 3',
    runs: [1, 2, 3].map((batch) => ({ surrogate: 'gp-rbf', acquisition: 'ei', params: xi(0.01), batch })),
  },
  // Noise 1.5: the model told, not told, and (for reference) the same run without noise.
  {
    id: 'told',
    label: 'Compare model told / not told about noise',
    runs: [
      { surrogate: 'gp-rbf', acquisition: 'ei', params: xi(0.01), noise: 1.5, noiseTold: true, seed: 1 },
      { surrogate: 'gp-rbf', acquisition: 'ei', params: xi(0.01), noise: 1.5, noiseTold: false, seed: 1 },
      { surrogate: 'gp-rbf', acquisition: 'ei', params: xi(0.01), noise: 0, noiseTold: true, seed: 1 },
    ],
  },
];
