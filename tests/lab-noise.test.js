// N4: measurement noise. Seeded, never below 0, recorded as the measurement; noise 0 changes nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createDilutionLab } from '../src/lab/dilution/lab.js';
import { runCampaign } from '../src/lab/dilution/campaign.js';
import { attachLog } from '../src/lab/log.js';

const baseline = JSON.parse(readFileSync(new URL('./fixtures/baseline-runs.json', import.meta.url), 'utf8'));

function run(settings, seed) {
  const lab = createDilutionLab();
  lab.setSettings(settings);
  const cams = [];
  const lines = [];
  lab.on('camera', (d) => cams.push(d));
  attachLog(lab, (l) => lines.push(l.line));
  lab.start(seed == null ? {} : { seed });
  while (lab.state !== 'done') {
    const r = lab.next();
    if (r.status === 'waiting') r.short.forEach((k) => lab.addSupply(k));
    else lab.complete();
  }
  return { s: lab.summary(), cams, lines, lab };
}

test('noise 0 reproduces the runs recorded before N2 exactly (no draws)', () => {
  for (const b of baseline.runs) {
    const r = runCampaign({ ...b.settings, noise: 0 });
    assert.deepEqual(r.ys, b.ys);
    assert.deepEqual(r.waters, b.waters);
    assert.equal(r.settings.noise, undefined, 'no noise field in the record without noise');
  }
});

test('noise 1.5: the same seed gives identical readings; another seed differs; readings are the recorded values', () => {
  const a = run({ noise: 1.5 }, 3);
  const b = run({ noise: 1.5 }, 3);
  const c = run({ noise: 1.5 }, 4);
  assert.deepEqual(a.s.ys, b.s.ys);
  assert.deepEqual(a.s.xs, b.s.xs);
  assert.notDeepEqual(a.s.ys, c.s.ys);
  assert.deepEqual(a.cams.map((d) => d.measured), a.s.ys, 'the optimizer records what the camera measured');
  assert.ok(a.cams.some((d) => Math.abs(d.measured - d.truth) > 0.1), 'noise moves the readings');
  // The first four tests are the fixed start, so their true values are known: noise is about sd 1.5.
  const diffs = a.cams.map((d) => d.measured - d.truth);
  assert.ok(diffs.every((v) => Math.abs(v) < 1.5 * 5));
});

test('readings are never below 0, also near the target with large noise', () => {
  for (let seed = 1; seed <= 15; seed++) {
    const { cams } = run({ noise: 3 }, seed);
    for (const d of cams) {
      assert.ok(d.measured >= 0, `seed ${seed}: ${d.measured}`);
      if (d.truth + 3 * 3 < 0) assert.equal(d.measured, 0);
    }
  }
  const near = run({ noise: 3 }, 1).cams.filter((d) => d.truth < 1);
  assert.ok(near.length > 0);
});

test('the terminal shows the noise in the setup lines and the measured value on the camera line', () => {
  const { lines, cams } = run({ noise: 0.75 }, 2);
  assert.ok(lines.some((l) => /^\[you\] +noise: each reading gets Gaussian noise with sd 0\.75, from a stream seeded by the run \(seed 2\); the model is told$/.test(l)), lines.slice(0, 4).join('\n'));
  const cam = lines.find((l) => l.startsWith('[camera]'));
  assert.ok(cam.endsWith(`dE76=${cams[0].measured.toFixed(2)} (measured, noise sd 0.75)`), cam);
  const tell = lines.find((l) => l.startsWith('[bo]') && l.includes('tell('));
  assert.ok(tell.includes(`y=${cams[0].measured.toFixed(2)}`));
});

test('Run now accepts noise; the record keeps the noise and the seed', () => {
  const r = runCampaign({ surrogate: 'gp-rbf', acquisition: 'ei', noise: 1.5 }, { seed: 5 });
  assert.equal(r.settings.noise, 1.5);
  assert.equal(r.settings.seed, 5);
  const again = runCampaign({ surrogate: 'gp-rbf', acquisition: 'ei', noise: 1.5 }, { seed: 5 });
  assert.deepEqual(again.ys, r.ys);
});

test('N4.2: told, the GP is fitted with noiseSd = the noise; not told, jitter only; the fit line says which', () => {
  const told = run({ noise: 1.5 }, 2);
  const notTold = run({ noise: 1.5, noiseTold: false }, 2);
  assert.equal(told.lab.optimizer.modelNoise, 1.5);
  assert.equal(notTold.lab.optimizer.modelNoise, 0);
  assert.ok(told.lines.some((l) => /^\[bo\] +fit GP\(kernel=RBF, lengthscale=[\d.]+, noise=1\.5\) on n=4$/.test(l)), told.lines.find((l) => l.includes('fit GP')));
  assert.ok(notTold.lines.some((l) => /fit GP\(kernel=RBF, lengthscale=[\d.]+, jitter=1e-4\) on n=4$/.test(l)));
  assert.ok(notTold.lines.some((l) => l.endsWith('the model is not told (it treats readings as exact)')));
  const zero = run({}, 2);
  assert.equal(zero.lab.optimizer.modelNoise, 0, 'no noise, nothing to tell');
});

test('N4.2/N4.4: with noise 1.5 and the toggle on, the band at a tested point is wider than with noise 0 or toggle off', () => {
  const sdAtTested = (r) => {
    const opt = r.lab.optimizer;
    const { std } = opt.model().predict(opt.history.map((h) => h.u));
    return std.reduce((a, b) => a + b, 0) / std.length;
  };
  const told = sdAtTested(run({ noise: 1.5 }, 2));
  const zero = sdAtTested(run({}, 2));
  const off = sdAtTested(run({ noise: 1.5, noiseTold: false }, 2));
  assert.ok(told > 2 * zero, `told ${told} vs noise 0 ${zero}`);
  assert.ok(told > 2 * off, `told ${told} vs not told ${off}`);
});

