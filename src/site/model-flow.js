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

    # Step 3: Cholesky  K = L L^T
    L = np.linalg.cholesky(K)
    show("Step 3  L =\\n", L)

    # Step 4: similarity of x* to each test
    ks = kernel(x_star - u, l)
    show("Step 4  k* =", ks)

    # Step 5: weights from K w = k*  (two triangular solves, no inverse)
    z = np.linalg.solve(L, ks)             # forward:  L z = k*
    w = np.linalg.solve(L.T, z)            # backward: L^T w = z
    show("Step 5  z =", z, "\\n        weights w =", w)

    # Step 6: posterior mean and variance (standardized units)
    mh = w @ yh
    vh = max(1.0 - ks @ w, 1e-9)           # prior variance k(x*,x*) = 1
    show(f"Step 6  mean_hat = sum(w*y_hat) = {mh:.3f}")
    show(f"Step 6  var_hat = 1 - k*.w = {vh:.3f}")

    # Step 7: back to original units
    mu, sd = ym + s * mh, s * np.sqrt(vh)
    show(f"Step 7  mu = {mu:.3f}   sd = {sd:.3f}   ->  Normal({mu:.2f}, {sd:.2f}^2)")
    return mu, sd, w`;

/** The step of a commented block of the Python code ("# Step n: ..."): the same number as in the flowchart. */
export const stepOfLine = (line) => { const m = /^# Step ([1-7]):/.exec(line.trim()); return m ? Number(m[1]) : null; };

/** The code window's HTML: the signature with the live ℓ and noise, and a numbered badge on each block. */
export function codeHtml({ lengthscale, noiseSd }) {
  const lines = POSTERIOR_CODE.split('\n');
  lines[0] = `def posterior(u, y, x_star, l=${Number(lengthscale).toFixed(2)}, noise_sd=${Number(noiseSd).toFixed(1)}, verbose=True):`;
  return lines.map((line) => {
    const n = stepOfLine(line);
    const text = esc(line);
    if (!n) return `<span class="code-line">${text}</span>`;
    return `<span class="code-line code-comment" data-step="${n}">${text}<span class="code-badge" aria-label="flowchart step ${n}">${n}</span></span>`;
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

/** The flowchart's geometry (viewBox units; the column is 440 px wide, so one unit is one pixel there). */
export const FLOW = Object.freeze({ W: 440, X: 10, BOX_W: 356, BOX_H: 58, GAP: 26, RETURN_X: 422, MIN_GAP: 18 });

/** Box tops spread evenly (the default, and the fallback when the code blocks are too close to align with). */
export function evenLayout() {
  const ys = Array.from({ length: 7 }, (_, i) => 10 + i * (FLOW.BOX_H + FLOW.GAP));
  return { ys, height: ys[6] + FLOW.BOX_H + 12 };
}

/** A layout with each box level with the start of its code block, or the even one if the blocks are too close. */
export function alignedLayout(blockTops, height) {
  const ok = blockTops.length === 7 && blockTops.every((y, i) => y >= 4 && (i === 0 || y - blockTops[i - 1] >= FLOW.BOX_H + FLOW.MIN_GAP)) && blockTops[6] + FLOW.BOX_H + 8 <= height;
  return ok ? { ys: blockTops.map((y) => Math.round(y)), height: Math.round(height) } : evenLayout();
}

/**
 * The flowchart as one SVG: seven numbered boxes top to bottom with an arrow from each to the next, and a return arrow
 * from box 7 up the right side into box 2 ("add a test"), carrying the "A new test is added" pill.
 * layout: { ys, height } from alignedLayout or evenLayout.
 */
export function flowchartSvg({ newTest = null, xStar, mu = null, sd = null, layout = evenLayout() }) {
  const { W, X, BOX_W, BOX_H, RETURN_X } = FLOW;
  const { ys, height } = layout;
  const boxes = flowBoxes({ xStar, mu, sd });
  const cx = X + BOX_W / 2;
  const right = X + BOX_W;
  const pill = 'A new test is added: u and y each grow by one';
  let s = '<defs><marker id="flHead" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="fl-head" d="M0 0 L10 5 L0 10 Z"/></marker></defs>';
  boxes.forEach(([eq, cap, result], i) => {
    const y = ys[i];
    s += `<g class="fl-box${i === 6 ? ' fl-last' : ''}"><rect x="${X}" y="${y}" width="${BOX_W}" height="${BOX_H}" rx="6"/>` +
      `<circle class="fl-num" cx="${X + 24}" cy="${y + BOX_H / 2}" r="13"/><text class="fl-num-text" x="${X + 24}" y="${y + BOX_H / 2 + 5}" text-anchor="middle">${i + 1}</text>` +
      `<text class="fl-eq" x="${X + 48}" y="${y + 24}">${esc(eq)}</text><text class="fl-cap" x="${X + 48}" y="${y + 45}">${esc(cap)}</text>` +
      (result ? `<text class="fl-result" x="${right - 10}" y="${y + 45}" text-anchor="end">${esc(result)}</text>` : '') + '</g>';
  });
  // Six forward arrows, box i to box i + 1.
  for (let i = 0; i < 6; i++) s += `<line class="fl-arrow" x1="${cx}" y1="${ys[i] + BOX_H}" x2="${cx}" y2="${ys[i + 1] - 2}" marker-end="url(#flHead)"/>`;
  // The return arrow: out of box 7 to the right, up the side, into box 2.
  const y7 = ys[6] + BOX_H / 2;
  const y2 = ys[1] + BOX_H / 2;
  s += `<path class="fl-return" d="M${right} ${y7} H${RETURN_X} V${y2} H${right + 2}" marker-end="url(#flHead)"/>`;
  s += `<text class="fl-loop-label" x="${right + 4}" y="${y7 + 18}">add a test</text>`;
  const mid = (y2 + y7) / 2;
  s += `<g transform="rotate(-90 ${RETURN_X} ${mid})"><rect class="fl-pill" x="${RETURN_X - 140}" y="${mid - 11}" width="280" height="22" rx="11"/>` +
    `<text class="fl-pill-text" x="${RETURN_X}" y="${mid + 4}" text-anchor="middle">${esc(pill)}</text></g>`;
  const loop = 'Seven steps in order. After step 7, a new test sends you back to step 2.';
  const arrows = Array.from({ length: 6 }, (_, i) => `Step ${i + 1} leads to step ${i + 2}.`).join(' ');
  const last = newTest ? ` The last test added: ${n1(newTest.ml)} ml gives ΔE ${n2(newTest.y)}, so u and y each grow by one.` : '';
  const words = boxes.map(([eq, cap, result], i) => `${i + 1}: ${eq}, ${cap}${result ? `, ${result}` : ''}.`).join(' ');
  return `<svg class="flow-svg" viewBox="0 0 ${W} ${height}" role="img" aria-label="${esc(loop)}"><desc>${esc(`${loop} ${arrows}`)}</desc>${s}</svg>` +
    `<p class="visually-hidden">${esc(`${loop} ${arrows} ${words} The return arrow from step 7 to step 2 is labelled "add a test": ${pill}.${last}`)}</p>`;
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
