// Group 1 Define, "Search range" (N3.1): Lowest and Highest water inside the hardware range, and a suggestion from
// the last finished run's tests. The range is the setting searchRange ([lo, hi], or absent for the full hardware
// range). An invalid range is kept and shown with its message; Start run refuses it with the same message.
import { checkEquipment } from './equipment.js';
import { validateRange, suggestRange, SUGGEST_BELOW } from './range.js';

const fmt = (v) => String(Number(v.toFixed(2)));

export function mountSearchRange(lab, fieldset, { onChange = () => {} } = {}) {
  fieldset.insertAdjacentHTML('beforeend', `
    <div class="row">
      <div class="field"><label for="rangeLo">Lowest water (ml)</label>
        <input id="rangeLo" type="number" inputmode="decimal" step="0.1" aria-describedby="rangeHint rangeProblem"></div>
      <div class="field"><label for="rangeHi">Highest water (ml)</label>
        <input id="rangeHi" type="number" inputmode="decimal" step="0.1" aria-describedby="rangeHint rangeProblem"></div>
    </div>
    <p class="hint" id="rangeHint">Narrow the search when you already know roughly where the answer is. It must stay inside the water range above, with at least 2 ml between the two.</p>
    <p class="banner" id="rangeProblem" role="alert" hidden></p>
    <div class="suggest">
      <button type="button" class="btn" id="suggestBtn">Suggest from my tests</button>
      <button type="button" class="btn" id="useSuggest" hidden>Use this range</button>
      <button type="button" class="btn" id="fullRange" hidden>Full range</button>
    </div>
    <p class="hint" id="suggestText" role="status"></p>`);
  const lo = fieldset.querySelector('#rangeLo');
  const hi = fieldset.querySelector('#rangeHi');
  const problem = fieldset.querySelector('#rangeProblem');
  const suggestBtn = fieldset.querySelector('#suggestBtn');
  const useBtn = fieldset.querySelector('#useSuggest');
  const fullBtn = fieldset.querySelector('#fullRange');
  const text = fieldset.querySelector('#suggestText');
  let suggestion = null; // { range, text }

  const hardware = () => checkEquipment(lab.settings.equipment).range;
  const running = () => ['running', 'paused', 'waiting'].includes(lab.state);
  const finishedTests = () => {
    const opt = lab.optimizer;
    return opt && opt.done ? opt.history.map((h) => ({ water: h.x[0], y: h.y })) : null;
  };

  function render() {
    const hw = hardware();
    const r = lab.settings.searchRange || hw;
    if (document.activeElement !== lo) lo.value = fmt(r[0]);
    if (document.activeElement !== hi) hi.value = fmt(r[1]);
    for (const el of [lo, hi]) {
      el.min = String(hw[0]);
      el.max = String(hw[1]);
    }
    const msg = lab.settings.searchRange ? validateRange(lab.settings.searchRange, hw) : '';
    problem.hidden = !msg;
    problem.textContent = msg;
    lo.setAttribute('aria-invalid', String(Boolean(msg)));
    hi.setAttribute('aria-invalid', String(Boolean(msg)));
    const locked = running();
    lo.disabled = hi.disabled = locked;
    suggestBtn.disabled = locked || !finishedTests();
    suggestBtn.title = finishedTests() ? '' : 'Finish a run first.';
    useBtn.hidden = !(suggestion && suggestion.range) || locked;
    useBtn.disabled = locked;
    fullBtn.hidden = !lab.settings.searchRange || locked;
    if (!suggestion) text.textContent = finishedTests() ? `Suggest looks at the tests of the last run with a color distance below ${SUGGEST_BELOW}.` : '';
  }

  function set(range) {
    const hw = hardware();
    const full = range && Math.abs(range[0] - hw[0]) < 1e-9 && Math.abs(range[1] - hw[1]) < 1e-9;
    lab.setSettings({ searchRange: !range || full ? null : [...range] });
    render();
    onChange();
  }

  const fromFields = () => set([lo.value === '' ? NaN : Number(lo.value), hi.value === '' ? NaN : Number(hi.value)]);
  lo.addEventListener('change', fromFields);
  hi.addEventListener('change', fromFields);
  suggestBtn.addEventListener('click', () => {
    const tests = finishedTests();
    if (!tests) return;
    suggestion = suggestRange(tests, hardware());
    text.textContent = suggestion.text;
    render();
  });
  useBtn.addEventListener('click', () => {
    if (suggestion && suggestion.range) set(suggestion.range);
    suggestion = null;
    text.textContent = 'The suggested range is set. Start a run to search inside it.';
    render();
    lo.focus();
  });
  fullBtn.addEventListener('click', () => {
    suggestion = null;
    text.textContent = '';
    set(null);
  });
  for (const ev of ['started', 'cancelled', 'done']) lab.on(ev, () => {
    suggestion = null;
    render();
  });
  render();
  /** reset(): back to the full range, for example after the equipment changed. */
  return {
    render,
    reset() {
      suggestion = null;
      text.textContent = '';
      if (lab.settings.searchRange) lab.setSettings({ searchRange: null });
      render();
    },
  };
}
