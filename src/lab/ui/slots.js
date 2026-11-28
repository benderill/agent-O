// The Compare tab's three slots. Each holds one saved run, filled by "Run now" (an instant headless run with the
// slot's settings) or by moving in a run saved from the lab. Generic: the page supplies the store, how to run
// settings, and how to describe a run. Settings controls follow the Run tab's rules (random search hides the
// acquisition controls).
import { SURROGATES, getSurrogate } from '../../surrogates/index.js';
import { ACQUISITIONS, getAcquisition, defaultParams } from '../../acquisition/index.js';
import { SLOTS } from '../runs.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fmtParam = (p, v) => Number(v).toFixed(p.step < 0.1 ? 2 : 1);

/** "Gaussian process (RBF) + Expected improvement (ξ = 0.01)", or "No model (random search)". */
export function describeSettings(s) {
  const sur = getSurrogate(s.surrogate);
  if (sur.random) return sur.label;
  const acq = getAcquisition(s.acquisition);
  const p = acq.params[0];
  const v = s.params && p ? s.params[p.id] ?? p.default : p && p.default;
  return `${sur.label} + ${acq.label}${p ? ` (${p.label.split(' ').pop()} = ${fmtParam(p, v)})` : ''}`;
}

const defaults = () => ({ surrogate: 'gp-rbf', acquisition: 'ei', params: defaultParams(getAcquisition('ei')) });

/**
 * root: the element that holds the slots. store: src/lab/runs.js store.
 * runNow(settings, slot) -> record; it may throw an Error whose message the slot shows. meta(run) -> one line about
 * the result. onChange() is called after any change.
 * extra: optional experiment-specific fields, { defaults(), fromRun(run), html(draft, id, { slot, runs }), read(draft, key, value) }.
 * Their inputs carry data-k="x-<key>"; read() stores the value in the draft.
 */
