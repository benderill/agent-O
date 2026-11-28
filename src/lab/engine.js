// The lab's run engine: settings, supplies, vials, the Optimizer, and the run state machine from docs/lab-spec.md.
// Problem-independent and DOM-free. Nothing here assumes one input or particular liquids. An experiment supplies:
//   makeProblem()                 a problem instance (inputs with bounds and units, evaluate, optimum)
//   config                        { capacity: {liquid: ml}, lowFraction, testVials, budget,
//                                   startPoints: [[x...], ...], targetVial: {liquid: ml} }
//   buildScript({ vialIndex, x }) the robot actions for one test at point x (an array, one value per input)
//   camera(x)                     what the camera reports for that test, passed on in the 'camera' event
// What a test needs from each reservoir is read from its script's aspirate actions.
// Measurement noise (settings.noise, an sd in the objective's units, default 0): at the camera action the engine
// draws Gaussian noise from its own stream seeded by the run's seed, adds it to the true value (kept at or above
// config.noiseFloor when given), and records that measured value. With noise 0 nothing is drawn.
// See src/lab/dilution/lab.js for the dilution experiment.
//
// One test, driven by the page (or a test):
//   const r = lab.next();           // 'ready' with the robot script, or 'waiting' for supplies
//   for (const a of r.script) lab.perform(a);   // optional: the scene calls this as each action ends
//   lab.complete();                 // records the measurement (performs any actions not yet performed)
//
// States: idle -> running -> done; running <-> paused; running -> waiting -> running; waiting <-> paused;
//         running | paused | waiting -> cancelled -> idle. finish() returns done -> idle for a new run.
// Supplies are checked per proposal before its first test starts: all starting tests before test 1, then one test
// at a time (a batch round later). If short, nothing starts and the run waits.
import { Optimizer, latinHypercube } from '../optimizer.js';
import { mulberry32, randn } from '../core/rng.js';
import { fromUnit } from '../core/space.js';
import { getSurrogate } from '../surrogates/index.js';
import { getAcquisition, defaultParams } from '../acquisition/index.js';
import { createSupplies } from './supplies.js';
import { GP_JITTER } from './config.js';
import { planRounds } from './rounds.js';

const KERNEL = { 'gp-rbf': 'RBF', 'gp-matern': 'Matern52' };
const r1 = (v) => v.toFixed(1);
const total = (vial) => Object.values(vial).reduce((a, b) => a + b, 0);
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** 4 -> "four", for messages such as "the four starting tests". */
export const numberWord = (n) => WORDS[n] ?? String(n);

/** ml needed from each reservoir by a script: the sum of its aspirate actions per liquid. */
export function scriptNeeds(script) {
  const need = {};
  for (const a of script) if (a.type === 'aspirate') need[a.liquid] = (need[a.liquid] || 0) + a.ml;
  return need;
}

/**
 * The fixed starting design scaled into the run's bounds with the same relative positions: lo + frac * (hi - lo),
 * where frac is each point's position in the range it was written for (config.startBase), rounded to 2 decimals.
 */
export function scaleStart(points, base, inputs) {
  return points.map((x) => x.map((v, i) => {
    const [b0, b1] = base[i];
    const { min, max } = inputs[i];
    const frac = (v - b0) / (b1 - b0);
    return Math.round((min + frac * (max - min)) * 100) / 100;
  }));
}

