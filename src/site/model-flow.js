// Section 2 of model.html, "The mechanics of a Gaussian process": the flowchart (SVG), the code window (Python) and
// the printed numbers (before -> after the last test). Pure, no DOM.
import { posteriorSteps } from './posterior-steps.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const n1 = (v) => Number(v).toFixed(1);
const n2 = (v) => Number(v).toFixed(2);
const n3 = (v) => (Math.abs(v) < 5e-4 ? '0.000' : Number(v).toFixed(3));

/** The function posterior() of downloads/gp_posterior.py, verbatim (tests/site-model.test.js compares the two). */
export const POSTERIOR_CODE = `def posterior(u, y, x_star, l=LENGTHSCALE, noise_sd=NOISE_SD, verbose=True):
    u = np.asarray(u, float)
    y = np.asarray(y, float)
    n = len(u)
    show = print if verbose else (lambda *a, **k: None)
    np.set_printoptions(precision=3, suppress=True)

    # Step 1: standardize
    ym, s = y.mean(), y.std()              # population std
    yh = (y - ym) / s
    show(f"Step 1  mean={ym:.3f}  s={s:.3f}  standardized y = {yh}")

    # Step 2: K (positions only) + noise + jitter on the diagonal
    K = kernel(u[:, None] - u[None, :], l)
    K += ((noise_sd / s) ** 2 + JITTER) * np.eye(n)
    show("Step 2  K =\\n", K)

    # Step 3: similarity of x* to each test
    ks = kernel(x_star - u, l)
    show("Step 3  k* =", ks)

    # Step 4: Cholesky  K = L L^T
    L = np.linalg.cholesky(K)
    show("Step 4  L =\\n", L)

    # Step 5: weights from K w = k*  (two triangular solves, no inverse)
    z = np.linalg.solve(L, ks)             # forward:  L z = k*
    w = np.linalg.solve(L.T, z)            # backward: L^T w = z
    show("Step 5  z =", z, "\\n        weights w =", w)

    # Step 6/7: posterior mean and variance (standardized units)
    mh = w @ yh
    vh = max(1.0 - ks @ w, 1e-9)           # prior variance k(x*,x*) = 1
    show(f"Step 6  mean_hat = sum(w*y_hat) = {mh:.3f}")
    show(f"Step 7  var_hat = 1 - k*.w = {vh:.3f}")

    # Step 8: back to original units
    mu, sd = ym + s * mh, s * np.sqrt(vh)
    show(f"Step 8  mu = {mu:.3f}   sd = {sd:.3f}   ->  Normal({mu:.2f}, {sd:.2f}^2)")
    return mu, sd, w`;

/** The flowchart step (1 to 7) of each commented block of the Python code, by the comment's start. */
export const CODE_BADGES = [
  ['# Step 1:', 1], ['# Step 2:', 2], ['# Step 3:', 4], ['# Step 4:', 3], ['# Step 5:', 5], ['# Step 6/7:', 6], ['# Step 8:', 7],
];

/** The code window's HTML: the signature with the live ℓ and noise, and a numbered badge on each block. */
export function codeHtml({ lengthscale, noiseSd }) {
  const lines = POSTERIOR_CODE.split('\n');
  lines[0] = `def posterior(u, y, x_star, l=${Number(lengthscale).toFixed(2)}, noise_sd=${Number(noiseSd).toFixed(1)}, verbose=True):`;
  return lines.map((line) => {
    const b = CODE_BADGES.find(([start]) => line.trim().startsWith(start));
    const text = esc(line);
    if (!b) return `<span class="code-line">${text}</span>`;
    return `<span class="code-line code-comment">${text}<span class="code-badge" aria-label="flowchart step ${b[1]}">${b[1]}</span></span>`;
  }).join('\n');
}

