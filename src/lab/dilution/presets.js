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
];
