// N2: hardware bounds. The water range comes from the equipment; the fixed start is scaled into it; equipment that
// cannot reach the target is refused; today's range [0, 30] reproduces the runs recorded before N2.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createDilutionLab } from '../src/lab/dilution/lab.js';
import { runCampaign } from '../src/lab/dilution/campaign.js';
import { scaleStart } from '../src/lab/engine.js';
import { hardwareRange, VIAL_SIZES, PIPETTE_MINS } from '../src/lab/dilution/equipment.js';
import { DILUTION_LAB } from '../src/lab/dilution/config.js';

const baseline = JSON.parse(readFileSync(new URL('./fixtures/baseline-runs.json', import.meta.url), 'utf8'));

function finish(lab) {
  while (lab.state !== 'done') {
    const r = lab.next();
    if (r.status === 'waiting') r.short.forEach((k) => lab.addSupply(k));
    else lab.complete();
  }
  return lab.summary();
}

test("today's range [0, 30] reproduces the runs recorded before N2 exactly", () => {
  for (const b of baseline.runs) {
    const r = runCampaign({ ...b.settings, bounds: [[0, 30]] });
    assert.deepEqual(r.waters, b.waters, `${b.settings.surrogate} + ${b.settings.acquisition}: waters`);
    assert.deepEqual(r.ys, b.ys, `${b.settings.surrogate} + ${b.settings.acquisition}: values`);
  }
});

test('the default equipment (30 ml vial, 0.1 ml pipette) gives [0.1, 29] and the scaled start 2.03, 24.18, 4.92, 17.44', () => {
  const lab = createDilutionLab();
  let starts = null;
  lab.on('started', (d) => (starts = d));
  lab.start();
  assert.deepEqual(starts.bounds, [[0.1, 29]]);
  assert.deepEqual(starts.initX, [[2.03], [24.18], [4.92], [17.44]]);
  const s = finish(lab);
  assert.ok(s.xs.every(([w]) => w >= 0.1 - 1e-9 && w <= 29 + 1e-9), 'every test inside the range');
  assert.deepEqual(s.bounds, [[0.1, 29]]);
});

test('the scaled starting design is inside the range for every equipment combination', () => {
  for (const vialSize of VIAL_SIZES) {
    for (const pipetteMin of PIPETTE_MINS) {
      const [lo, hi] = hardwareRange({ vialSize, pipetteMin });
      const pts = scaleStart(DILUTION_LAB.startPoints, DILUTION_LAB.startBase, [{ min: lo, max: hi }]);
      assert.equal(pts.length, 4);
      for (const [w] of pts) assert.ok(w >= lo && w <= hi, `${vialSize} ml vial, ${pipetteMin} ml pipette: ${w} outside [${lo}, ${hi}]`);
      assert.ok(pts.every(([w]) => Math.abs(w * 100 - Math.round(w * 100)) < 1e-9), 'rounded to 2 decimals');
    }
  }
  assert.deepEqual(scaleStart([[2], [25], [5], [18]], [[0, 30]], [{ min: 0, max: 30 }]), [[2], [25], [5], [18]]);
});

test('equipment that cannot reach the 11 ml target is refused with a message', () => {
  for (const vialSize of [5, 10]) {
    const lab = createDilutionLab();
    lab.setSettings({ equipment: { vialSize, pipetteMin: 0.1 } });
    assert.throws(() => lab.start(), new RegExp(`The target needs 11 ml of water, but a ${vialSize} ml vial holds at most ${vialSize - 1} ml`));
    assert.equal(lab.state, 'idle');
  }
});

test('a 20 ml vial run with a 1 ml pipette completes inside [1, 19]', () => {
  const lab = createDilutionLab();
  lab.setSettings({ equipment: { vialSize: 20, pipetteMin: 1 } });
  lab.start();
  const s = finish(lab);
  assert.equal(s.xs.length, 10);
  assert.deepEqual(s.bounds, [[1, 19]]);
  assert.ok(s.xs.every(([w]) => w >= 1 - 1e-9 && w <= 19 + 1e-9));
});

test('the Compare record stores the equipment and the range', () => {
  const r = runCampaign({ surrogate: 'gp-rbf', acquisition: 'ei', equipment: { vialSize: 20, pipetteMin: 0.5 } });
  assert.deepEqual(r.settings.equipment, { vialSize: 20, pipetteMin: 0.5 });
  assert.deepEqual(r.settings.range, [0.5, 19]);
});