/** The seven boxes: [equation, caption]. */
export function flowBoxes({ xStar, mu, sd }) {
  return [
    ['ŷ = (y − ȳ) / s', 'standardize the measurements'],
    ['Kᵢⱼ = k(xᵢ, xⱼ)', 'covariance matrix: one new row and column'],
    ['K = L Lᵀ', 'factor it once (Cholesky)'],
    ['k*ᵢ = k(x*, xᵢ)', `how close x* (${n1(xStar)} ml) is to each test`],
    ['K w = k*', 'solve for the weights, no inverse'],
    ['μ̂ = Σ wᵢ ŷᵢ and σ̂² = 1 − k*ᵀ w', 'posterior mean and variance, from ① and ⑤'],
    ['μ = ȳ + s·μ̂ and σ = s·σ̂', 'back to ΔE units', mu == null ? 'needs two tests' : `μ ${n2(mu)} · σ ${n2(sd)}`],
  ];
}

/** The flowchart as one SVG: a "New test" pill, then seven numbered boxes top to bottom (no arrows). */
export function flowchartSvg({ newTest = null, xStar, mu = null, sd = null }) {
  const W = 440;
  const boxH = 58;
  const gap = 10;
  const top = 50;
  const boxes = flowBoxes({ xStar, mu, sd });
  const pill = newTest ? `New test: ${n1(newTest.ml)} ml gives ΔE ${n2(newTest.y)}, so u and y grow by one` : 'New test: add one and u and y grow by one';
  let s = `<rect class="fl-pill" x="10" y="8" width="${W - 20}" height="30" rx="15"/><text class="fl-pill-text" x="${W / 2}" y="28" text-anchor="middle">${esc(pill)}</text>`;
  boxes.forEach(([eq, cap, result], i) => {
    const y = top + i * (boxH + gap);
    s += `<g class="fl-box${i === 6 ? ' fl-last' : ''}"><rect x="10" y="${y}" width="${W - 20}" height="${boxH}" rx="6"/>` +
      `<circle class="fl-num" cx="34" cy="${y + boxH / 2}" r="13"/><text class="fl-num-text" x="34" y="${y + boxH / 2 + 5}" text-anchor="middle">${i + 1}</text>` +
      `<text class="fl-eq" x="58" y="${y + 24}">${esc(eq)}</text><text class="fl-cap" x="58" y="${y + 45}">${esc(cap)}</text>` +
      (result ? `<text class="fl-result" x="${W - 20}" y="${y + 24}" text-anchor="end">${esc(result)}</text>` : '') + '</g>';
  });
  const H = top + 7 * (boxH + gap);
  const words = boxes.map(([eq, cap, result], i) => `${i + 1}: ${eq}, ${cap}${result ? `, ${result}` : ''}.`).join(' ');
  const aria = 'The seven steps of the Gaussian process posterior, from standardizing the measurements to the mean and spread in ΔE units.';
  return `<svg class="flow-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${aria}">${s}</svg><p class="visually-hidden">${esc(`${pill}. ${words}`)}</p>`;
}

/** The printed block: w, mu_hat and (mu, sd) at x*, before -> after the last test. Needs three tests. */
export function printedBlock({ ml, y, xStarMl, lengthscale, noiseSd, kernel }) {
  if (ml.length < 3) return { text: 'Add tests to see the printed numbers', after: null };
  const opts = { xStarMl, lengthscale, noiseSd, kernel };
  const b = posteriorSteps({ ml: ml.slice(0, -1), y: y.slice(0, -1), ...opts });
  const a = posteriorSteps({ ml, y, ...opts });
  const vec = (w) => `[${w.map(n3).join(' ')}]`;
  const text = [
    `w        = ${vec(b.w)}`,
    `        -> ${vec(a.w)}`,
    `mu_hat   = ${n3(b.muHat)}  ->  ${n3(a.muHat)}`,
    `(mu, sd) = (${n2(b.mu)}, ${n2(b.sd)})  ->  (${n2(a.mu)}, ${n2(a.sd)})`,
  ].join('\n');
  return { text, before: b, after: a };
}
