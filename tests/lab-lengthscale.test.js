// S5: the length scale setting ('auto' or a number) in the engine, the record and Compare.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createDilutionLab } from '../src/lab/dilution/lab.js';
import { runCampaign } from '../src/lab/dilution/campaign.js';
import { lsCaption } from '../src/lab/ui/lengthscale-control.js';
import { attachLog } from '../src/lab/log.js';

const baseline = JSON.parse(readFileSync(new URL('./fixtures/baseline-runs.json', import.meta.url), 'utf8'));

test('Auto (the default) reproduces the runs recorded before N2 exactly', () => {
  assert.equal(createDilutionLab().settings.lengthscale, 'auto');
  for (const b of baseline.runs) {
    const r = runCampaign({ ...b.settings, lengthscale: 'auto' });
    assert.deepEqual(r.waters, b.waters);
    assert.deepEqual(r.ys, b.ys);
  }
});

test('Manual 0.25 differs from Auto on a fixed seed, and every fit uses 0.25', () => {
  const auto = runCampaign({ surrogate: 'gp-rbf', acquisition: 'ei' }, { seed: 1 });
  const manual = runCampaign({ surrogate: 'gp-rbf', acquisition: 'ei', lengthscale: 0.25 }, { seed: 1 });
  assert.notDeepEqual(manual.waters, auto.waters);
  assert.deepEqual(manual.waters.slice(0, 4), [2, 25, 5, 18], 'the starting design is the same');
  assert.equal(manual.settings.lengthscale, 0.25);
  assert.equal(manual.fittedLengthscale, 0.25);
  assert.equal(auto.settings.lengthscale, 'auto');
  assert.ok(auto.fittedLengthscale > 0);
  const lab = createDilutionLab();
  lab.setSettings({ lengthscale: 0.25 });
  const fits = [];
  lab.on('fit', (d) => fits.push(d));
  lab.start();
  while (lab.state !== 'done') { const r = lab.next(); if (r.status === 'waiting') r.short.forEach((k) => lab.addSupply(k)); else lab.complete(); }
  assert.ok(fits.length > 0 && fits.every((f) => f.lengthscale === 0.25 && f.lengthscaleSet));
  assert.equal(lsCaption(fits[0]), 'ℓ = 0.25, set by you');
  assert.equal(lsCaption({ lengthscale: 0.3104, lengthscaleSet: false }), 'ℓ = 0.31, chosen by the data');
  assert.equal(lsCaption(null), '');
});

test('locked in a run; refused if not auto or a positive number; random search ignores it', () => {
  const lab = createDilutionLab();
  assert.throws(() => lab.setSettings({ lengthscale: 0 }), /lengthscale/);
  assert.throws(() => lab.setSettings({ lengthscale: 'big' }), /lengthscale/);
  lab.setSettings({ lengthscale: 0.5 });
  lab.start();
  assert.throws(() => lab.setSettings({ lengthscale: 0.25 }));
  const a = runCampaign({ surrogate: 'random', acquisition: 'ei' }, { seed: 3 });
  const b = runCampaign({ surrogate: 'random', acquisition: 'ei', lengthscale: 0.25 }, { seed: 3 });
  assert.deepEqual(a.waters, b.waters);
  assert.equal(b.fittedLengthscale, undefined);
});

test('the terminal fit line prints the length scale used', () => {
  const lab = createDilutionLab();
  lab.setSettings({ lengthscale: 0.5 });
  const lines = [];
  attachLog(lab, (l) => lines.push(l.line));
  lab.start();
  while (lab.state !== 'done') { const r = lab.next(); if (r.status === 'waiting') r.short.forEach((k) => lab.addSupply(k)); else lab.complete(); }
  assert.ok(lines.some((l) => /fit GP\(kernel=RBF, lengthscale=0\.5/.test(l)), lines.filter((l) => l.includes('fit')).slice(0, 2).join('\n'));
});
