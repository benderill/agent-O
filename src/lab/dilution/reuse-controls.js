// Group 4 Initialize, "Start from earlier tests" (N3.2): reuse the last finished run's tests that lie inside the
// search range as data for the next run (the setting reuse = { run, points: [{ x, y }] }). Reused tests cost no vials,
// supplies or time and do not count against the budget; with at least one the fixed starting design is skipped.
import { makeDilutionProblem } from './lab.js';

const fmt = (v) => String(Number(v.toFixed(2)));

/** The tests of a finished run (summary) that lie inside [lo, hi]: [{ x, y }]. Pure, for tests too. */
export function reusable(summary, [lo, hi]) {
  return summary.xs.map((x, i) => ({ x: [...x], y: summary.ys[i] })).filter((p) => p.x[0] >= lo - 1e-9 && p.x[0] <= hi + 1e-9);
}

export function mountReuse(lab, fieldset) {
  fieldset.insertAdjacentHTML('beforeend', `
    <label class="check"><input type="checkbox" id="reuseOn" aria-describedby="reuseHint reuseLine"> Reuse the tests of the last run that lie inside the search range</label>
    <p class="range-line" id="reuseLine"></p>
    <p class="hint" id="reuseHint">Reused tests are already measured: they cost no vials, supplies or time and do not count against the ${lab.config.budget}-test budget. With at least one, the fixed starting design is skipped, because the model already has data.</p>`);
  const box = fieldset.querySelector('#reuseOn');
  const line = fieldset.querySelector('#reuseLine');
  let last = null; // the last finished run: { run, summary }

  const settable = () => lab.state === 'idle' || lab.state === 'done';
  const range = () => makeDilutionProblem(lab.settings).inputs[0]; // the next run's range

  /** Recomputes the reuse setting from the checkbox, the last run and the current range (when settings may change). */
  function sync() {
    if (!settable()) return render();
    const r = range();
    const pts = last ? reusable(last.summary, [r.min, r.max]) : [];
    const want = box.checked && pts.length ? { run: last.run, points: pts } : null;
    const have = lab.settings.reuse || null;
    if (JSON.stringify(want) !== JSON.stringify(have)) lab.setSettings({ reuse: want });
    render();
  }

  function render() {
    const running = !settable();
    box.disabled = running || !last;
    if (!last) {
      box.checked = false;
      line.textContent = 'Finish a run first; its tests can then start the next one.';
      return;
    }
    const r = range();
    const n = reusable(last.summary, [r.min, r.max]).length;
    const total = last.summary.xs.length;
    const span = `${fmt(r.min)} to ${fmt(r.max)} ml`;
    line.textContent = n
      ? `${n} of the ${total} tests from run ${last.run} lie inside ${span}.${box.checked ? ` The next run starts from them and makes ${lab.config.budget} new tests.` : ''}`
      : `None of the ${total} tests from run ${last.run} lie inside ${span}.`;
  }

  box.addEventListener('change', sync);
  lab.on('done', (s) => {
    last = { run: s.run, summary: { xs: s.xs.map((x) => [...x]), ys: [...s.ys] } };
    sync();
  });
  for (const ev of ['started', 'cancelled']) lab.on(ev, render);
  render();
  return { sync };
}
