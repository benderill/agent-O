// The run line under the bench row: the budget line, "Run in progress", Cancel run's inline confirmation, "Run
// finished" with Save to Compare and Start a new run, and start errors. Start run, Pause and Cancel run themselves are
// buttons in the bench row (bench-controls.js), which call start() and askCancel() here. Generic.
const ACTIVE = ['running', 'paused', 'waiting'];

/**
 * options.save(): optional; saves the finished run and returns { ok, run } or { ok: false, message }.
 * options.compareHref: where "Open Compare" goes.
 * Returns { render, start, askCancel }.
 */
export function mountOptimizerControls(lab, runner, el, { save, compareHref } = {}) {
  const { runLine, optFields } = el;
  const budget = lab.config.budget;
  const nStart = lab.config.startPoints.length;
  let confirming = false;
  let error = '';
  let shown = ''; // the mode last drawn; within a mode only the test count changes, so focus is kept
  let saved = null; // the result of saving the finished run: { ok, run } or { ok: false, message }

  const tests = () => (lab.optimizer ? lab.optimizer.history.length : 0);
  function render() {
    const st = lab.state;
    const locked = ACTIVE.includes(st);
    if (!locked) confirming = false;
    if (optFields) optFields.classList.toggle('locked', locked);
    const n = tests();
    let html;
    if (locked) {
      html = `<span class="status">Run in progress. Budget ${budget} tests.</span>`;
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
      html = `<span class="status">Budget ${budget} tests. The first ${nStart} are the starting design.</span>`;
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

  /** Start run (from the bench row): after a finished run this first clears it, as Start a new run does. */
  function start() {
    error = '';
    try {
      if (lab.state === 'done') lab.finish();
      runner.start();
    } catch (err) {
      error = err.message;
    }
    render();
  }
  /** Cancel run (from the bench row): asks first, inline. */
  function askCancel() {
    if (!ACTIVE.includes(lab.state)) return;
    confirming = true;
    render();
    runLine.querySelector('[data-act="yes"]')?.focus();
  }

  runLine.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    error = '';
    if (act === 'keep') confirming = false;
    else if (act === 'yes') {
      confirming = false;
      lab.cancel();
    } else if (act === 'save') saved = save();
    else if (act === 'new') lab.finish();
    render();
    const focus = { keep: () => document.querySelector('[data-act="cancel"]'), yes: () => document.querySelector('[data-act="start"]'), new: () => document.querySelector('[data-act="start"]'), save: () => runLine.querySelector('[role="status"] a, [data-act="new"]') }[act];
    if (focus) focus()?.focus();
  });
  lab.on('started', () => (saved = null));
  for (const ev of ['started', 'tell', 'cancelled', 'done', 'paused', 'resumed', 'short', 'emptied']) lab.on(ev, render);

  render();
  return { render, start, askCancel, get confirming() { return confirming; } };
}
