// Writes tests/fixtures/baseline-runs.json: full headless runs as the lab behaved before N2 to N5 (water range 0 to
// 30 ml, fixed start [2, 25, 5, 18], no noise, one test per round). Later features must reproduce these exactly when
// set to the old behavior. Run once, before the features; do not regenerate afterwards.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runCampaign } from '../src/lab/dilution/campaign.js';

const SETTINGS = [
  { surrogate: 'gp-rbf', acquisition: 'ei' },
  { surrogate: 'gp-matern', acquisition: 'ei' },
  { surrogate: 'gp-rbf', acquisition: 'pi' },
  { surrogate: 'gp-rbf', acquisition: 'ucb' },
  { surrogate: 'random', acquisition: 'ei' },
];
const runs = SETTINGS.map((s) => {
  const r = runCampaign(s);
  return { settings: s, waters: r.waters, ys: r.ys };
});
const out = fileURLToPath(new URL('../tests/fixtures/baseline-runs.json', import.meta.url));
writeFileSync(out, JSON.stringify({ note: 'Lab runs before N2 to N5 (range 0 to 30 ml). Do not regenerate.', runs }, null, 2) + '\n');
console.log(`wrote ${runs.length} runs to ${out}`);
