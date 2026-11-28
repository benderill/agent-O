import test from 'node:test';
import assert from 'node:assert/strict';
import { createDilutionLab, readCamera } from '../src/lab/dilution/lab.js';
import { createLab, scriptNeeds } from '../src/lab/engine.js';
import { LOW_FRACTION } from '../src/lab/config.js';
import { splitTrips } from '../src/lab/dilution/script.js';

/** Runs until done, refilling whatever is short. Returns the events seen. */
function runAll(lab, { refill = true } = {}) {
  const events = [];
  for (const ev of ['fit', 'acq', 'bound', 'start-point', 'random', 'aspirate', 'dispense', 'camera', 'tell', 'short', 'added', 'done']) {
    lab.on(ev, (d) => events.push({ ev, ...d }));
  }
  for (let guard = 0; guard < 40 && lab.state !== 'done'; guard++) {
    const r = lab.next();
    if (r.status === 'waiting') {
      if (!refill) return events;
      r.short.forEach((k) => lab.addSupply(k));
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
    assert.equal(s.xs.length, 10);
    assert.deepEqual(s.xs.slice(0, 4), [[2], [25], [5], [18]]);
    assert.equal(s.used.dye, 10);
    assert.ok(Math.abs(s.used.water - s.xs.reduce((a, x) => a + x[0], 0)) < 1e-6);
    assert.equal(lab.freeVials(), 0);
    lab.vials().slice(1).forEach((v, i) => {
      assert.equal(v.dye, 1);
      assert.ok(Math.abs((v.water || 0) - s.xs[i][0]) < 1e-9); // a 0 ml test has no water at all
    });
    const cams = ev.filter((e) => e.ev === 'camera');
    assert.equal(cams.length, 10);
    cams.forEach((c, i) => assert.ok(Math.abs(c.dE - s.ys[i]) < 1e-12));
    assert.equal(ev.filter((e) => e.ev === 'start-point').length, 4);
    assert.equal(ev.filter((e) => ['fit', 'random'].includes(e.ev)).length, 6, 'tests 5 to 10 are model or random picks');
    if (surrogate === 'random') assert.equal(ev.filter((e) => e.ev === 'acq').length, 0);
    else assert.equal(ev.filter((e) => e.ev === 'acq').length, 6);
    const tripsExpected = s.xs.reduce((n, x) => n + 1 + splitTrips(x[0], 5).length, 0); // 1 dye trip + the water trips
    assert.equal(ev.filter((e) => e.ev === 'aspirate').length, tripsExpected);
    assert.ok(ev.filter((e) => e.ev === 'aspirate').every((e) => e.ml <= 5 + 1e-12), 'no aspirate over the pipette size');
    assert.equal(ev.filter((e) => e.ev === 'done').length, 1);
    assert.equal(ev.at(-1).ev, 'done');
    assert.equal(ev.filter((e) => e.ev === 'tell').at(-1).remaining, 0);
  });
}

test('a run that stops for supplies resumes with the same proposal and an untouched optimizer', () => {
  const lab = createDilutionLab({ capacity: { dye: 6, water: 60 } }); // small, so the run runs short at test 7
  lab.start();
  for (let i = 0; i < 6; i++) {
    assert.equal(lab.next().status, 'ready');
    lab.complete();
  }
  assert.equal(lab.supplies.level('dye'), 0);
  assert.ok(lab.supplies.level('water') < 0.1, 'about 0.03 ml of water left');
  const w = lab.next();
  assert.deepEqual(w, {
    status: 'waiting',
    short: ['dye', 'water'],
    message: 'Out of dye and water. Refill both to continue. Dye: test 7 needs 1.0 ml, the reservoir has 0.0 ml. Water: test 7 needs 11.2 ml, the reservoir has 0.0 ml.',
  });
  assert.equal(lab.state, 'waiting');
  const before = lab.pending.x;
  assert.equal(lab.optimizer.history.length, 6);
  assert.throws(() => lab.complete(), /Cannot complete a test while waiting/);
  lab.addSupply('dye');
  const one = lab.next();
  assert.equal(one.status, 'waiting', 'resumes only when both are refilled');
  assert.deepEqual(one.short, ['water']);
  assert.match(one.message, /^Out of water\. Test 7 needs [\d.]+ ml and the reservoir has 0\.0 ml\.$/);
  lab.addSupply('water');
  const r = lab.next();
  assert.equal(r.status, 'ready');
  assert.equal(r.proposal.test, 7);
  assert.deepEqual(r.proposal.x, before);
  assert.equal(lab.optimizer.history.length, 6);
  lab.complete();
  assert.deepEqual(lab.optimizer.history[6].x, before);
});

