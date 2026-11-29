// The GP posterior at one point, step by step, for the Model page (model.html). No DOM.
// It is a second implementation of the maths in src/surrogates/gp.js, written so every intermediate (ŷ, K, k*, L, z, w)
// can be shown. tests/site-model.test.js proves it equals createGP's predict to 1e-9, so the two cannot drift.
// Steps (as on the page's flowchart):
//   1 standardize ŷ = (y − ȳ)/s   2 K_ij = k(u_i, u_j) (+ noise and jitter on the diagonal)   3 K = L Lᵀ
//   4 k*_i = k(x*, u_i)            5 K w = k* (two triangular solves)                           6 μ̂ = w·ŷ, σ̂² = 1 − k*·w
//   7 μ = ȳ + s·μ̂, σ = s·σ̂
import { KERNELS, JITTER, BASE_LENGTHSCALES } from '../surrogates/gp.js';
import { cholesky, solveLower, solveUpperT, logDet, choleskySolve } from '../core/linalg.js';
import { mean, std } from '../core/stats.js';
import { waterToU } from './water-axis.js';
import { GRID_U } from './method-figure.js';

const KINDS = { matern52: 'matern52', rbf: 'rbf', m52: 'matern52', gaussian: 'rbf' };
const dot = (a, b) => a.reduce((t, v, i) => t + v * b[i], 0);

/** Steps 1 to 3 for tests at ml with values y: what does not depend on x*. */
function factor({ ml, y, lengthscale = 0.25, noiseSd = 0, kernel = 'matern52' }) {
  const k = KERNELS[KINDS[kernel]];
  if (!k) throw new Error(`Unknown kernel: ${kernel}`);
  const u = ml.map(waterToU);
  const ym = mean(y);
  let s = std(y);
  if (!(s > 1e-9)) s = 1; // as gp.js
  const yh = y.map((v) => (v - ym) / s);
  const noiseVar = (noiseSd / s) ** 2;
  const K = u.map((a, i) => u.map((b, j) => k((a - b) ** 2, lengthscale) + (i === j ? noiseVar + JITTER : 0)));
  const L = cholesky(K);
  return { k, u, ym, s, yh, K, L, lengthscale };
}

/** Steps 4 to 7 at x*, given the factor. */
function atPoint(f, uStar) {
  const ks = f.u.map((a) => f.k((uStar - a) ** 2, f.lengthscale));
  const z = Array.from(solveLower(f.L, ks));
  const w = Array.from(solveUpperT(f.L, z));
  const muHat = dot(w, f.yh);
  const varHat = Math.max(1 - dot(ks, w), 1e-9);
  return { ks, z, w, muHat, varHat, mu: f.ym + f.s * muHat, sd: f.s * Math.sqrt(varHat) };
}

/** All the steps at x* (ml). Needs at least two tests (the engine fits no model below two). */
export function posteriorSteps({ ml, y, xStarMl, lengthscale = 0.25, noiseSd = 0, kernel = 'matern52' }) {
  const f = factor({ ml, y, lengthscale, noiseSd, kernel });
  const p = atPoint(f, waterToU(xStarMl));
  return { u: f.u, ym: f.ym, s: f.s, yh: f.yh, K: f.K, ks: p.ks, L: f.L, z: p.z, w: p.w, muHat: p.muHat, varHat: p.varHat, mu: p.mu, sd: p.sd };
}

/** The posterior over GRID_U: { mean, sd, varHat } (one factorization for all points). */
export function posteriorGrid({ ml, y, lengthscale = 0.25, noiseSd = 0, kernel = 'matern52' }) {
  const f = factor({ ml, y, lengthscale, noiseSd, kernel });
  const pts = GRID_U.map(([u]) => atPoint(f, u));
  return { mean: pts.map((p) => p.mu), sd: pts.map((p) => p.sd), varHat: pts.map((p) => p.varHat) };
}

/** Uncertainty minimization: 1 − the mean over GRID_U of the posterior sd in standardized units (prior sd 1). 0 below two tests. */
export function uncertaintyMinimization({ ml, y, lengthscale = 0.25, noiseSd = 0, kernel = 'matern52' }) {
  if (ml.length < 2) return 0;
  const g = posteriorGrid({ ml, y, lengthscale, noiseSd, kernel });
  return 1 - g.varHat.reduce((t, v) => t + Math.sqrt(v), 0) / g.varHat.length;
}

/** The log marginal likelihood (up to a constant, as gp.js scores it) for every ℓ of gp.js's grid, and the best ℓ. */
export function logLikelihoods({ ml, y, noiseSd = 0, kernel = 'matern52' }) {
  const rows = BASE_LENGTHSCALES.map((lengthscale) => {
    const f = factor({ ml, y, lengthscale, noiseSd, kernel });
    const alpha = choleskySolve(f.L, f.yh);
    return { lengthscale, ll: -0.5 * dot(f.yh, alpha) - 0.5 * logDet(f.L) };
  });
  let best = rows[0];
  for (const r of rows) if (r.ll > best.ll) best = r;
  return { rows, best: best.lengthscale };
}

/** The log likelihood at any ℓ (for the "too short" and "too long" captions). */
export function logLikelihoodAt({ ml, y, lengthscale, noiseSd = 0, kernel = 'matern52' }) {
  const f = factor({ ml, y, lengthscale, noiseSd, kernel });
  return -0.5 * dot(f.yh, choleskySolve(f.L, f.yh)) - 0.5 * logDet(f.L);
}