export function mountSlots(root, { store, runNow, meta, onChange = () => {}, extra = null }) {
  const drafts = {}; // the settings shown in each slot's controls
  const errors = {}; // a refused Run now, per slot

  function draftFor(slot, run) {
    if (!drafts[slot]) {
      drafts[slot] = run ? { surrogate: run.settings.surrogate, acquisition: run.settings.acquisition, params: { ...run.settings.params } } : defaults();
      if (extra) Object.assign(drafts[slot], run ? extra.fromRun(run) : extra.defaults());
    }
    return drafts[slot];
  }

  function slotHtml(slot, run, runs) {
    const d = draftFor(slot, run);
    const random = getSurrogate(d.surrogate).random;
    const acq = getAcquisition(d.acquisition);
    const p = acq.params[0];
    const labRuns = runs.filter((r) => r.source === 'lab' && r.slot !== slot);
    const id = (k) => `slot${slot}-${k}`;
    const head = run
      ? `<p class="src">${run.source === 'lab' ? 'Saved from the lab' : 'Run now'}</p><p class="set">${esc(describeSettings(run.settings))}</p><p class="meta">${esc(meta(run))}</p>`
      : '<p class="empty">Choose settings and press Run now, or use a run from the lab.</p>';
    return `<h3 id="${id('h')}">Run ${slot}</h3>${head}
      <div class="slot-fields">
        <div class="field"><label for="${id('sur')}">Surrogate model</label><select id="${id('sur')}" data-k="surrogate">${SURROGATES.map((s) => `<option value="${s.id}"${s.id === d.surrogate ? ' selected' : ''}>${esc(s.label)}</option>`).join('')}</select></div>
        <div class="field"${random ? ' hidden' : ''}><label for="${id('acq')}">Acquisition function</label><select id="${id('acq')}" data-k="acquisition">${ACQUISITIONS.map((a) => `<option value="${a.id}"${a.id === d.acquisition ? ' selected' : ''}>${esc(a.label)}</option>`).join('')}</select></div>
        ${p ? `<div class="field param"${random ? ' hidden' : ''}><label for="${id('p')}"><span>${esc(p.label)}</span><output for="${id('p')}">${fmtParam(p, d.params[p.id])}</output></label><input id="${id('p')}" type="range" data-k="param" min="${p.min}" max="${p.max}" step="${p.step}" value="${d.params[p.id]}"></div>` : ''}
      </div>
      ${extra ? `<div class="slot-fields slot-extra">${extra.html(d, id, { slot, runs })}</div>` : ''}
      <div class="slot-buttons">
        <button type="button" class="btn primary" data-act="run">Run now</button>
        ${run ? '<button type="button" class="btn" data-act="clear">Clear</button>' : ''}
      </div>
      ${errors[slot] ? `<p class="banner" role="alert">${esc(errors[slot])}</p>` : ''}
      <div class="field"><label for="${id('lab')}">Use a saved lab run</label><select id="${id('lab')}" data-k="lab"${labRuns.length ? '' : ' disabled'}>
        <option value="">${labRuns.length ? 'Choose a run saved from the lab' : 'No other runs saved from the lab'}</option>
        ${labRuns.map((r) => `<option value="${esc(r.id)}">Run ${r.slot}: ${esc(describeSettings(r.settings))}</option>`).join('')}
      </select></div>`;
  }

  function render(focus) {
    const runs = store.list();
    root.innerHTML = SLOTS.map((slot) => {
      const run = runs.find((r) => r.slot === slot);
      return `<section class="slot" data-slot="${slot}" data-filled="${run ? 'yes' : 'no'}" aria-labelledby="slot${slot}-h">${slotHtml(slot, run, runs)}</section>`;
    }).join('');
    if (focus) root.querySelector(focus)?.focus();
  }

  root.addEventListener('change', (e) => {
    const el = e.target;
    const slotEl = el.closest('[data-slot]');
    if (!slotEl) return;
    const slot = slotEl.dataset.slot;
    const d = drafts[slot];
    if (el.dataset.k === 'surrogate') d.surrogate = el.value;
    else if (el.dataset.k === 'acquisition') {
      d.acquisition = el.value;
      d.params = defaultParams(getAcquisition(el.value));
    } else if (extra && el.dataset.k && el.dataset.k.startsWith('x-')) {
      // No re-render: nothing else in the slot depends on these fields, and focus must move on normally (Tab).
      extra.read(d, el.dataset.k.slice(2), el.type === 'checkbox' ? el.checked : el.value);
      return;
    } else if (el.dataset.k === 'lab' && el.value) {
      store.move(el.value, slot);
      for (const s of SLOTS) delete drafts[s];
      render(`#slot${slot}-lab`);
      onChange();
      return;
    } else return;
    render(`#${el.id}`);
  });
  root.addEventListener('input', (e) => {
    const el = e.target;
    if (el.dataset.k !== 'param') return;
    const d = drafts[el.closest('[data-slot]').dataset.slot];
    const p = getAcquisition(d.acquisition).params[0];
    d.params = { ...d.params, [p.id]: Number(el.value) };
    el.previousElementSibling.querySelector('output').textContent = fmtParam(p, el.value);
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const slot = b.closest('[data-slot]').dataset.slot;
    if (b.dataset.act === 'run') {
      const d = drafts[slot];
      try {
        store.put(runNow({ ...d, params: { ...d.params } }, slot), slot);
        delete errors[slot];
      } catch (err) {
        errors[slot] = err.message;
      }
      render(`[data-slot="${slot}"] [data-act="run"]`);
    } else if (b.dataset.act === 'clear') {
      const run = store.get(slot);
      if (run) store.remove(run.id);
      delete drafts[slot];
      delete errors[slot];
      render(`[data-slot="${slot}"] [data-act="run"]`);
    }
    onChange();
  });

  render();
  return {
    render,
    /** Fills a slot with a finished record (for presets) and resets its controls to the record's settings. */
    fill(slot, record) {
      store.put(record, slot);
      delete drafts[slot];
    },
  };
}