test('a single short liquid names only that one, with the amounts', () => {
  const lab = createDilutionLab({ capacity: { dye: 6, water: 60 } });
  lab.start();
  for (let i = 0; i < 4; i++) {
    lab.next();
    lab.complete();
  }
  lab.supplies.draw('dye', 1.4); // 0.6 ml left
  const w = lab.next();
  assert.deepEqual(w.short, ['dye']);
  assert.equal(w.message, 'Out of dye. Test 5 needs 1.0 ml and the reservoir has 0.6 ml.');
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
  lab.perform(r.script[0]);
  lab.perform(r.script[1]);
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
  // Pause stops only the animation clock: the engine can still prepare and finish a test while paused.
  assert.equal(lab.next().status, 'ready');
  assert.equal(lab.state, 'paused');
  lab.resume();
  runAll(lab);
  assert.equal(lab.state, 'done');
  assert.throws(() => lab.cancel(), /while done/);
  assert.throws(() => lab.pause(), /while done/);
  assert.throws(() => lab.start(), /while done/);
  const kept = lab.summary();
  lab.finish();
  assert.equal(lab.state, 'idle');
  assert.deepEqual(lab.summary().ys, kept.ys, 'the finished results stay readable until a new run starts');
  assert.throws(() => lab.start(), /Press "Empty vials" first: a run needs 10 free vials and 0 are free\./);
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

test('same four starts on every run when sameStart is on, seeded different starts when off; seeds count up', () => {
  const lab = createDilutionLab();
  const starts = [];
  const firsts = [];
  lab.on('started', (d) => starts.push(d));
  lab.on('start-point', (d) => d.i === 1 && firsts.push(d));
  for (const sameStart of [true, true, false, false]) {
    lab.setSettings({ sameStart });
    lab.start();
    lab.next();
    lab.cancel();
  }
  assert.deepEqual(starts.map((s) => s.seed), [1, 2, 3, 4]);
  assert.deepEqual(starts[0].initX, [[2], [25], [5], [18]]);
  assert.deepEqual(starts[1].initX, [[2], [25], [5], [18]]);
  assert.notDeepEqual(starts[2].initX, [[2], [25], [5], [18]]);
  assert.notDeepEqual(starts[2].initX, starts[3].initX);
  for (const [x] of [...starts[2].initX, ...starts[3].initX]) assert.ok(x >= 0 && x <= 30);
  assert.deepEqual(firsts.map((f) => [f.seed, f.sameStart]), [[1, true], [2, true], [3, false], [4, false]]);
});

test('fit, acq and bound events carry the real model numbers', () => {
  const lab = createDilutionLab();
  const fits = [];
  const acqs = [];
  const bounds = [];
  lab.on('fit', (d) => fits.push(d));
  lab.on('acq', (d) => acqs.push(d));
  lab.on('bound', (d) => bounds.push(d));
  lab.start();
  for (let i = 0; i < 6; i++) {
    const r = lab.next();
    if (r.status === 'waiting') r.short.forEach((k) => lab.addSupply(k));
    else lab.complete();
  }
  const h = lab.optimizer.history;
  assert.equal(fits[0].n, 4);
  assert.equal(fits[0].kernel, 'RBF');
  assert.equal(fits[0].jitter, 1e-4);
  assert.equal(fits[0].lengthscale, lab.optimizer.surrogate.fit(h.slice(0, 4).map((r) => r.u), h.slice(0, 4).map((r) => r.y)).lengthscale);
  assert.equal(acqs[0].label, 'EI');
  assert.equal(acqs[0].best, Math.min(...h.slice(0, 4).map((r) => r.y)));
  assert.deepEqual(acqs[0].x, h[4].x);
  assert.deepEqual(acqs[0].units, ['ml']);
  assert.ok(acqs[0].value > 0);
  // Test 6 of this run lands on 0 ml, the lower bound.
  assert.equal(h[5].x[0], 0);
  assert.deepEqual(bounds, [{ index: 0, name: 'Water', side: 'lower', value: 0, unit: 'ml', acquisitionLabel: 'Expected improvement', dims: 1 }]);
});

test('readCamera: the target reads 0 and Lab values are the color model\'s', () => {
  assert.equal(readCamera(11).dE, 0);
  const c = readCamera(2);
  assert.equal(c.lab.length, 3);
  assert.ok(c.dE > 10);
});

test('the engine is generic: a two-input experiment with three liquids runs to the end', () => {
  // A made-up mixing problem: x = [blue ml, yellow ml], the best mix is (1.5, 3).
  const makeProblem = () => ({
    inputs: [
      { name: 'Blue', unit: 'ml', min: 0, max: 4 },
      { name: 'Yellow', unit: 'ml', min: 0, max: 6 },
    ],
    objective: { name: 'ΔE' },
    evaluate: (x) => (x[0] - 1.5) ** 2 + (x[1] - 3) ** 2,
    optimum: { x: [1.5, 3], y: 0 },
  });
  const config = {
    capacity: { blue: 20, yellow: 30, water: 100 },
    lowFraction: LOW_FRACTION,
    testVials: 8,
    budget: 8,
    startPoints: [[0.5, 5], [3.5, 1], [3, 5.5]],
    targetVial: { blue: 1.5, yellow: 3, water: 5 },
  };
  const buildScript = ({ vialIndex, x }) => [
    ...['blue', 'yellow'].flatMap((liquid, i) => [
      { type: 'aspirate', liquid, ml: x[i] },
      { type: 'dispense', liquid, ml: x[i], vial: vialIndex },
    ]),
    { type: 'aspirate', liquid: 'water', ml: 5 },
    { type: 'dispense', liquid: 'water', ml: 5, vial: vialIndex },
    { type: 'camera', vials: [0, vialIndex] },
  ];
  const lab = createLab({ makeProblem, config, buildScript, camera: (x) => ({ x }) });
  const tells = [];
  lab.on('tell', (d) => tells.push(d));
  lab.start();
  while (lab.state !== 'done') {
    const r = lab.next();
    if (r.status === 'waiting') r.short.forEach((k) => lab.addSupply(k));
    else lab.complete();
  }
  const s = lab.summary();
  assert.equal(s.xs.length, 8);
  assert.deepEqual(s.xs.slice(0, 3), config.startPoints);
  assert.ok(s.xs.every((x) => x.length === 2));
  assert.deepEqual(tells[0].units, ['ml', 'ml']);
  assert.equal(s.used.water, 40);
  assert.ok(Math.abs(s.used.blue - s.xs.reduce((a, x) => a + x[0], 0)) < 1e-6);
  assert.deepEqual(Object.keys(lab.vials()[1]).sort(), ['blue', 'water', 'yellow']);
  assert.ok(s.best < 1, `best ${s.best}`);
  assert.deepEqual(scriptNeeds(buildScript({ vialIndex: 1, x: [1, 2] })), { blue: 1, yellow: 2, water: 5 });
});

test('a pause made by an event handler while next() runs is kept', () => {
  const lab = createDilutionLab();
  lab.on('start-point', (d) => d.i === 2 && lab.pause());
  lab.start();
  lab.next();
  lab.complete();
  const r = lab.next();
  assert.equal(r.status, 'ready');
  assert.equal(lab.state, 'paused');
  lab.resume();
  lab.complete();
  assert.equal(lab.optimizer.history.length, 2);
});
