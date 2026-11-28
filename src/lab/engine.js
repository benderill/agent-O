// The lab's run engine: settings, supplies, vials, the Optimizer, and the run state machine from docs/lab-spec.md.
// Problem-independent and DOM-free. The problem supplies `buildScript({vialIndex, waterMl})` and
// `camera(x) -> {lab, target, dE}`; see src/lab/dilution/lab.js.
//
// One test, driven by the page (or a test):
//   const r = lab.next();           // 'ready' with the robot script, or 'waiting' for supplies
//   for (const a of r.script) lab.perform(a);   // optional: the scene calls this as each action ends
//   lab.complete();                 // records the measurement (performs any actions not yet performed)
//
// States: idle -> running -> done; running <-> paused; running -> waiting -> running;
//         running | paused | waiting -> cancelled -> idle. finish() returns done -> idle for a new run.
import { Optimizer, latinHypercube } from '../optimizer.js';
import { mulberry32 } from '../core/rng.js';
import { fromUnit } from '../core/space.js';
import { getSurrogate } from '../surrogates/index.js';
import { getAcquisition, defaultParams } from '../acquisition/index.js';
import { createSupplies } from './supplies.js';
import { GP_JITTER } from './config.js';

const KERNEL = { 'gp-rbf': 'RBF', 'gp-matern': 'Matern52' };
const r1 = (v) => v.toFixed(1);

