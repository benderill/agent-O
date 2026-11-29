// model.html (step 3): the sandbox ("More tests, less uncertainty"). Later sections subscribe with onChange.
// Nothing here touches the lab: the tests are free and are not stored.
import { sandboxSvg, sandboxGeom } from './model-figure.js';
import { posteriorGrid, posteriorSteps, uncertaintyMinimization } from './posterior-steps.js';
import { add, move, remove, replaceWith, clear, undo, measured, uncertaintyState, clampXStar, MAX_TESTS } from './model-state.js';
import { sobolTests, lhsTests, randomTests, firstSeed } from './init-designs.js';
import { LOG_AXIS_NOTE, uToWater } from './water-axis.js';

const $ = (id) => document.getElementById(id);
const ONE_TEST_HINT = 'One test cannot show how much the values vary. Place one more.';
// From 601 px the sandbox is drawn 900 units wide across the content width; under, the shared 520-unit plot.
const WIDE = matchMedia('(min-width: 601px)');
const wide = () => WIDE.matches;
WIDE.addEventListener('change', () => render());

export const state = { tests: [], prev: null, lengthscale: 0.25, noiseSd: 0, kernel: 'matern52', xStar: 9, showTruth: false, reached: false, lastAdded: null };
const listeners = [];
export const onChange = (cb) => listeners.push(cb);

$('axisNote').textContent = LOG_AXIS_NOTE;
const announce = (m) => m && ($('modelStatus').textContent = m);

/** The model of the current tests (null below two), the stats at x*, the uncertainty minimization. */
export function current() {
  const tests = measured(state.tests, state.noiseSd);
  const opts = { ml: tests.map((t) => t.ml), y: tests.map((t) => t.y), lengthscale: state.lengthscale, noiseSd: state.noiseSd, kernel: state.kernel };
  if (tests.length < 2) return { tests, opts, model: null, stats: null, um: 0 };
  const g = posteriorGrid(opts);
  const stats = posteriorSteps({ ...opts, xStarMl: state.xStar });
  return { tests, opts, model: { mean: g.mean, sd: g.sd }, stats, um: uncertaintyMinimization(opts) };
}

let focusAfter = null; // { kind: 'test', i } or { kind: 'xstar' }, restored after a redraw

export function render() {
  const c = current();
  $('sandboxFig').innerHTML = sandboxSvg({ tests: c.tests, model: c.model, xStar: state.xStar, stats: c.stats, showTruth: state.showTruth, hint: c.tests.length === 1 ? ONE_TEST_HINT : '', wide: wide() });
  const d = uncertaintyState(c.um, c.tests.length);
  $('umPct').textContent = `${d.percent}%`;
  $('umFill').style.width = `${Math.min(100, Math.max(0, c.um * 100))}%`;
  $('umBar').setAttribute('aria-valuenow', String(d.percent));
  $('umBar').setAttribute('aria-valuetext', `${d.percent}%, goal 90%`);
  $('testsUsed').textContent = d.line;
  $('xStarIn').value = String(state.xStar);
  $('lookLine').hidden = !c.model; // shown once there is a model (two tests or more)
  if (focusAfter) {
    const el = focusAfter.kind === 'xstar' ? $('sandboxFig').querySelector('.mm-xstar') : $('sandboxFig').querySelector(`.mm-test[data-i="${focusAfter.i}"]`);
    (el || $('addMl')).focus();
    focusAfter = null;
  }
  listeners.forEach((cb) => cb(state, c));
  return { c, d };
}

/** Applies a change from model-state.js, redraws, and announces it (with the uncertainty minimization after an added test). */
export function apply(r, { added = false } = {}) {
  if (!r) return;
  const changed = r.tests !== state.tests;
  state.tests = r.tests;
  if (r.prev) state.prev = r.prev;
  else if (changed && !added) state.prev = null;
  if (added && changed) state.lastAdded = { ml: r.tests.at(-1).ml, n: r.tests.length };
  if (!changed) return announce(r.message);
  const { d } = render();
  let msg = r.message;
  if (added) msg += `, uncertainty minimization ${d.percent}%`;
  if (d.reached && !state.reached) msg += `. You reached 90% with ${state.tests.length} tests.`;
  state.reached = d.reached;
  announce(msg);
}

export function setXStar(ml, say = true) {
  const v = clampXStar(ml);
  if (v === state.xStar) return;
  state.xStar = v;
  render();
  if (say) announce(`x* moved to ${v.toFixed(1)} ml`);
}

