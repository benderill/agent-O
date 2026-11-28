// Entry point of lab/dilution-compare.html: up to three runs side by side.
import { createRunStore } from '../runs.js';
import { mountSlots } from '../ui/slots.js';
import { runCampaign } from './campaign.js';
import { DILUTION_LAB } from './config.js';
import { bestSoFar, firstBelow, sharedStart, medianCurve, takeaway, summaryRows, reusedCount } from '../compare.js';
import { getSurrogate } from '../../surrogates/index.js';
import { describeSettings } from '../ui/slots.js';
import { progressSvg, HEIGHT } from '../compare-chart.js';
import { stripSvg, surrogateSvg, waterToU } from './plots.js';
import { refitRun, runInput } from './refit.js';
import { PRESETS } from './presets.js';
import { slotExtra, campaignSettings } from './slot-extra.js';
import { makeDilutionProblem } from './lab.js';
import { SLOTS } from '../runs.js';

const $ = (id) => document.getElementById(id);
const store = createRunStore(window.localStorage, DILUTION_LAB.storageKey);
const N = DILUTION_LAB.budget;
const N_START = DILUTION_LAB.startPoints.length;

const fmt = (v) => String(Number(v.toFixed(2)));
// The true (noise-free) color distance at a water volume, to score answers fairly under noise.
const truth = makeDilutionProblem({ bounds: [[0, 30]] });
const trueDistance = (w) => truth.evaluate([w]);
/** A run's answer: the model's pick under noise, else the water of its lowest reading; with its true distance. */
function answerOf(run) {
  const water = run.modelPick ? run.modelPick.water : run.waters[run.ys.indexOf(Math.min(...run.ys))];
  const value = trueDistance(water);
  return { water, value, text: `${water.toFixed(1)} ml (true distance ${value.toFixed(2)})` };
}
const noiseText = (r) => (r.settings.noise > 0 ? `sd ${fmt(r.settings.noise)}, model ${r.settings.noiseTold === false ? 'not told' : 'told'}, seed ${r.settings.seed}` : 'none');
/** Runs share the starting design only when all used the fixed start on the same range and none reused tests. */
const shareStart = (runs) => sharedStart(runs, N_START) && runs.every((r) => r.settings.design === 'fixed' && !reusedCount(r));
const meta = (run) => {
  const best = Math.min(...run.ys);
  const f = firstBelow(run.ys);
  const r = reusedCount(run);
  const range = run.settings.range ? ` Range ${fmt(run.settings.range[0])} to ${fmt(run.settings.range[1])} ml.` : '';
  const noise = run.settings.noise > 0 ? ` Noise ${noiseText(run)}; model's pick ${answerOf(run).text}.` : '';
  return `${run.ys.length} of ${N} tests${r ? `, plus ${r} reused` : ''}.${range}${noise} Best color distance ${best.toFixed(2)}${f ? `, below 2 from test ${f}` : ', never below 2'}.`;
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
  const shared = shareStart(runs) ? N_START : 0;
  svg.setAttribute('viewBox', `0 0 ${width} ${HEIGHT}`);
  svg.setAttribute('width', width);
  svg.setAttribute('height', HEIGHT);
  svg.innerHTML = progressSvg({ runs, n: N, shared, reference: randomReference(), width });
  const parts = runs.map((r) => {
    const f = firstBelow(r.ys);
    return `Run ${r.slot} ${f ? `got below 2 at test ${f}` : 'never got below 2'}, best ${Math.min(...r.ys).toFixed(2)}`;
  });
  const reusing = runs.filter((r) => reusedCount(r)).map((r) => ` Run ${r.slot} also reused ${reusedCount(r)} earlier tests (best ${Math.min(...r.reused.ys).toFixed(2)}), shown in column R.`).join('');
  svg.setAttribute('aria-label', `Best color distance so far over ${N} tests. ${parts.join('. ')}.${shared ? ` The first ${N_START} tests are shared.` : ''}${reusing}`);
}

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