export function createLab({ makeProblem, config, buildScript, camera }) {
  const problem = makeProblem();
  const listeners = {};
  const emit = (ev, data = {}) => (listeners[ev] || []).forEach((cb) => cb(data));
  const supplies = createSupplies(config.capacity, { lowFraction: config.lowFraction, dyePerTest: config.dyePerTest });
  const emptyVial = () => ({ dye: 0, water: 0 });
  const target = problem.optimum.x[0];
  const vials = [{ dye: config.dyePerTest, water: target }, ...Array.from({ length: config.testVials }, emptyVial)];
  let settings = { surrogate: 'gp-rbf', acquisition: 'ei', params: defaultParams(getAcquisition('ei')), sameStart: true };
  let state = 'idle';
  let opt = null;
  let pending = null; // the prepared test: { n, vial, x, script, done }
  let runCount = 0;
  let runStart = null; // supplies used and refills at the start of the run
  let startX = []; // the run's starting waters, in ml

  const must = (ok, what) => {
    if (!ok) throw new Error(`Cannot ${what} while ${state}`);
  };
  const freeVials = () => vials.slice(1).filter((v) => v.dye === 0 && v.water === 0).length;
  const emptyTestVials = () => vials.slice(1).forEach((v) => Object.assign(v, emptyVial()));

  function start() {
    must(state === 'idle', 'start a run');
    if (freeVials() < config.budget) throw new Error(`Empty the vials first: a run needs ${config.budget} free vials.`);
    runCount++;
    const n0 = config.fixedStart.length;
    const initX = settings.sameStart
      ? config.fixedStart.map((w) => [w])
      : latinHypercube(n0, 1, mulberry32(runCount)).map((u) => fromUnit(problem, u));
    startX = initX.map((x) => x[0]);
    opt = new Optimizer({ problem, initX, budget: config.budget, seed: runCount, surrogate: settings.surrogate, acquisition: settings.acquisition, params: settings.params });
    runStart = { used: supplies.used(), refills: supplies.refills() };
    pending = null;
    state = 'running';
    emit('started', { settings: { ...settings }, initX: [...startX] });
  }

  /** Prepares the next test: asks the optimizer, checks supplies. From 'waiting' it checks again after a refill
   *  and returns the same proposal; the optimizer is not touched while waiting. */
  function next() {
    must(state === 'running' || state === 'waiting', 'prepare a test');
    if (!pending) {
      const n = opt.history.length;
      let x;
      if (n < opt.nInit) {
        x = startX[n];
        emit('start-point', { i: n + 1, of: opt.nInit, x });
      } else {
        const p = opt.propose();
        x = fromUnit(problem, p.u)[0];
        if (opt.surrogate.random) emit('random', { x });
        else {
          const model = opt.model();
          emit('fit', { surrogate: settings.surrogate, kernel: KERNEL[settings.surrogate] || opt.surrogate.label, lengthscale: model.lengthscale, jitter: GP_JITTER, n });
          emit('acq', { acquisition: settings.acquisition, label: opt.acquisition.id.toUpperCase(), best: opt.best.y, x, value: p.score });
        }
      }
      const vial = n + 1;
      pending = { n, vial, x, script: buildScript({ vialIndex: vial, waterMl: x }), done: 0 };
    }
    const check = supplies.canRun({ waterMl: pending.x });
    if (!check.ok) {
      state = 'waiting';
      const test = pending.n + 1;
      const message = `Out of ${check.short}. Test ${test} needs ${r1(check.need)} ml and the reservoir has ${r1(check.have)} ml.`;
      emit('short', { short: check.short, have: check.have, need: check.need, test, message });
      return { status: 'waiting', short: check.short, message };
    }
    state = 'running';
    return { status: 'ready', script: pending.script, proposal: { test: pending.n + 1, vial: pending.vial, x: pending.x } };
  }

  /** Applies one action's effect on supplies and vials, in script order. The scene calls this as actions end. */
  function perform(action) {
    must(state === 'running' || state === 'paused', 'perform an action');
    if (!pending || pending.script[pending.done] !== action) throw new Error('Actions must be performed in script order');
    pending.done++;
    if (action.type === 'aspirate') {
      const level = action.liquid === 'dye' ? supplies.drawDye(action.ml) : supplies.drawWater(action.ml);
      emit('aspirate', { liquid: action.liquid, ml: action.ml, vial: pending.vial, level });
    } else if (action.type === 'dispense') {
      vials[action.vial][action.liquid] += action.ml;
      emit('dispense', { liquid: action.liquid, ml: action.ml, vial: action.vial, level: supplies.level(action.liquid) });
    } else if (action.type === 'camera') {
      emit('camera', { vial: pending.vial, ...camera(pending.x) });
    }
  }

  /** Records the measurement of the prepared test. */
  function complete() {
    must(state === 'running', 'complete a test');
    if (!pending) throw new Error('No test is prepared: call next() first');
    while (pending.done < pending.script.length) perform(pending.script[pending.done]);
    const rec = opt.step();
    if (Math.abs(rec.x[0] - pending.x) > 1e-9) throw new Error(`Optimizer evaluated ${rec.x[0]} instead of ${pending.x}`);
    pending = null;
    const remaining = config.budget - opt.history.length;
    emit('tell', { test: rec.iter, x: rec.x[0], y: rec.y, best: opt.best.y, remaining });
    if (opt.done) {
      state = 'done';
      emit('done', summary());
    }
    return rec;
  }

  function pause() {
    must(state === 'running', 'pause');
    state = 'paused';
    emit('paused', {});
  }
  function resume() {
    must(state === 'paused', 'resume');
    state = 'running';
    emit('resumed', {});
  }
  function cancel() {
    must(['running', 'paused', 'waiting'].includes(state), 'cancel');
    const tests = opt.history.length;
    state = 'cancelled';
    emptyTestVials();
    opt = null;
    pending = null;
    emit('cancelled', { tests });
    state = 'idle';
  }
  function addSupply(kind) {
    const level = supplies.refill(kind);
    emit('added', { kind, level });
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
  }
  function summary() {
    const used = supplies.used();
    const ref = supplies.refills();
    return {
      settings: { ...settings, params: { ...settings.params } },
      waters: opt ? opt.history.map((h) => h.x[0]) : [],
      ys: opt ? opt.history.map((h) => h.y) : [],
      best: opt && opt.best ? opt.best.y : null,
      dyeUsed: used.dye - runStart.used.dye,
      waterUsed: used.water - runStart.used.water,
      refills: { dye: ref.dye - runStart.refills.dye, water: ref.water - runStart.refills.water },
    };
  }

  return {
    problem,
    on(ev, cb) {
      (listeners[ev] ||= []).push(cb);
      return () => (listeners[ev] = listeners[ev].filter((f) => f !== cb));
    },
    get state() { return state; },
    get settings() { return { ...settings, params: { ...settings.params } }; },
    get optimizer() { return opt; },
    get pending() { return pending && { ...pending }; },
    vials: () => vials.map((v) => ({ ...v })),
    freeVials,
    supplies,
    start, next, perform, complete, pause, resume, cancel, addSupply, emptyVials, finish, setSettings, summary,
  };
}
