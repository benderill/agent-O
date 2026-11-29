// initialize.html (step 2): the tiles, "Your turn" (live picks and models), the four strategies and best practice.
// Nothing here touches the lab: the picks cost nothing and are not stored.
import { initTiles, tilesHtml } from './problem-tiles.js';
import { modelPanelSvg } from './init-figure.js';
import { place, move, remove, limit, reset } from './init-state.js';
import { BOUNDS } from './init-designs.js';
import { LOG_AXIS_NOTE } from './water-axis.js';
import { DILUTION_LAB } from '../lab/dilution/config.js';
import { firstSeed } from './init-designs.js';
import { cardsHtml } from './init-strategies.js';

const $ = (id) => document.getElementById(id);
const WORDS = { 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six' };
const FIG = { w: 520, l: 62, r: 506 }; // the plot's x range in viewBox units (src/site/init-figure.js)

export const state = { picks: [], n: DILUTION_LAB.startPoints.length };
const listeners = [];
export const onChange = (cb) => listeners.push(cb);

$('choiceTiles').innerHTML = tilesHtml(initTiles(), 'Your choices');
$('axisNote').textContent = LOG_AXIS_NOTE;

function announce(message) {
  if (message) $('pickStatus').textContent = message;
}

/** Applies a state change from init-state.js and redraws everything. */
export function apply({ picks, message }) {
  const changed = picks !== state.picks;
  state.picks = picks;
  announce(message);
  if (changed) render();
}

function inputsHtml() {
  return Array.from({ length: state.n }, (_, i) => `<label class="pick-input"><span>Test ${i + 1} water (ml)</span>` +
    `<input type="number" id="pickIn${i}" data-i="${i}" min="${BOUNDS[0]}" max="${BOUNDS[1]}" step="0.1" inputmode="decimal"></label>`).join('');
}

function syncInputs() {
  if ($('pickInputs').children.length !== state.n) $('pickInputs').innerHTML = inputsHtml();
  for (let i = 0; i < state.n; i++) {
    const el = $(`pickIn${i}`);
    const v = i < state.picks.length ? String(state.picks[i]) : '';
    if (document.activeElement !== el && el.value !== v) el.value = v;
  }
}

export function render() {
  for (const el of document.querySelectorAll('.n-word')) el.textContent = WORDS[state.n] || String(state.n);
  $('pickFig').innerHTML = modelPanelSvg({ picks: state.picks, strip: 'click' });
  $('seeFig').innerHTML = modelPanelSvg({ picks: state.picks, fitted: true, strip: 'picks' });
  $('pickedChip').textContent = `Picked ${state.picks.length} of ${state.n}`;
  syncInputs();
  listeners.forEach((cb) => cb(state));
}

/** u (0 to 1) of a click on the figure, or null outside the plot's x range. */
function clickU(svg, clientX) {
  const box = svg.getBoundingClientRect();
  const x = ((clientX - box.left) / box.width) * FIG.w;
  const u = (x - FIG.l) / (FIG.r - FIG.l);
  return u >= 0 && u <= 1 ? u : null;
}

$('pickFig').addEventListener('click', (e) => {
  const mark = e.target.closest('.if-pick');
  if (mark) return apply(remove(state.picks, Number(mark.dataset.i)));
  const svg = e.target.closest('svg');
  const u = svg && clickU(svg, e.clientX);
  if (u !== null && u !== undefined) apply(place(state.picks, u, state.n));
});
$('pickFig').addEventListener('keydown', (e) => {
  const mark = e.target.closest('.if-pick');
  if (!mark || !['Delete', 'Backspace', 'Enter', ' '].includes(e.key)) return;
  e.preventDefault();
  const i = Number(mark.dataset.i);
  apply(remove(state.picks, i));
  const next = $('pickFig').querySelector(`.if-pick[data-i="${Math.min(i, state.picks.length - 1)}"]`);
  (next || $(`pickIn${Math.min(i, state.n - 1)}`)).focus();
});
$('pickInputs').addEventListener('change', (e) => {
  const el = e.target.closest('input');
  if (!el) return;
  const i = Number(el.dataset.i);
  if (el.value === '' && i < state.picks.length) return apply(remove(state.picks, i));
  apply(move(state.picks, i, el.value, state.n));
  el.value = i < state.picks.length ? String(state.picks[i]) : '';
});
$('resetPicks').addEventListener('click', () => apply(reset()));

/** The First tests slider (B5) calls this. */
export function setN(n) {
  state.n = n;
  const r = limit(state.picks, n);
  state.picks = r.picks;
  announce(r.message);
  $('pickInputs').innerHTML = inputsHtml();
  render();
}

// The four strategies: their own tests (Random and Latin hypercube from a seed), with the student's model on top.
let seed = firstSeed(state.n);
const drawStrategies = () => ($('strategyGrid').innerHTML = cardsHtml(state.n, seed, state.picks));
onChange(drawStrategies);
// Best practice, "How many?": from the lab's budget and the current N.
export const howManyText = (n, budget = DILUTION_LAB.budget) => `Keep the first tests a minority of the budget. Here: ${n} of ${budget}, which leaves ${budget - n} for the model.`;
onChange(() => ($('howMany').textContent = howManyText(state.n)));
$('newDraw').addEventListener('click', () => {
  seed += 1;
  drawStrategies();
  announce('New first tests drawn for Random and Latin hypercube. Fixed and Sobol follow fixed patterns, so they stay the same.');
});
$('nSlider').addEventListener('input', (e) => {
  const n = Number(e.target.value);
  $('nVal').textContent = String(n);
  setN(n);
});

render();
window.__init = { state, apply, setN, get seed() { return seed; } };
