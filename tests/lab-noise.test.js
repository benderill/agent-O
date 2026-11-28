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
    const r = runCampaign({ ...b.settings, bounds: [[0, 30]], noise: 0 });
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
  assert.ok(lines.some((l) => /^\[you\] +noise: each reading gets Gaussian noise with sd 0\.75, from a stream seeded by the run \(seed 2\)$/.test(l)), lines.slice(0, 4).join('\n'));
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
