import test from 'node:test';
import assert from 'node:assert/strict';
import { createDilutionLab, readCamera } from '../src/lab/dilution/lab.js';

/** Runs until done, refilling whatever is short. Returns the events seen. */
function runAll(lab, { refill = true } = {}) {
  const events = [];
  for (const ev of ['fit', 'acq', 'start-point', 'random', 'aspirate', 'dispense', 'camera', 'tell', 'short', 'added', 'done']) {
    lab.on(ev, (d) => events.push({ ev, ...d }));
  }
  for (let guard = 0; guard < 40 && lab.state !== 'done'; guard++) {
    const r = lab.next();
    if (r.status === 'waiting') {
      if (!refill) return events;
      lab.addSupply(r.short);
      continue;
    }
    lab.complete();
  }
  return events;
}

for (const surrogate of ['gp-rbf', 'gp-matern', 'random']) {
  test(`a full 10-test run with ${surrogate}`, () => {
    const lab = createDilutionLab();
    lab.setSettings({ surrogate });
    lab.start();
    const ev = runAll(lab);
    assert.equal(lab.state, 'done');
    const s = lab.summary();
    assert.equal(s.waters.length, 10);
    assert.deepEqual(s.waters.slice(0, 4), [2, 25, 5, 18]);
    assert.equal(s.dyeUsed, 10);
    assert.ok(Math.abs(s.waterUsed - s.waters.reduce((a, b) => a + b, 0)) < 1e-6);
    assert.equal(lab.freeVials(), 0);
    // Every vial holds exactly what was dispensed into it.
    lab.vials().slice(1).forEach((v, i) => {
      assert.equal(v.dye, 1);
      assert.ok(Math.abs(v.water - s.waters[i]) < 1e-9);
    });
    // The camera reading is the measured value.
    const cams = ev.filter((e) => e.ev === 'camera');
    assert.equal(cams.length, 10);
    cams.forEach((c, i) => assert.ok(Math.abs(c.dE - s.ys[i]) < 1e-12));
    assert.equal(ev.filter((e) => e.ev === 'start-point').length, 4);
    const after = ev.filter((e) => ['fit', 'random'].includes(e.ev)).length;
    assert.equal(after, 6, 'tests 5 to 10 are model or random picks');
    if (surrogate === 'random') assert.equal(ev.filter((e) => e.ev === 'acq').length, 0);
    else assert.equal(ev.filter((e) => e.ev === 'acq').length, 6);
    assert.equal(ev.filter((e) => e.ev === 'aspirate').length, 20);
    assert.equal(ev.filter((e) => e.ev === 'done').length, 1);
    assert.equal(ev.at(-1).ev, 'done');
    assert.equal(ev.filter((e) => e.ev === 'tell').at(-1).remaining, 0);
  });
}

test('a run that stops for dye resumes with the same proposal and an untouched optimizer', () => {
  const lab = createDilutionLab();
  lab.start();
  for (let i = 0; i < 6; i++) {
    assert.equal(lab.next().status, 'ready');
    lab.complete();
  }
  assert.equal(lab.supplies.level('dye'), 0);
  const w = lab.next();
  assert.deepEqual(w, { status: 'waiting', short: 'dye', message: 'Out of dye. Test 7 needs 1.0 ml and the reservoir has 0.0 ml.' });
  assert.equal(lab.state, 'waiting');
  const before = lab.pending.x;
  assert.equal(lab.optimizer.history.length, 6);
  assert.throws(() => lab.complete(), /Cannot complete a test while waiting/);
  assert.equal(lab.next().status, 'waiting', 'still short until refilled');
  lab.addSupply('dye');
  assert.equal(lab.supplies.level('dye'), 6);
  let r = lab.next();
  if (r.status === 'waiting') {
    assert.equal(r.short, 'water');
    lab.addSupply('water');
    r = lab.next();
  }
  assert.equal(r.status, 'ready');
  assert.equal(r.proposal.test, 7);
  assert.equal(r.proposal.x, before);
  assert.equal(lab.optimizer.history.length, 6);
  lab.complete();
  assert.equal(lab.optimizer.history[6].x[0], before);
});

