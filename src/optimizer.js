// The Bayesian optimization loop. It works on any problem that follows the interface in src/problems/index.js.
//
//   const opt = new Optimizer({ problem, surrogate: 'gp-rbf', acquisition: 'ei', budget: 20, seed: 1 });
//   opt.step();          // evaluate one point (initial design first, then model-chosen points)
//   opt.runToBudget();   // or run everything
//   opt.history          // [{ x, u, y, source, iter }]
//
// All problems are minimized. Inputs are handled in the unit cube internally.

import { mulberry32, randn } from './core/rng.js';
import { fromUnit, toUnit } from './core/space.js';
import { std } from './core/stats.js';
import { getSurrogate } from './surrogates/index.js';
import { getAcquisition, defaultParams } from './acquisition/index.js';

/** Space-filling random design: each axis is split into n strata and each stratum is used once. */
export function latinHypercube(n, d, rng) {
  const pts = Array.from({ length: n }, () => new Array(d));
  for (let j = 0; j < d; j++) {
    const perm = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const k = Math.floor(rng() * (i + 1));
      [perm[i], perm[k]] = [perm[k], perm[i]];
    }
    for (let i = 0; i < n; i++) pts[i][j] = (perm[i] + rng()) / n;
  }
  return pts;
}

/** Regular grid over the unit square (d = 2, row-major with x varying fastest) or unit interval (d = 1). */
export function gridPoints(d, n) {
  if (d === 1) return Array.from({ length: n }, (_, i) => [i / (n - 1)]);
  const out = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) out.push([c / (n - 1), r / (n - 1)]);
  return out;
}

/** Candidate points where the acquisition function is evaluated. Grids in 1-2 inputs, random search beyond. */
export function candidateSet(d, rng, bestU) {
  if (d === 1) return gridPoints(1, 401);
  if (d === 2) return gridPoints(2, 51);
  const out = [];
  for (let i = 0; i < 3000; i++) out.push(Array.from({ length: d }, () => rng()));
  if (bestU) {
    for (const s of [0.02, 0.05, 0.1, 0.2]) {
      for (let i = 0; i < 250; i++) {
        out.push(bestU.map((v) => Math.min(1, Math.max(0, v + s * randn(rng)))));
      }
    }
  }
  return out;
}

/** N5: the smallest distance (unit cube) between two tests proposed in the same round. */
export const BATCH_SPACING = 0.02;

export class Optimizer {
  /**
   * initX: optional starting points in real units, such as [[2], [25], [5], [18]]. When given, they replace the
   * Latin hypercube design, are evaluated first and in this order, and nInit becomes their number.
   * initData: optional earlier measurements [{ x, y }] in real units. They are data for the model from the start but
   * are not evaluations of this run: they stay out of `history`, do not count against the budget, and `best` is
   * still the best of this run's own evaluations. The model, the acquisition's incumbent and the proposals use them.
   * modelNoise: the observation noise sd the model is told about (default: noise). 0 means the model treats every
   * reading as exact (jitter only).
   * incumbent: 'observed' (the lowest value seen, default) or 'mean' (the lowest model mean at the tested points,
   * the better reference when readings are noisy).
   */
  constructor({ problem, surrogate = 'gp-rbf', acquisition = 'ei', params, budget = 20, seed = 1, noise = 0, modelNoise, incumbent = 'observed', nInit, initX, initData }) {
    this.problem = problem;
    this.d = problem.inputs.length;
    this.seed = seed;
    this.noise = noise;
    this.modelNoise = modelNoise ?? noise;
    this.incumbentRule = incumbent;
    this.fits = 0; // how often the model was fitted to real data (believer fits in proposeBatch are not counted)
    this.modelLimit = null; // while set, the model sees only the first modelLimit data points (a round in progress)
    this.budget = budget;
    this.history = [];
    this.prior = (initData || []).map((d) => {
      if (!Array.isArray(d.x) || d.x.length !== problem.inputs.length || !Number.isFinite(d.y)) throw new Error('initData must be a list of { x, y } with one value per input');
      return { x: [...d.x], u: toUnit(problem, d.x), y: d.y, source: 'reused', iter: null };
    });
    this._rng = mulberry32(seed);
    if (initX) {
      if (!Array.isArray(initX) || !initX.length || initX.some((x) => !Array.isArray(x) || x.length !== this.d)) {
        throw new Error(`initX must be a non-empty list of points with ${this.d} value(s) each`);
      }
      this.nInit = initX.length;
      this._initU = initX.map((x) => toUnit(problem, x));
      this._initX = initX.map((x) => [...x]); // evaluated exactly as given, without a round trip through the unit cube
    } else {
      this.nInit = nInit ?? Math.min(Math.max(2, this.d + 1), 10);
      this._initU = latinHypercube(this.nInit, this.d, this._rng);
    }
    this.setStrategy({ surrogate, acquisition, params });
  }

