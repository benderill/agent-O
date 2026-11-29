// model.html, section 3 "The hyperparameters": the data behind the length scale and noise panels (pure, no DOM).
import { logLikelihoods, logLikelihoodAt } from './posterior-steps.js';
import { trueDeltaE } from './method-figure.js';
import { mulberry32, randn } from '../core/rng.js';

/** The example tests used when the sandbox has fewer than three. */
export const EXAMPLE_TESTS = [0.4, 2.3, 6.8, 17.5, 12];
export const TOO_SHORT = 0.05;
export const TOO_LONG = 0.9;
export const NOISE_EXAMPLE_SD = 4;
export const NOISE_EXAMPLE_SEED = 44;

/** The tests the length scale panels use: the sandbox's (with their readings) when there are three or more. */
export function lengthTests(sandboxTests) {
  if (sandboxTests.length >= 3) return { tests: sandboxTests.map((t) => ({ ml: t.ml, y: t.y })), example: false };
  return { tests: EXAMPLE_TESTS.map((ml) => ({ ml, y: trueDeltaE(ml) })), example: true };
}

/** The three length scale panels: too short, chosen by the marginal likelihood (gp.js's grid), too long. */
export function lengthPanels(tests, { noiseSd = 0, kernel = 'matern52' } = {}) {
  const ml = tests.map((t) => t.ml);
  const y = tests.map((t) => t.y);
  const { best } = logLikelihoods({ ml, y, noiseSd, kernel });
  const llBest = logLikelihoodAt({ ml, y, lengthscale: best, noiseSd, kernel });
  const rel = (l) => logLikelihoodAt({ ml, y, lengthscale: l, noiseSd, kernel }) - llBest;
  return [
    { id: 'short', lengthscale: TOO_SHORT, title: 'too short', rel: rel(TOO_SHORT), text: 'memorizes the tests: exact at each one, no idea in between; the band balloons between tests' },
    { id: 'chosen', lengthscale: best, title: 'chosen by the data', rel: 0, text: 'chosen by the data' },
    { id: 'long', lengthscale: TOO_LONG, title: 'too long', rel: rel(TOO_LONG), text: 'is stiff: it misses the bends' },
  ];
}

/** "log-likelihood −12.3" (relative to the chosen ℓ; the chosen one reads 0.0). */
export const relText = (v) => `log-likelihood ${Math.abs(v) < 0.05 ? '0.0' : (v < 0 ? '−' : '+') + Math.abs(v).toFixed(1)}`;

/** The five example tests with seeded noisy readings (sd 4 ΔE), never below 0. */
export function noisyExample() {
  const rng = mulberry32(NOISE_EXAMPLE_SEED);
  return EXAMPLE_TESTS.map((ml) => ({ ml, y: Math.max(0, trueDeltaE(ml) + NOISE_EXAMPLE_SD * randn(rng)) }));
}