test('cancel mid-run empties the vials, unlocks settings and leaves supplies as they were', () => {
  const lab = createDilutionLab();
  const cancelled = [];
  lab.on('cancelled', (d) => cancelled.push(d));
  lab.start();
  for (let i = 0; i < 3; i++) {
    lab.next();
    lab.complete();
  }
  const r = lab.next();
  lab.perform(r.script[0]); // move
  lab.perform(r.script[1]); // dip
  lab.perform(r.script[2]); // aspirate 1 ml of dye: it is gone, cancelling does not return it
  const supplies = lab.supplies.snapshot();
  assert.throws(() => lab.setSettings({ surrogate: 'random' }), /while running/);
  lab.pause();
  lab.cancel();
  assert.deepEqual(cancelled, [{ tests: 3 }]);
  assert.equal(lab.state, 'idle');
  assert.equal(lab.freeVials(), 10);
  assert.deepEqual(lab.vials()[0], { dye: 1, water: 11 }, 'the target vial is kept');
  assert.deepEqual(lab.supplies.snapshot(), supplies);
  lab.setSettings({ surrogate: 'random' });
  assert.equal(lab.settings.surrogate, 'random');
  lab.start();
  assert.equal(lab.state, 'running');
});

test('illegal transitions are rejected', () => {
  const lab = createDilutionLab();
  assert.throws(() => lab.next(), /while idle/);
  assert.throws(() => lab.complete(), /while idle/);
  assert.throws(() => lab.pause(), /while idle/);
  assert.throws(() => lab.resume(), /while idle/);
  assert.throws(() => lab.cancel(), /while idle/);
  assert.throws(() => lab.finish(), /while idle/);
  lab.start();
  assert.throws(() => lab.start(), /while running/);
  assert.throws(() => lab.resume(), /while running/);
  assert.throws(() => lab.complete(), /call next\(\) first/);
  assert.throws(() => lab.finish(), /while running/);
  const r = lab.next();
  assert.throws(() => lab.perform(r.script[2]), /script order/);
  lab.pause();
  assert.throws(() => lab.pause(), /while paused/);
  assert.throws(() => lab.next(), /while paused/);
  assert.throws(() => lab.complete(), /while paused/);
  lab.resume();
  runAll(lab);
  assert.equal(lab.state, 'done');
  assert.throws(() => lab.cancel(), /while done/);
  assert.throws(() => lab.pause(), /while done/);
  assert.throws(() => lab.start(), /while done/);
  lab.finish();
  assert.equal(lab.state, 'idle');
  assert.throws(() => lab.start(), /Empty the vials first/);
  assert.throws(() => lab.setSettings({ surrogate: 'nope' }), /Unknown surrogate/);
});

test('Empty vials during a run only logs a notice; after the run it frees all ten', () => {
  const lab = createDilutionLab();
  const notices = [];
  lab.on('notice', (d) => notices.push(d.message));
  lab.start();
  lab.next();
  lab.complete();
  assert.equal(lab.emptyVials(), false);
  assert.deepEqual(notices, ['Cancel the run first.']);
  assert.equal(lab.freeVials(), 9);
  runAll(lab);
  lab.finish();
  assert.equal(lab.emptyVials(), true);
  assert.equal(lab.freeVials(), 10);
});

test('same four starts on every run when sameStart is on, seeded different starts when off', () => {
  const lab = createDilutionLab();
  const starts = [];
  lab.on('started', (d) => starts.push(d.initX));
  for (const sameStart of [true, true, false, false]) {
    lab.setSettings({ sameStart });
    lab.start();
    lab.cancel();
  }
  assert.deepEqual(starts[0], [2, 25, 5, 18]);
  assert.deepEqual(starts[1], [2, 25, 5, 18]);
  assert.notDeepEqual(starts[2], [2, 25, 5, 18]);
  assert.notDeepEqual(starts[2], starts[3]);
  for (const x of [...starts[2], ...starts[3]]) assert.ok(x >= 0 && x <= 30);
});

test('fit and acq events carry the real model numbers', () => {
  const lab = createDilutionLab();
  const fits = [];
  const acqs = [];
  lab.on('fit', (d) => fits.push(d));
  lab.on('acq', (d) => acqs.push(d));
  lab.start();
  for (let i = 0; i < 5; i++) {
    lab.next();
    lab.complete();
  }
  assert.equal(fits[0].n, 4);
  assert.equal(fits[0].kernel, 'RBF');
  assert.equal(fits[0].jitter, 1e-4);
  assert.equal(fits[0].lengthscale, lab.optimizer.surrogate.fit(lab.optimizer.history.slice(0, 4).map((h) => h.u), lab.optimizer.history.slice(0, 4).map((h) => h.y)).lengthscale);
  assert.equal(acqs[0].label, 'EI');
  assert.equal(acqs[0].best, Math.min(...lab.optimizer.history.slice(0, 4).map((h) => h.y)));
  assert.equal(acqs[0].x, lab.optimizer.history[4].x[0]);
  assert.ok(acqs[0].value > 0);
});

test('readCamera: the target reads 0 and Lab values are the color model\'s', () => {
  assert.equal(readCamera(11).dE, 0);
  const c = readCamera(2);
  assert.equal(c.lab.length, 3);
  assert.ok(c.dE > 10);
});