  /** Changes the surrogate, acquisition function or its parameters. Past evaluations are kept. */
  setStrategy({ surrogate, acquisition, params } = {}) {
    if (surrogate) this.surrogate = getSurrogate(surrogate);
    if (acquisition) {
      this.acquisition = getAcquisition(acquisition);
      this.params = { ...defaultParams(this.acquisition), ...(params || {}) };
    } else if (params) {
      this.params = { ...this.params, ...params };
    }
    this._model = null;
    this._modelN = -1;
  }

  get done() {
    return this.history.length >= this.budget;
  }

  get best() {
    let b = null;
    for (const h of this.history) if (!b || h.y < b.y) b = h;
    return b;
  }

  /** All data the model sees: the earlier measurements (initData), then this run's evaluations. */
  get data() {
    return this.prior.length ? [...this.prior, ...this.history] : this.history;
  }

  /** The lowest value in all the data (the acquisition's incumbent); the same as best without initData. */
  get incumbent() {
    let b = null;
    for (const h of this.data) if (!b || h.y < b.y) b = h;
    return b;
  }

  /** The acquisition's reference value: the lowest value seen, or (incumbent 'mean') the lowest model mean at the
   *  tested points. */
  incumbentValue() {
    const model = this.incumbentRule === 'mean' ? this.model() : null;
    if (!model) return this.incumbent.y;
    return Math.min(...model.predict(this.data.map((h) => h.u)).mean);
  }

  /**
   * The model's pick: where the model mean is lowest (a 401-point grid for one input, 51 x 51 for two, else the
   * tested points). Returns { x, u, mean, sd }, or null without a model. Under noise this, not the lowest reading,
   * is the run's answer.
   */
  modelPick() {
    const model = this.model();
    if (!model) return null;
    const U = this.d <= 2 ? gridPoints(this.d, this.d === 1 ? 401 : 51) : this.data.map((h) => h.u);
    const { mean, std: sd } = model.predict(U);
    let k = 0;
    for (let i = 1; i < mean.length; i++) if (mean[i] < mean[k]) k = i;
    return { x: fromUnit(this.problem, U[k]), u: [...U[k]], mean: mean[k], sd: sd[k] };
  }

  /** Best observed value after each evaluation. */
  bestSoFar() {
    const out = [];
    let b = Infinity;
    for (const h of this.history) {
      b = Math.min(b, h.y);
      out.push(b);
    }
    return out;
  }

  _observe(u, source, exactX, measured) {
    const x = exactX ? [...exactX] : fromUnit(this.problem, u);
    const y = measured != null ? measured : this.problem.evaluate(x) + (this.noise > 0 ? this.noise * randn(this._rng) : 0);
    const rec = { x, u, y, source, iter: this.history.length + 1 };
    this.history.push(rec);
    return rec;
  }

  /** Evaluates one more point. Returns the record, or null once the budget is spent. { y }: a measurement made
   *  outside (for example a lab reading with noise) to record instead of evaluating the problem. */
  step({ y, x } = {}) {
    if (this.done) return null;
    const n = this.history.length;
    if (n < this.nInit) return this._observe(this._initU[n], 'init', this._initX && this._initX[n], y);
    // x: a point chosen earlier (a round's proposal, N5) to evaluate instead of proposing now.
    if (x) return this._observe(toUnit(this.problem, x), 'batch', x, y);
    const { u } = this.propose();
    return this._observe(u, this.surrogate.random ? 'random' : 'model', null, y);
  }

  runToBudget() {
    while (!this.done) this.step();
  }

  /** The surrogate fitted to the current history, or null when there is no model or too little data. */
  model() {
    const data = this.modelLimit == null ? this.data : this.data.slice(0, this.modelLimit);
    if (this.surrogate.random || data.length < 2) return null;
    if (this._modelN !== data.length) {
      this._model = this.surrogate.fit(
        data.map((h) => h.u),
        data.map((h) => h.y),
        { noiseSd: this.modelNoise },
      );
      this._modelN = data.length;
      this.fits++;
    }
    return this._model;
  }

  /** Surrogate predictions and acquisition scores at points U in the unit cube. Null when there is no model. */
  analyze(U) {
    const model = this.model();
    if (!model) return null;
    const { mean, std: sd } = model.predict(U);
    let scale = std(this.data.map((h) => h.y));
    if (!(scale > 1e-9)) scale = 1;
    const score = this.acquisition.score({ mean, std: sd, best: this.incumbentValue(), scale, params: this.params });
    return { mean, std: sd, score };
  }

