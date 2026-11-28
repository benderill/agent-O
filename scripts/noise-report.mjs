// N4 acceptance report: 20 seeds at noise 1.5, the model told vs not told. For each run, the distance (ml) of the
// model's pick from the true best volume (11 ml), and the true color distance there. Prints medians.
//   node scripts/noise-report.mjs [noise] [seeds]
import { runCampaign } from '../src/lab/dilution/campaign.js';
import { makeDilutionProblem } from '../src/lab/dilution/lab.js';

const noise = Number(process.argv[2] || 1.5);
const seeds = Number(process.argv[3] || 20);
const truth = makeDilutionProblem({ bounds: [[0, 30]] });
const TARGET = 11;
const median = (v) => {
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export function noiseReport({ noise: sd = noise, seeds: n = seeds } = {}) {
  const rows = {};
  for (const told of [true, false]) {
    const off = [];
    const dist = [];
    const seen = [];
    for (let seed = 1; seed <= n; seed++) {
      const r = runCampaign({ surrogate: 'gp-rbf', acquisition: 'ei', noise: sd, noiseTold: told }, { seed });
      off.push(Math.abs(r.modelPick.water - TARGET));
      dist.push(truth.evaluate([r.modelPick.water]));
      const bestSeen = r.waters[r.ys.indexOf(Math.min(...r.ys))];
      seen.push(Math.abs(bestSeen - TARGET));
    }
    rows[told ? 'told' : 'notTold'] = { medianPickOffMl: median(off), medianPickTrueDistance: median(dist), medianBestSeenOffMl: median(seen), worstPickOffMl: Math.max(...off) };
  }
  return rows;
}

if (process.argv[1] && process.argv[1].endsWith('noise-report.mjs')) {
  const r = noiseReport();
  console.log(`noise sd ${noise}, ${seeds} seeds, GP RBF + EI, default equipment`);
  for (const [k, v] of Object.entries(r)) console.log(`${k.padEnd(8)} median |pick - 11| = ${v.medianPickOffMl.toFixed(2)} ml, median true distance at pick = ${v.medianPickTrueDistance.toFixed(2)}, median |best seen - 11| = ${v.medianBestSeenOffMl.toFixed(2)} ml, worst |pick - 11| = ${v.worstPickOffMl.toFixed(2)} ml`);
}
