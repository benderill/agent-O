// Entry point of lab/dilution-compare.html: up to three runs side by side.
import { createRunStore } from '../runs.js';
import { mountSlots } from '../ui/slots.js';
import { runCampaign } from './campaign.js';
import { DILUTION_LAB } from './config.js';
import { bestSoFar, firstBelow, sharedStart, medianCurve, takeaway, summaryRows } from '../compare.js';
import { getSurrogate } from '../../surrogates/index.js';
import { describeSettings } from '../ui/slots.js';
import { progressSvg, HEIGHT } from '../compare-chart.js';
import { stripSvg, surrogateSvg, waterToU } from './plots.js';
import { refitRun, runInput } from './refit.js';
import { PRESETS } from './presets.js';
import { SLOTS } from '../runs.js';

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

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

function drawSummary(runs, shared) {
  const text = takeaway(runs, { shared, nStart: N_START });
  $('takeaway').textContent = text;
  $('takeaway').hidden = !text;
  $('summaryAside').textContent = runs.map((r) => `Run ${r.slot}`).join(', ').replace(/, ([^,]*)$/, ' and $1');
  const rows = summaryRows(runs, {
    surrogate: (r) => getSurrogate(r.settings.surrogate).label,
    acquisition: (r) => (getSurrogate(r.settings.surrogate).random ? 'None (random search)' : describeSettings(r.settings).split(' + ')[1]),
    water: (r) => `${r.waterUsed.toFixed(1)} ml`,
    dye: (r) => `${r.dyeUsed.toFixed(1)} ml`,
    refills: (r) => Object.entries(r.refills).filter(([, v]) => v > 0).map(([k, v]) => `${v} ${k}`).join(', ') || 'none',
  });
  $('summary').innerHTML = `<thead><tr><th scope="col"><span class="visually-hidden">Measure</span></th>${runs.map((r) => `<th scope="col" class="run-${r.slot}">Run ${r.slot}</th>`).join('')}</tr></thead><tbody>${rows
    .map((row) => `<tr${row.lead ? ' class="lead"' : ''}><th scope="row">${esc(row.label)}</th>${row.cells.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`)
    .join('')}</tbody>`;
}

const TARGET = DILUTION_LAB.targetVial.water;

function drawStrips(runs) {
  $('strips').innerHTML = runs.map((r) => {
    const { svg, height } = stripSvg({ waters: r.waters, targetWater: TARGET, input: runInput(r) });
    const order = r.waters.map((w, i) => `${i + 1}: ${w.toFixed(1)} ml`).join(', ');
    return `<div class="strip strip-${r.slot}"><h3>Run ${r.slot}</h3><svg viewBox="0 0 320 ${height}" role="img" aria-label="Run ${r.slot} tested, in order: ${order}. The target is ${TARGET} ml.">${svg}</svg></div>`;
  }).join('') + `<p class="note">The dotted line is the target, ${TARGET} ml of water.</p>`;
}

function drawFinals(runs) {
  $('finals').innerHTML = runs.map((r) => {
    const fit = refitRun(r);
    const svg = surrogateSvg({ ...fit, targetU: waterToU(TARGET, fit.input), objective: 'Color distance', clipId: `clip${r.slot}` });
    const what = fit.random ? 'only its tests (random search has no model)' : 'the model mean and a band of two standard deviations';
    return `<figure class="final"><figcaption><h3>Run ${r.slot}</h3><p class="note">${esc(describeSettings(r.settings))}</p></figcaption><svg viewBox="0 0 320 172" role="img" aria-label="Final surrogate of Run ${r.slot}: ${what}, refit from its ${r.ys.length} tests, with the target at ${TARGET} ml.">${svg}</svg></figure>`;
  }).join('');
}

function refresh() {
  const runs = store.list();
  const n = runs.length;
  $('compareTab').textContent = n ? `Compare (${n} saved run${n === 1 ? '' : 's'})` : 'Compare';
  $('storeProblem').hidden = !store.problem;
  $('storeProblem').textContent = store.problem || '';
  $('results').hidden = !n;
  $('noResults').hidden = !!n;
  if (n) {
    drawProgress(runs);
    drawSummary(runs, sharedStart(runs, N_START) && runs.every((r) => r.settings.design === 'fixed'));
    drawStrips(runs);
    drawFinals(runs);
  }
}

const runNow = (settings) => runCampaign({ ...settings, design: 'fixed' });
const slots = mountSlots($('slots'), { store, runNow, meta, onChange: refresh });

// Presets: three settings run into slots A, B and C, after an inline confirmation if a slot holds a run.
$('presets').innerHTML = '<span class="k">Quick comparisons:</span>' + PRESETS.map((p) => `<button type="button" class="linklike" data-preset="${p.id}">${p.label}</button>`).join('');
function runPreset(p) {
  p.runs.forEach((settings, i) => slots.fill(SLOTS[i], runNow(settings)));
  $('presetConfirm').innerHTML = '';
  slots.render();
  refresh();
  $('takeaway').focus();
}
$('presets').addEventListener('click', (e) => {
  const b = e.target.closest('[data-preset]');
  if (!b) return;
  const p = PRESETS.find((x) => x.id === b.dataset.preset);
  const held = store.list().length;
  if (!held) return runPreset(p);
  $('presetConfirm').innerHTML = `<div class="confirm" role="group" aria-label="Confirm preset">${p.label} replaces the ${held === 1 ? 'run' : `${held} runs`} in the slots.
    <div class="buttons"><button type="button" class="btn danger" data-yes="${p.id}">Replace with the preset</button><button type="button" class="btn" data-no>Keep my runs</button></div></div>`;
  $('presetConfirm').querySelector('[data-yes]').focus();
});
$('presetConfirm').addEventListener('click', (e) => {
  if (e.target.closest('[data-yes]')) runPreset(PRESETS.find((x) => x.id === e.target.closest('[data-yes]').dataset.yes));
  else if (e.target.closest('[data-no]')) {
    $('presetConfirm').innerHTML = '';
    $('presets').querySelector('button').focus();
  }
});
refresh();
let resizeFrame = 0;
window.addEventListener('resize', () => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(refresh);
});

// For the browser checks.
window.__store = store;
window.__presets = PRESETS;
