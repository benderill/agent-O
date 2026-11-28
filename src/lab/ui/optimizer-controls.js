// Optimizer controls: surrogate and acquisition selects from the registries, the acquisition's one parameter as a
// slider, Start run, Cancel run with an inline confirmation, and locking while a run is on. Generic.
import { SURROGATES, getSurrogate } from '../../surrogates/index.js';
import { ACQUISITIONS, getAcquisition } from '../../acquisition/index.js';

const ACTIVE = ['running', 'paused', 'waiting'];

/**
 * options.save(): optional; saves the finished run and returns { ok, run } or { ok: false, message }.
 * options.compareHref: where "Open Compare" goes.
 */
export function mountOptimizerControls(lab, runner, el, { save, compareHref } = {}) {
  const { surrogate, acquisition, acqField, paramField, param, paramLabel, paramVal, runLine, lockNote, optFields } = el;
  const budget = lab.config.budget;
  const nStart = lab.config.startPoints.length;
  let confirming = false;
  let error = '';
  let shown = ''; // the mode last drawn; within a mode only the test count changes, so focus is kept
  let saved = null; // the result of saving the finished run: { ok, run } or { ok: false, message }

  surrogate.innerHTML = SURROGATES.map((s) => `<option value="${s.id}">${s.label}</option>`).join('');
  acquisition.innerHTML = ACQUISITIONS.map((a) => `<option value="${a.id}">${a.label}</option>`).join('');

  const fmt = (p, v) => Number(v).toFixed(p.step < 0.1 ? 2 : 1);
  function syncFields() {
    const s = lab.settings;
    surrogate.value = s.surrogate;
    acquisition.value = s.acquisition;
    const random = getSurrogate(s.surrogate).random;
    acqField.hidden = random;
    const p = getAcquisition(s.acquisition).params[0];
    paramField.hidden = random || !p;
    if (p) {
      paramLabel.textContent = p.label;
      Object.assign(param, { min: p.min, max: p.max, step: p.step });
      param.value = s.params[p.id];
      paramVal.textContent = fmt(p, s.params[p.id]);
    }
  }

  const tests = () => (lab.optimizer ? lab.optimizer.history.length : 0);
  function render() {
    const st = lab.state;
    const locked = ACTIVE.includes(st);
    if (!locked) confirming = false;
    for (const c of [surrogate, acquisition, param]) c.disabled = locked;
    optFields.classList.toggle('locked', locked);
    lockNote.textContent = locked ? 'Locked during a run' : 'Settings for the next run';
    const n = tests();
    let html;
    if (locked) {
      html = `<span class="status">Run in progress. Budget ${budget} tests.</span>
        <button type="button" class="btn danger" data-act="cancel" ${confirming ? 'aria-expanded="true"' : 'aria-expanded="false"'} aria-controls="cancelConfirm">Cancel run</button>`;
      if (confirming) {
        html += `<div class="confirm" id="cancelConfirm" role="group" aria-label="Confirm cancel">Cancel this run? The <span data-n>${n} test${n === 1 ? '' : 's'}</span> so far will be cleared, and you will choose settings again.
          <div class="buttons"><button type="button" class="btn" data-act="keep">Keep running</button><button type="button" class="btn danger" data-act="yes">Yes, cancel run</button></div></div>`;
      }
    } else if (st === 'done') {
      const open = compareHref ? ` <a href="${compareHref}">Open Compare</a>.` : '';
      const saveBtn = save && !(saved && saved.ok) ? '<button type="button" class="btn primary" data-act="save">Save to Compare</button>' : '';
      html = `<span class="status">Run finished: ${n} of ${budget} tests.</span>${saveBtn}
        <button type="button" class="btn" data-act="new">Start a new run</button>`;
      if (saved) html += `<p class="${saved.ok ? 'saved' : 'banner'}" role="status">${saved.ok ? `Saved as Run ${saved.run.slot}.${open}` : `${saved.message}${open}`}</p>`;
    } else {
      html = `<button type="button" class="btn primary" data-act="start">Start run</button>
        <span class="status">Budget ${budget} tests. The first ${nStart} are the starting design, unless the run reuses earlier tests.</span>`;
    }
    if (error) html += `<p class="banner" role="alert">${error}</p>`;
    const mode = `${locked}|${st === 'done'}|${confirming}|${error}|${saved ? JSON.stringify(saved.ok ? saved.run.slot : saved.message) : ''}`;
    if (mode === shown) {
      const span = runLine.querySelector('[data-n]');
      if (span) span.textContent = `${n} test${n === 1 ? '' : 's'}`;
      return;
    }
    shown = mode;
    runLine.innerHTML = html;
  }

  runLine.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    error = '';
    if (act === 'start') {
      try {
        runner.start();
      } catch (err) {
        error = err.message;
      }
    } else if (act === 'cancel') confirming = true;
    else if (act === 'keep') confirming = false;
    else if (act === 'yes') {
      confirming = false;
      lab.cancel();
    } else if (act === 'save') saved = save();
    else if (act === 'new') lab.finish();
    render();
    const focus = { cancel: '[data-act="yes"]', keep: '[data-act="cancel"]', yes: '[data-act="start"]', new: '[data-act="start"]', start: '[data-act="cancel"]', save: '[role="status"] a, [data-act="new"]' }[act];
    if (focus) runLine.querySelector(focus)?.focus();
  });
  surrogate.addEventListener('change', () => {
    lab.setSettings({ surrogate: surrogate.value });
    syncFields();
  });
  acquisition.addEventListener('change', () => {
    lab.setSettings({ acquisition: acquisition.value });
    syncFields();
  });
  param.addEventListener('input', () => {
    const p = getAcquisition(lab.settings.acquisition).params[0];
    lab.setSettings({ params: { [p.id]: Number(param.value) } });
    paramVal.textContent = fmt(p, param.value);
  });
  lab.on('started', () => (saved = null));
  for (const ev of ['started', 'tell', 'cancelled', 'done', 'paused', 'resumed', 'short', 'emptied']) lab.on(ev, render);

  syncFields();
  render();
  return { render, syncFields };
}