// ---- The plot: click to add, markers, x* ----
const uFromClient = (svg, clientX) => {
  const box = svg.getBoundingClientRect();
  const g = sandboxGeom(wide());
  const x = ((clientX - box.left) / box.width) * g.W;
  const u = (x - g.L) / (g.R - g.L);
  return u >= 0 && u <= 1 ? u : null;
};

let dragging = false;
$('sandboxFig').addEventListener('click', (e) => {
  if (dragging) return;
  const mark = e.target.closest('.mm-test');
  if (mark) return apply(remove(state.tests, Number(mark.dataset.i)));
  if (e.target.closest('.mm-xstar')) return;
  const svg = e.target.closest('svg');
  const u = svg && uFromClient(svg, e.clientX);
  if (u != null) apply(add(state.tests, uToWater(u)), { added: true });
});
$('sandboxFig').addEventListener('keydown', (e) => {
  const mark = e.target.closest('.mm-test');
  if (mark) {
    const i = Number(mark.dataset.i);
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      focusAfter = state.tests.length > 1 ? { kind: 'test', i: Math.min(i, state.tests.length - 2) } : null;
      apply(remove(state.tests, i));
      if (!state.tests.length) $('addMl').focus();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      focusAfter = { kind: 'test', i };
      apply(move(state.tests, i, state.tests[i].ml + (e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 0.1 : -0.1)));
    }
    return;
  }
  if (e.target.closest('.mm-xstar')) {
    const step = { ArrowLeft: -0.5, ArrowDown: -0.5, ArrowRight: 0.5, ArrowUp: 0.5 }[e.key];
    let to = null;
    if (step) to = state.xStar + step;
    else if (e.key === 'Home') to = 0.1;
    else if (e.key === 'End') to = 29;
    if (to == null) return;
    e.preventDefault();
    focusAfter = { kind: 'xstar' };
    setXStar(to);
  }
});
// Dragging x*: pointer down on its line or handle, move, up.
$('sandboxFig').addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.mm-xstar')) return;
  dragging = true;
  const svg = e.target.closest('svg');
  const moveTo = (ev) => { const u = uFromClient($('sandboxFig').querySelector('svg') || svg, ev.clientX); if (u != null) setXStar(uToWater(u), false); };
  const up = () => {
    window.removeEventListener('pointermove', moveTo);
    window.removeEventListener('pointerup', up);
    announce(`x* moved to ${state.xStar.toFixed(1)} ml`);
    setTimeout(() => (dragging = false), 0);
  };
  window.addEventListener('pointermove', moveTo);
  window.addEventListener('pointerup', up);
});

// ---- The controls card ----
const seed = firstSeed(4);
const DESIGNS = { sobol: [() => sobolTests(4), 'Sobol'], lhs: [() => lhsTests(4, seed), 'Latin hypercube'], random: [() => randomTests(4, seed), 'random'] };
for (const b of document.querySelectorAll('[data-design]')) {
  b.addEventListener('click', () => {
    const [make, name] = DESIGNS[b.dataset.design];
    state.reached = false;
    apply(replaceWith(make(), name));
  });
}
$('clearTests').addEventListener('click', () => { state.reached = false; apply(clear()); });
$('addForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('addMl').value;
  if (v === '') return announce('Type a water amount from 0.1 to 29 ml first.');
  apply(add(state.tests, v), { added: true });
  $('addMl').value = '';
});
$('lengthscale').addEventListener('input', (e) => {
  state.lengthscale = Number(e.target.value);
  $('lengthscaleVal').textContent = state.lengthscale.toFixed(2);
  render();
});
for (const r of document.querySelectorAll('input[name="kernel"]')) r.addEventListener('change', () => { state.kernel = r.value; render(); announce(`Kernel: ${r.value === 'rbf' ? 'Gaussian' : 'Matérn 5/2'}`); });
$('noiseSd').addEventListener('input', (e) => {
  state.noiseSd = Number(e.target.value);
  $('noiseSdVal').textContent = String(state.noiseSd);
  render();
});
$('showTruth').addEventListener('change', (e) => { state.showTruth = e.target.checked; render(); });
$('xStarIn').addEventListener('change', (e) => { if (e.target.value !== '') setXStar(Number(e.target.value)); });

/** Set the sandbox's ℓ from elsewhere on the page (section 3), keeping the slider in step. */
export function setLengthscale(l, message) {
  state.lengthscale = l;
  $('lengthscale').value = String(l);
  $('lengthscaleVal').textContent = Number(l).toFixed(2);
  render();
  announce(message);
}
export const undoLast = () => apply(undo(state.prev));
export { MAX_TESTS };

render();
window.__model = { state, apply, render, current, setXStar };
