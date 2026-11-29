// M2: downloads/gp_posterior.py (the full script behind the Model page's code window). It runs with python3 and numpy
// when they are there; otherwise the run checks are skipped with a message.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { posteriorSteps } from '../src/site/posterior-steps.js';
import { uToWater } from '../src/site/water-axis.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const script = fileURLToPath(new URL('../downloads/gp_posterior.py', import.meta.url));

/** The first Python that runs and has numpy, or null. */
function findPython() {
  for (const cmd of ['python3', 'python', `${root}.venv/Scripts/python.exe`, `${root}.venv/bin/python`]) {
    const r = spawnSync(cmd, ['-I', '-c', 'import numpy; print("ok")'], { encoding: 'utf8', timeout: 20000 });
    if (r.status === 0 && r.stdout.trim() === 'ok') return cmd;
  }
  return null;
}
const python = findPython();
const skip = python ? false : 'python3 with numpy not found';

test('M2: the script exists and is linked from the site', () => {
  assert.ok(existsSync(script));
  const src = readFileSync(script, 'utf8');
  assert.ok(src.startsWith('"""Step-by-step GP posterior (Matern 5/2) for a handful of tests.'));
  assert.ok(src.includes('def posterior(u, y, x_star, l=LENGTHSCALE, noise_sd=NOISE_SD, verbose=True):'));
  assert.ok(readFileSync(new URL('../README.md', import.meta.url), 'utf8').includes('downloads/gp_posterior.py'));
});

test('M2: running it prints the two posteriors', { skip }, () => {
  const r = spawnSync(python, ['-I', script], { encoding: 'utf8', timeout: 30000 });
  assert.equal(r.status, 0, r.stderr);
  const [first, second] = r.stdout.split('--- add a test');
  assert.ok(first.includes('mu = 6.743   sd = 2.673'), first);
  assert.ok(second.includes('mu = 3.172   sd = 1.241'), second);
});

test('M2: the Python steps equal posteriorSteps for the same tests (1e-6)', { skip }, () => {
  const cases = [
    { u: [0.2, 0.5, 0.9], y: [10, 4, 20], x: 0.6, l: 0.25, noise: 0 },
    { u: [0.2, 0.5, 0.9, 0.7], y: [10, 4, 20, 6], x: 0.6, l: 0.25, noise: 0 },
    { u: [0.1, 0.35, 0.55, 0.8, 0.95], y: [60, 30, 8, 3, 12], x: 0.45, l: 0.4, noise: 2 },
  ];
  const code = `import sys, json; sys.path.insert(0, ${JSON.stringify(fileURLToPath(new URL('../downloads/', import.meta.url)))})
import gp_posterior as g
out = []
for c in json.loads(sys.argv[1]):
    mu, sd, w = g.posterior(c["u"], c["y"], c["x"], l=c["l"], noise_sd=c["noise"], verbose=False)
    out.append({"mu": float(mu), "sd": float(sd), "w": [float(v) for v in w]})
print(json.dumps(out))`;
  const r = spawnSync(python, ['-I', '-c', code, JSON.stringify(cases)], { encoding: 'utf8', timeout: 30000 });
  assert.equal(r.status, 0, r.stderr);
  const py = JSON.parse(r.stdout);
  cases.forEach((c, i) => {
    const js = posteriorSteps({ ml: c.u.map(uToWater), y: c.y, xStarMl: uToWater(c.x), lengthscale: c.l, noiseSd: c.noise });
    assert.ok(Math.abs(js.mu - py[i].mu) < 1e-6, `mu ${js.mu} ${py[i].mu}`);
    assert.ok(Math.abs(js.sd - py[i].sd) < 1e-6, `sd ${js.sd} ${py[i].sd}`);
    js.w.forEach((v, k) => assert.ok(Math.abs(v - py[i].w[k]) < 1e-6, `w${k}`));
  });
});

test('F1: the Python file numbers its blocks "Step 1" to "Step 7", in order, once each (the flowchart\'s order)', () => {
  const src = readFileSync(script, 'utf8');
  const steps = [...src.matchAll(/# Step (\S+):/g)].map((m) => m[1]);
  assert.deepEqual(steps, ['1', '2', '3', '4', '5', '6', '7']);
  // Cholesky before k*, and k* before the solves.
  const at = (s) => src.indexOf(s);
  assert.ok(at('np.linalg.cholesky(K)') < at('ks = kernel(x_star - u, l)') && at('ks = kernel(x_star - u, l)') < at('np.linalg.solve(L, ks)'));
  const printed = [...src.matchAll(/show\(f?"Step (\d)/g)].map((m) => m[1]);
  assert.deepEqual(printed, ['1', '2', '3', '4', '5', '6', '6', '7'], 'the mean and the variance both print as Step 6');
});