export function createLab({ makeProblem, config, buildScript, camera }) {
  // The problem is rebuilt from the settings when a run starts (an experiment can tie bounds to its settings).
  let problem = makeProblem({});
  const units = problem.inputs.map((inp) => inp.unit || '');
  const listeners = {};
  const emit = (ev, data = {}) => (listeners[ev] || []).forEach((cb) => cb(data));
  const supplies = createSupplies(config.capacity, { lowFraction: config.lowFraction });
  const vials = [{ ...config.targetVial }, ...Array.from({ length: config.testVials }, () => ({}))];
  let settings = { surrogate: 'gp-rbf', acquisition: 'ei', params: defaultParams(getAcquisition('ei')), sameStart: true, noise: 0, noiseTold: true, batch: 1 };
  let state = 'idle';
  let opt = null;
  let pending = null; // the prepared test: { n, vial, x, script, needs, done }
  let runCount = 0;
  let seed = null;
  let runStart = null; // supplies used and refills at the start of the run
  let startX = []; // the run's starting points
  let startCleared = false; // the starting tests' supplies were checked as one proposal
  let wait = null; // while waiting: { reason: 'short', short, have, need, message, proposal }
  let pausedFrom = null; // 'running' or 'waiting'
  let noiseRng = null; // the run's measurement-noise stream
  // N5 rounds (settings.batch > 1): the plan, the current round, and its queued tests, chosen when the round starts.
  let rounds = [];
  let roundIdx = 0;
  let queue = []; // [{ x, kind: 'start' | 'proposal', believer?, score? }]
  let roundCheck = null; // the round's tests, checked for supplies together before its first test
  let roundDone = 0; // tests of the current round already measured

  const must = (ok, what) => {
    if (!ok) throw new Error(`Cannot ${what} while ${state}`);
  };
  const freeVials = () => vials.slice(1).filter((v) => total(v) === 0).length;
  const emptyTestVials = () => vials.slice(1).forEach((v) => Object.keys(v).forEach((k) => delete v[k]));
  const point = (x) => ({ x: [...x], units });
  const pickOf = (o) => {
    const p = o.modelPick();
    return p && { x: p.x, mean: p.mean, sd: p.sd };
  };
  /** The noise sd the model is told about: the noise level when "tell the model" is on, else 0 (jitter only). */
  const modelNoise = () => (settings.noise > 0 && settings.noiseTold !== false ? settings.noise : 0);
  const batchSize = () => Math.max(1, Math.round(settings.batch || 1));
  const needsOf = (x, vialIndex) => scriptNeeds(buildScript({ vialIndex, x: [...x] }));

  /**
   * N5: starts a round of k tests. Starting points still to make come first; the rest are proposed together with the
   * kriging believer from one model fit on the real data. The model is then frozen until the round ends, so plots and
   * proposals do not change between its tests. A round that needs more than a full reservoir holds is cut to the
   * tests that fit (they move to later rounds), with a notice.
   */
  function buildRound() {
    let size = rounds[roundIdx];
    const n = opt.history.length;
    const starts = n < opt.nInit ? startX.slice(n, Math.min(opt.nInit, n + size)) : [];
    const need = size - starts.length;
    opt.modelLimit = null;
    let props = [];
    let model = null;
    if (need > 0) {
      model = opt.surrogate.random ? null : opt.model();
      props = opt.proposeBatch(need).map((p) => ({ ...p, x: fromUnit(problem, p.u) }));
    }
    queue = [...starts.map((x) => ({ x, kind: 'start' })), ...props.map((p) => ({ x: p.x, kind: 'proposal', believer: p.believer, score: p.score }))];
    // The cap: drop tests from the end of the round until a full reservoir covers it.
    const fits = (q) => Object.entries(q.reduce((acc, t, i) => {
      for (const [k, v] of Object.entries(needsOf(t.x, n + 1 + i))) acc[k] = (acc[k] || 0) + v;
      return acc;
    }, {})).every(([k, v]) => v <= (config.capacity[k] ?? Infinity) + 1e-7);
    if (queue.length > 1 && !fits(queue)) {
      const was = queue.length;
      while (queue.length > 1 && !fits(queue)) queue.pop();
      size = queue.length;
      rounds = [...rounds.slice(0, roundIdx), size, ...planRounds(config.budget - n - size, batchSize())];
      emit('notice', { message: `Round ${roundIdx + 1} cut to ${size} test${size === 1 ? '' : 's'}: all ${was} would need more than a full reservoir holds. The rest move to the next rounds.` });
    }
    const nProps = queue.filter((t) => t.kind === 'proposal').length;
    emit('round', { round: roundIdx + 1, of: rounds.length, size, starts: size - nProps, proposals: nProps, first: n + 1 });
    if (model && nProps) emit('fit', { surrogate: settings.surrogate, kernel: KERNEL[settings.surrogate] || opt.surrogate.label, lengthscale: model.lengthscale, jitter: GP_JITTER, noise: opt.modelNoise, n: opt.data.length });
    for (const t of queue) {
      if (t.kind !== 'proposal') continue;
      if (t.score == null) emit('random', { ...point(t.x), round: roundIdx + 1, believer: t.believer });
      else {
        emit('acq', { acquisition: settings.acquisition, label: opt.acquisition.id.toUpperCase(), best: opt.incumbentValue(), ...point(t.x), value: t.score, round: roundIdx + 1, believer: t.believer });
        for (const b of bounds(t.x)) emit('bound', { ...b, acquisitionLabel: opt.acquisition.label, dims: problem.inputs.length });
      }
    }
    roundCheck = queue.map((t, i) => needsOf(t.x, n + 1 + i));
    roundDone = 0;
    opt.modelLimit = opt.data.length; // frozen until the round ends
  }

  /** Starts a run. Seeds count up (1, 2, 3, ...) unless `seed` is given, as headless campaigns do. */
  function start({ seed: fixedSeed } = {}) {
    must(state === 'idle', 'start a run');
    const refusal = config.validate ? config.validate(settings) : '';
    if (refusal) throw new Error(refusal);
    if (freeVials() < config.budget) throw new Error(`Press "Empty vials" first: a run needs ${config.budget} free vials and ${freeVials()} are free.`);
    runCount++;
    seed = fixedSeed ?? runCount;
    problem = makeProblem(settings);
    // Earlier tests reused as data (settings.reuse = { run, points: [{ x, y }] }): they must lie inside the range,
    // and with at least one the starting design is skipped, because the model already has data.
    const reused = settings.reuse && settings.reuse.points ? settings.reuse.points : [];
    const outside = reused.filter((p) => p.x.some((v, i) => v < problem.inputs[i].min - 1e-9 || v > problem.inputs[i].max + 1e-9));
    if (outside.length) {
      runCount--;
      throw new Error(`${outside.length} reused test${outside.length === 1 ? ' lies' : 's lie'} outside the search range. Reuse only tests inside it.`);
    }
    const n0 = config.startPoints.length;
    startX = reused.length ? [] : settings.sameStart
      ? (config.startBase ? scaleStart(config.startPoints, config.startBase, problem.inputs) : config.startPoints.map((x) => [...x]))
      : latinHypercube(n0, problem.inputs.length, mulberry32(seed)).map((u) => fromUnit(problem, u));
    noiseRng = mulberry32((Math.imul(seed, 2654435761) ^ 0x5bd1e995) >>> 0);
    opt = new Optimizer({ problem, ...(startX.length ? { initX: startX } : { nInit: 0, initData: reused }), modelNoise: modelNoise(), incumbent: settings.noise > 0 ? 'mean' : 'observed', budget: config.budget, seed, surrogate: settings.surrogate, acquisition: settings.acquisition, params: settings.params });
    runStart = { used: supplies.used(), refills: supplies.refills() };
    pending = null;
    startCleared = false;
    wait = null;
    rounds = planRounds(config.budget, batchSize());
    roundIdx = 0;
    queue = [];
    roundCheck = null;
    roundDone = 0;
    state = 'running';
    const bounds = problem.inputs.map((inp) => [inp.min, inp.max]);
    emit('started', { settings: { ...settings }, seed, initX: startX.map((x) => [...x]), units, bounds, setup: config.describeSetup ? config.describeSetup(settings, bounds) : '', reused: reused.length });
    if (reused.length) emit('reuse', { count: reused.length, run: settings.reuse.run ?? null, points: opt.prior.map((p) => ({ x: [...p.x], y: p.y })), units, seed });
  }

  /** Proposal at a bound of any input: [{ index, name, side, value, unit }]. */
  function bounds(x) {
    return problem.inputs.flatMap((inp, i) => {
      const tol = 1e-9 * (inp.max - inp.min);
      const side = x[i] <= inp.min + tol ? 'lower' : x[i] >= inp.max - tol ? 'upper' : null;
      return side ? [{ index: i, name: inp.name, side, value: side === 'lower' ? inp.min : inp.max, unit: units[i] }] : [];
    });
  }

  /** Prepares the next test: asks the optimizer, checks supplies. From 'waiting' it checks again after a refill
   *  and returns the same proposal; the optimizer is not touched while waiting. */
  function next() {
    // Allowed while paused too: Pause stops only the animation clock, so the scene can Step into the next test.
    must(state === 'running' || state === 'waiting' || state === 'paused', 'prepare a test');
    if (!pending && batchSize() > 1) {
      const n = opt.history.length;
      if (!queue.length) buildRound();
      const t = queue.shift();
      if (t.kind === 'start') emit('start-point', { i: n + 1, of: opt.nInit, ...point(t.x), ...(n === 0 ? { seed, sameStart: settings.sameStart } : {}) });
      emit('round-test', { test: n + 1, round: roundIdx + 1, index: roundDone + 1, size: rounds[roundIdx], ...point(t.x), kind: t.kind, believer: Boolean(t.believer) });
      const script = buildScript({ vialIndex: n + 1, x: [...t.x] });
      pending = { n, vial: n + 1, x: t.x, script, needs: scriptNeeds(script), done: 0, batch: t.kind === 'proposal' };
    }
    if (!pending) {
      const n = opt.history.length;
      let x;
      if (n < opt.nInit) {
        x = startX[n];
        emit('start-point', { i: n + 1, of: opt.nInit, ...point(x), ...(n === 0 ? { seed, sameStart: settings.sameStart } : {}) });
      } else {
        const p = opt.propose();
        x = fromUnit(problem, p.u);
        const model = opt.surrogate.random ? null : opt.model();
        if (!model) emit('random', point(x)); // no model yet (random search, or one reused test): a random pick
        else {
          emit('fit', { surrogate: settings.surrogate, kernel: KERNEL[settings.surrogate] || opt.surrogate.label, lengthscale: model.lengthscale, jitter: GP_JITTER, noise: opt.modelNoise, n: opt.data.length });
          emit('acq', { acquisition: settings.acquisition, label: opt.acquisition.id.toUpperCase(), best: opt.incumbentValue(), ...point(x), value: p.score });
          for (const b of bounds(x)) emit('bound', { ...b, acquisitionLabel: opt.acquisition.label, dims: problem.inputs.length });
        }
      }
      const vial = n + 1;
      const script = buildScript({ vialIndex: vial, x: [...x] });
      pending = { n, vial, x, script, needs: scriptNeeds(script), done: 0 };
    }
    if (!checkSupplies()) return { status: 'waiting', short: [...wait.short], message: wait.message };
    if (pending.n === 0) startCleared = true;
    wait = null;
    if (state === 'waiting') state = 'running'; // a pause made from an event handler during next() is kept
    return { status: 'ready', script: pending.script, proposal: { test: pending.n + 1, vial: pending.vial, x: [...pending.x] } };
  }

  /**
   * Checks that the supplies cover the whole proposal before its first test starts: all starting tests before test 1,
   * then one test at a time. The single test is checked too, as a safety net. When short, the run waits (nothing
   * starts) and a 'short' event is sent, again only when the numbers change. Returns true when the test can start.
   */
  function checkSupplies() {
    const test = pending.n + 1;
    let proposal = { kind: 'test', test, count: 1 };
    let check = { ok: true };
    if (roundCheck) {
      // N5: the whole round before its first test.
      proposal = { kind: 'round', test, round: roundIdx + 1, count: roundCheck.length };
      check = supplies.canRun(roundCheck);
      if (check.ok) roundCheck = null;
    } else if (pending.n === 0 && !startCleared && startX.length && batchSize() === 1) {
      const all = startX.map((x, i) => scriptNeeds(buildScript({ vialIndex: i + 1, x: [...x] })));
      proposal = { kind: 'start', test, count: all.length };
      check = supplies.canRun(all);
    }
    if (check.ok) {
      proposal = { kind: 'test', test, count: 1 };
      check = supplies.canRun([pending.needs]);
    }
    if (check.ok) return true;
    const message = shortMessage(check, proposal);
    if (state === 'running') state = 'waiting';
    else if (state === 'paused') pausedFrom = 'waiting';
    const changed = !wait || wait.message !== message;
    wait = { reason: 'short', short: check.short, have: check.have, need: check.need, message, proposal };
    if (changed) emit('short', { ...wait });
    return false;
  }

  function shortMessage(check, proposal) {
    const kinds = check.short;
    const many = proposal.kind === 'start';
    const who = proposal.kind === 'round' ? `round ${proposal.round} (${proposal.count} test${proposal.count === 1 ? '' : 's'}) needs`
      : many ? `the ${numberWord(proposal.count)} starting tests need` : `test ${proposal.test} needs`;
    if (kinds.length === 1) {
      const k = kinds[0];
      return `Out of ${k}. ${who[0].toUpperCase()}${who.slice(1)} ${r1(check.need[k])} ml and the reservoir has ${r1(check.have[k])} ml.`;
    }
    const each = kinds.map((k) => `${k[0].toUpperCase()}${k.slice(1)}: ${who} ${r1(check.need[k])} ml, the reservoir has ${r1(check.have[k])} ml.`);
    return `Out of ${kinds.join(' and ')}. Refill ${kinds.length === 2 ? 'both' : 'all of them'} to continue. ${each.join(' ')}`;
  }

  /** Applies one action's effect on supplies and vials, in script order. The scene calls this as actions end. */
  function perform(action) {
    must(state === 'running' || state === 'paused', 'perform an action');
    if (!pending || pending.script[pending.done] !== action) throw new Error('Actions must be performed in script order');
    pending.done++;
    if (action.type === 'aspirate') {
      const level = supplies.draw(action.liquid, action.ml);
      emit('aspirate', { liquid: action.liquid, ml: action.ml, vial: pending.vial, level, trip: action.trip || 1, trips: action.trips || 1 });
    } else if (action.type === 'dispense') {
      const v = vials[action.vial];
      v[action.liquid] = (v[action.liquid] || 0) + action.ml;
      emit('dispense', { liquid: action.liquid, ml: action.ml, vial: action.vial, trip: action.trip || 1, trips: action.trips || 1 });
    } else if (action.type === 'camera') {
      const reading = camera([...pending.x]);
      const sd = settings.noise || 0;
      if (sd > 0) {
        const truth = problem.evaluate([...pending.x]);
        const raw = truth + sd * randn(noiseRng);
        pending.measured = config.noiseFloor != null ? Math.max(config.noiseFloor, raw) : raw;
        emit('camera', { vial: pending.vial, ...reading, measured: pending.measured, truth, noise: sd });
      } else emit('camera', { vial: pending.vial, ...reading });
    }
  }

  /** Records the measurement of the prepared test. */
  function complete() {
    must(state === 'running' || state === 'paused', 'complete a test');
    if (!pending) throw new Error('No test is prepared: call next() first');
    while (pending.done < pending.script.length) perform(pending.script[pending.done]);
    const rec = opt.step({ ...(pending.measured != null ? { y: pending.measured } : {}), ...(pending.batch ? { x: pending.x } : {}) });
    if (rec.x.some((v, i) => Math.abs(v - pending.x[i]) > 1e-9)) throw new Error(`Optimizer evaluated ${rec.x} instead of ${pending.x}`);
    pending = null;
    const remaining = config.budget - opt.history.length;
    emit('tell', { test: rec.iter, ...point(rec.x), y: rec.y, best: opt.best.y, remaining });
    if (batchSize() > 1) {
      roundDone++;
      if (!queue.length) {
        // The round is over: the model may now learn from it (refit lazily, on the next use).
        opt.modelLimit = null;
        emit('round-done', { round: roundIdx + 1, of: rounds.length, tests: roundDone });
        roundIdx++;
        roundDone = 0;
      }
    }
    if (opt.done) {
      state = 'done';
      emit('done', summary());
    }
    return rec;
  }

  /** Pause works while running and while waiting for supplies; resume returns to where it was. */
  function pause() {
    must(state === 'running' || state === 'waiting', 'pause');
    pausedFrom = state;
    state = 'paused';
    emit('paused', {});
  }
  function resume() {
    must(state === 'paused', 'resume');
    state = pausedFrom === 'waiting' ? 'waiting' : 'running';
    pausedFrom = null;
    emit('resumed', { state });
  }
  function cancel() {
    must(['running', 'paused', 'waiting'].includes(state), 'cancel');
    const tests = opt.history.length;
    state = 'cancelled';
    emptyTestVials();
    opt = null;
    pending = null;
    wait = null;
    pausedFrom = null;
    emit('cancelled', { tests });
    state = 'idle';
  }
  /** Refills a reservoir (to capacity, or by `ml` when given). Works at any time, also during a run and a wait.
   *  While waiting it checks the proposal again: still short sends an updated 'short', enough clears the wait
   *  (the runner then starts the same test). */
  function addSupply(kind, ml) {
    const level = ml == null ? supplies.refill(kind) : supplies.add(kind, ml);
    emit('added', { kind, level });
    const waiting = state === 'waiting' || (state === 'paused' && pausedFrom === 'waiting');
    if (waiting && pending && checkSupplies()) {
      wait = null;
      emit('supplied', { test: pending.n + 1 });
    }
    return level;
  }
  function emptyVials() {
    if (['running', 'paused', 'waiting'].includes(state)) {
      emit('notice', { message: 'Cancel the run first.' });
      return false;
    }
    emptyTestVials();
    emit('emptied', { free: freeVials() });
    return true;
  }
  /** Ends a finished run so a new one can start. The finished run's optimizer and summary stay readable
   *  until the next start(). */
  function finish() {
    must(state === 'done', 'finish');
    state = 'idle';
  }
  function setSettings(s) {
    must(state === 'idle' || state === 'done', 'change settings');
    const nextS = { ...settings, ...s };
    getSurrogate(nextS.surrogate);
    const acq = getAcquisition(nextS.acquisition);
    if (s.acquisition && s.acquisition !== settings.acquisition && !s.params) nextS.params = defaultParams(acq);
    settings = nextS;
    if (state === 'idle') problem = makeProblem(settings); // the plots show the next run's range
  }
  /** The current or last run: settings, seed, points, values, best, and supplies used and refilled per liquid. */
  function summary() {
    const used = supplies.used();
    const ref = supplies.refills();
    const diff = (a, b) => Object.fromEntries(Object.keys(a).map((k) => [k, Math.round((a[k] - (b[k] || 0)) * 1e6) / 1e6]));
    return {
      settings: { ...settings, params: { ...settings.params } },
      seed,
      run: runCount,
      reused: opt ? opt.prior.map((p) => ({ x: [...p.x], y: p.y })) : [],
      bounds: problem.inputs.map((inp) => [inp.min, inp.max]),
      xs: opt ? opt.history.map((h) => [...h.x]) : [],
      ys: opt ? opt.history.map((h) => h.y) : [],
      best: opt && opt.best ? opt.best.y : null,
      // Under noise the answer is the model's pick (lowest model mean), not the lowest reading.
      ...(settings.noise > 0 && opt ? { modelPick: pickOf(opt) } : {}),
      used: runStart ? diff(used, runStart.used) : {},
      refills: runStart ? diff(ref, runStart.refills) : {},
    };
  }

  return {
    get problem() { return problem; },
    config,
    on(ev, cb) {
      (listeners[ev] ||= []).push(cb);
      return () => (listeners[ev] = listeners[ev].filter((f) => f !== cb));
    },
    get state() { return state; },
    get settings() { return { ...settings, params: { ...settings.params } }; },
    get optimizer() { return opt; },
    get pending() { return pending && { ...pending, x: [...pending.x] }; },
    /** While the run waits for supplies: { reason: 'short', short, have, need, message, proposal }; otherwise null. */
    get wait() { return wait && { ...wait, short: [...wait.short] }; },
    /** N5: the round plan and where the run is: { plan, round (1-based), size, done } while a run is on, else null. */
    get round() { return opt && rounds.length ? { plan: [...rounds], round: Math.min(roundIdx + 1, rounds.length), size: rounds[Math.min(roundIdx, rounds.length - 1)], done: roundDone } : null; },
    vials: () => vials.map((v) => ({ ...v })),
    freeVials,
    supplies,
    start, next, perform, complete, pause, resume, cancel, addSupply, emptyVials, finish, setSettings, summary,
  };
}