function drawSummary(runs, shared) {
  const text = takeaway(runs, { shared, nStart: N_START, answer: answerOf });
  $('takeaway').textContent = text;
  $('takeaway').hidden = !text;
  $('summaryAside').textContent = runs.map((r) => `Run ${r.slot}`).join(', ').replace(/, ([^,]*)$/, ' and $1');
  const rows = summaryRows(runs, {
    surrogate: (r) => getSurrogate(r.settings.surrogate).label,
    acquisition: (r) => (getSurrogate(r.settings.surrogate).random ? 'None (random search)' : describeSettings(r.settings).split(' + ')[1]),
    water: (r) => `${r.waterUsed.toFixed(1)} ml`,
    dye: (r) => `${r.dyeUsed.toFixed(1)} ml`,
    refills: (r) => Object.entries(r.refills).filter(([, v]) => v > 0).map(([k, v]) => `${v} ${k}`).join(', ') || 'none',
    range: (r) => { const i = runInput(r); return `${fmt(i.min)} to ${fmt(i.max)} ml`; },
    noise: noiseText,
    answer: (r) => answerOf(r).text,
  });
  $('summary').innerHTML = `<thead><tr><th scope="col"><span class="visually-hidden">Measure</span></th>${runs.map((r) => `<th scope="col" class="run-${r.slot}">Run ${r.slot}</th>`).join('')}</tr></thead><tbody>${rows
    .map((row) => `<tr${row.lead ? ' class="lead"' : ''}><th scope="row">${esc(row.label)}</th>${row.cells.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`)
    .join('')}</tbody>`;
}

const TARGET = DILUTION_LAB.targetVial.water;

function drawStrips(runs) {
  $('strips').innerHTML = runs.map((r) => {
    const reused = r.reused ? r.reused.waters : [];
    const { svg, height } = stripSvg({ waters: [...reused, ...r.waters], targetWater: TARGET, input: runInput(r), reused: reused.length });
    const order = (reused.length ? `reused ${reused.map((w) => `${w.toFixed(1)} ml`).join(', ')}; then ` : '') + r.waters.map((w, i) => `${i + 1}: ${w.toFixed(1)} ml`).join(', ');
    return `<div class="strip strip-${r.slot}"><h3>Run ${r.slot}</h3><svg viewBox="0 0 320 ${height}" role="img" aria-label="Run ${r.slot} tested, in order: ${order}. The target is ${TARGET} ml.">${svg}</svg></div>`;
  }).join('') + `<p class="note">The dotted line is the target, ${TARGET} ml of water.${runs.some((r) => reusedCount(r)) ? ' Hollow dots marked R are reused tests.' : ''}</p>`;
}

function drawFinals(runs) {
  $('finals').innerHTML = runs.map((r) => {
    const fit = refitRun(r);
    const inRange = TARGET >= fit.input.min && TARGET <= fit.input.max;
    const pick = r.modelPick ? { u: waterToU(r.modelPick.water, fit.input), mean: r.modelPick.mean, sd: r.modelPick.sd, truth: trueDistance(r.modelPick.water) } : null;
    const svg = surrogateSvg({ ...fit, pick, targetU: inRange ? waterToU(TARGET, fit.input) : null, objective: 'Color distance', clipId: `clip${r.slot}` });
    const what = fit.random ? 'only its tests (random search has no model)' : 'the model mean and a band of two standard deviations';
    return `<figure class="final"><figcaption><h3>Run ${r.slot}</h3><p class="note">${esc(describeSettings(r.settings))}</p></figcaption><svg viewBox="0 0 320 172" role="img" aria-label="Final surrogate of Run ${r.slot}: ${what}, refit from its ${r.ys.length} tests${reusedCount(r) ? ` and ${reusedCount(r)} reused tests` : ''}, with the target at ${TARGET} ml.">${svg}</svg></figure>`;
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
    drawSummary(runs, shareStart(runs));
    drawStrips(runs);
    drawFinals(runs);
  }
}

// Run now: the slot's settings, its search range, and optionally the tests of another slot's run.
const runNow = (settings) => runCampaign(campaignSettings(settings, (slot) => store.get(slot)));
const slots = mountSlots($('slots'), { store, runNow, meta, onChange: refresh, extra: slotExtra });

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
