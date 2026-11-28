// Entry point of lab/dilution-compare.html: up to three runs side by side.
import { createRunStore } from '../runs.js';
import { mountSlots } from '../ui/slots.js';
import { runCampaign } from './campaign.js';
import { DILUTION_LAB } from './config.js';
import { bestSoFar, firstBelow, sharedStart, medianCurve } from '../compare.js';
import { progressSvg, HEIGHT } from '../compare-chart.js';

const $ = (id) => document.getElementById(id);
const store = createRunStore(window.localStorage, DILUTION_LAB.storageKey);
const N = DILUTION_LAB.budget;
const N_START = DILUTION_LAB.startPoints.length;

const meta = (run) => {
  const best = Math.min(...run.ys);
  const f = firstBelow(run.ys);
  return `${run.ys.length} of ${N} tests. Best color distance ${best.toFixed(2)}${f ? `, below 2 from test ${f}` : ', never below 2'}.`;
};

/** The median best-so-far of 20 seeded random-search runs from the same fixed start. Computed once. */
let reference = null;
function randomReference() {
  if (!reference) {
    const curves = Array.from({ length: 20 }, (_, i) => bestSoFar(runCampaign({ surrogate: 'random', acquisition: 'ei' }, { seed: i + 1 }).ys));
    reference = medianCurve(curves);
  }
  return reference;
}

function drawProgress(runs) {
  const svg = $('progress');
  const width = Math.max(300, Math.round(svg.parentElement.clientWidth));
  const shared = sharedStart(runs, N_START) && runs.every((r) => r.settings.design === 'fixed') ? N_START : 0;
  svg.setAttribute('viewBox', `0 0 ${width} ${HEIGHT}`);
  svg.setAttribute('width', width);
  svg.setAttribute('height', HEIGHT);
  svg.innerHTML = progressSvg({ runs, n: N, shared, reference: randomReference(), width });
  const parts = runs.map((r) => {
    const f = firstBelow(r.ys);
    return `Run ${r.slot} ${f ? `got below 2 at test ${f}` : 'never got below 2'}, best ${Math.min(...r.ys).toFixed(2)}`;
  });
  svg.setAttribute('aria-label', `Best color distance so far over ${N} tests. ${parts.join('. ')}.${shared ? ` The first ${N_START} tests are shared.` : ''}`);
}

function refresh() {
  const runs = store.list();
  const n = runs.length;
  $('compareTab').textContent = n ? `Compare (${n} saved run${n === 1 ? '' : 's'})` : 'Compare';
  $('storeProblem').hidden = !store.problem;
  $('storeProblem').textContent = store.problem || '';
  $('results').hidden = !n;
  $('noResults').hidden = !!n;
  if (n) drawProgress(runs);
}

mountSlots($('slots'), { store, runNow: (settings) => runCampaign({ ...settings, design: 'fixed' }), meta, onChange: refresh });
refresh();
let resizeFrame = 0;
window.addEventListener('resize', () => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(refresh);
});

// For the browser checks.
window.__store = store;