test('N4.2: the record keeps the toggle', () => {
  assert.equal(runCampaign({ surrogate: 'gp-rbf', acquisition: 'ei', noise: 1.5, noiseTold: false }).settings.noiseTold, false);
  assert.equal(runCampaign({ surrogate: 'gp-rbf', acquisition: 'ei', noise: 1.5 }).settings.noiseTold, true);
});

test('N4.3: under noise the EI reference is the lowest model mean at the tested points, shown as best_f', () => {
  const r = run({ noise: 1.5 }, 2);
  const opt = r.lab.optimizer;
  assert.equal(opt.incumbentRule, 'mean');
  const means = opt.model().predict(opt.data.map((h) => h.u)).mean;
  assert.equal(opt.incumbentValue(), Math.min(...means));
  const acq = r.lines.filter((l) => l.startsWith('[bo]') && l.includes('acq=EI'));
  assert.equal(acq.length, 6);
  assert.equal(run({}, 2).lab.optimizer.incumbentRule, 'observed', 'without noise: the lowest reading, as before');
});

test('N4.3: "Best seen" and "Model\'s pick" can differ, and the record keeps the pick', () => {
  let differ = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const { s } = run({ noise: 1.5 }, seed);
    assert.ok(s.modelPick, 'a noise run has a model pick');
    const bestSeenWater = s.xs[s.ys.indexOf(s.best)][0];
    if (Math.abs(bestSeenWater - s.modelPick.x[0]) > 0.5) differ++;
  }
  assert.ok(differ >= 1, `the pick and the best seen differ in ${differ} of 10 runs`);
  const rec = runCampaign({ surrogate: 'gp-rbf', acquisition: 'ei', noise: 1.5 }, { seed: 3 });
  assert.deepEqual(Object.keys(rec.modelPick).sort(), ['mean', 'sd', 'water']);
  assert.equal(runCampaign({ surrogate: 'gp-rbf', acquisition: 'ei' }).modelPick, undefined, 'no pick without noise');
});

test('N4.5: noise presets, Run now with noise/toggle/seed, and a takeaway that compares answers', async () => {
  const { PRESETS } = await import('../src/lab/dilution/presets.js');
  const { campaignSettings } = await import('../src/lab/dilution/slot-extra.js');
  const { takeaway, summaryRows } = await import('../src/lab/compare.js');
  const noise = PRESETS.find((p) => p.id === 'noise');
  assert.deepEqual(noise.runs.map((r) => [r.noise, r.noiseTold, r.seed]), [[0, true, 1], [0.75, true, 1], [2, true, 1]]);
  const told = PRESETS.find((p) => p.id === 'told');
  assert.deepEqual(told.runs.map((r) => [r.noise, r.noiseTold]), [[1.5, true], [1.5, false], [0, true]]);
  const recs = told.runs.map((s) => runCampaign(campaignSettings(s, () => null)));
  assert.equal(recs[0].settings.seed, 1);
  assert.equal(recs[1].settings.noiseTold, false);
  assert.equal(recs[2].settings.noise, undefined);
  const s = campaignSettings({ surrogate: 'gp-rbf', acquisition: 'ei', noise: 1.5, noiseTold: false, seed: 7 }, () => null);
  assert.deepEqual([s.noise, s.noiseTold, s.seed], [1.5, false, 7]);
  assert.equal(runCampaign(s).settings.seed, 7, 'Run now uses the slot seed');
  // The takeaway compares answers when any run had noise.
  const runs = [
    { slot: 'A', ys: [9, 1, 0.1], settings: { noise: 1.5 } },
    { slot: 'B', ys: [9, 0.05, 3], settings: { noise: 1.5 } },
  ];
  const answers = { A: { text: '11.1 ml (true distance 0.06)', value: 0.06 }, B: { text: '13.0 ml (true distance 1.40)', value: 1.4 } };
  assert.equal(takeaway(runs, { shared: true, answer: (r) => answers[r.slot] }),
    "Judged by each run's answer (the model's pick when there is noise, else the best test): Run A 11.1 ml (true distance 0.06), Run B 13.0 ml (true distance 1.40). Run A's answer is closest to the target.");
  const rows = summaryRows(runs, { surrogate: () => '', acquisition: () => '', water: () => '', dye: () => '', refills: () => '', noise: () => 'sd 1.5', answer: (r) => answers[r.slot].text });
  assert.ok(rows.some((r) => r.label === "Answer (model's pick under noise)" && r.lead));
  assert.ok(rows.some((r) => r.label === 'Measurement noise'));
});

test('N4 report: 20 seeds at noise 1.5, the told model picks closer to 11 ml than the untold one (median)', async () => {
  const { noiseReport } = await import('../scripts/noise-report.mjs');
  const r = noiseReport({ noise: 1.5, seeds: 20 });
  assert.ok(r.told.medianPickOffMl < r.notTold.medianPickOffMl, JSON.stringify(r));
  assert.equal(Number(r.told.medianPickOffMl.toFixed(2)), 0.31); // on the lab's fixed 0 to 30 ml (0.40 on the old 0.1 to 29 ml default)
  assert.equal(Number(r.notTold.medianPickOffMl.toFixed(2)), 0.74); // (0.78 before)
});