  /** The next point the strategy would evaluate. Depends only on the history and the seed, so it can be previewed. */
  propose() {
    const rng = mulberry32((this.seed * 1000003 + this.history.length * 7919) >>> 0);
    if (this.surrogate.random || !this.model()) {
      return { u: Array.from({ length: this.d }, () => rng()), score: null };
    }
    const inc = this.incumbent;
    const cand = candidateSet(this.d, rng, inc ? inc.u : null);
    const a = this.analyze(cand);
    let pick = -1;
    for (let i = 0; i < cand.length; i++) {
      if (this._tooClose(cand[i])) continue;
      if (pick < 0 || a.score[i] > a.score[pick]) pick = i;
    }
    if (pick < 0) return { u: cand[0], score: null };
    return { u: cand[pick], score: a.score[pick] };
  }

  /**
   * N5: k proposals for one round with the "kriging believer". The model is fitted once on the real data (its length
   * scale too); after each pick the point is added with the model's predicted mean as a fake measurement, the GP is
   * refit with the same length scale and noise, and the next point is chosen; the acquisition's reference value also
   * includes the believed values. The fake points are dropped afterwards.
   * Returns [{ u, score, believer }] (believer: true from the 2nd pick on). Without a model the picks are random.
   */
  proposeBatch(k) {
    const n = this.history.length;
    const base = this.surrogate.random ? null : this.model();
    if (!base) {
      return Array.from({ length: k }, (_, i) => {
        const rng = mulberry32((this.seed * 1000003 + (n + i) * 7919) >>> 0);
        return { u: Array.from({ length: this.d }, () => rng()), score: null, believer: i > 0 };
      });
    }
    const data = this.modelLimit == null ? this.data : this.data.slice(0, this.modelLimit);
    const realY = data.map((h) => h.y);
    let scale = std(realY);
    if (!(scale > 1e-9)) scale = 1;
    const best = this.incumbentValue();
    const fakes = [];
    const out = [];
    let model = base;
    for (let i = 0; i < k; i++) {
      const rng = mulberry32((this.seed * 1000003 + (n + i) * 7919) >>> 0);
      const inc = this.incumbent;
      const cand = candidateSet(this.d, rng, inc ? inc.u : null);
      const { mean, std: sd } = model.predict(cand);
      // The believed values count as data, so the reference value also drops to the lowest of them.
      const bestNow = Math.min(best, ...fakes.map((f) => f.y));
      const score = this.acquisition.score({ mean, std: sd, best: bestNow, scale, params: this.params });
      const taken = data.map((h) => h.u);
      const d2 = (a, b) => a.reduce((s, v, m) => s + (v - b[m]) ** 2, 0);
      let pick = -1;
      for (let j = 0; j < cand.length; j++) {
        if (taken.some((u) => d2(u, cand[j]) < 1e-6)) continue;
        // Keep a round's picks apart: a believed point rules out its close neighbours (BATCH_SPACING in the unit
        // cube), because when the model is confident EI can still peak right next to it.
        if (fakes.some((f) => d2(f.u, cand[j]) < BATCH_SPACING ** 2)) continue;
        if (pick < 0 || score[j] > score[pick]) pick = j;
      }
      if (pick < 0) pick = 0;
      out.push({ u: cand[pick], score: score[pick], believer: i > 0 });
      if (i === k - 1) break;
      // The believer: pretend the pick measured what the model predicts there.
      fakes.push({ u: cand[pick], y: mean[pick] });
      model = this.surrogate.fit([...data.map((h) => h.u), ...fakes.map((f) => f.u)], [...realY, ...fakes.map((f) => f.y)], { noiseSd: this.modelNoise, lengthscale: base.lengthscale });
    }
    return out;
  }

  _tooClose(u) {
    for (const h of this.data) {
      let s = 0;
      for (let j = 0; j < u.length; j++) {
        const t = u[j] - h.u[j];
        s += t * t;
      }
      if (s < 1e-6) return true;
    }
    return false;
  }
}

/** Baseline: best observed value after each of `budget` uniformly random evaluations. */
export function randomSearch(problem, budget, seed, noise = 0) {
  const rng = mulberry32((seed ^ 0x9e3779b9) >>> 0);
  const d = problem.inputs.length;
  const out = [];
  let best = Infinity;
  for (let i = 0; i < budget; i++) {
    const u = Array.from({ length: d }, () => rng());
    const y = problem.evaluate(fromUnit(problem, u)) + (noise > 0 ? noise * randn(rng) : 0);
    best = Math.min(best, y);
    out.push(best);
  }
  return out;
}
