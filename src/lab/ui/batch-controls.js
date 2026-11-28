// Group 3 Strategy, "Tests per round" (N5.1): 1, 2 or 3 tests are made before the model learns from them. Shows the
// plan of rounds for the budget, for example "rounds: 3, 3, 3, 1". Generic (setting batch).
import { planRounds, planText } from '../rounds.js';

export function mountBatch(lab, field) {
  field.insertAdjacentHTML('beforeend', `
    <label for="batch">Tests per round</label>
    <select id="batch" aria-describedby="batchHint roundPlan">${[1, 2, 3].map((k) => `<option value="${k}">${k}</option>`).join('')}</select>
    <p class="range-line" id="roundPlan"></p>
    <p class="hint" id="batchHint">How many tests the robot makes before the model learns from them. Real labs often run several at once; the model then picks them together and waits for all of them.</p>`);
  const sel = field.querySelector('#batch');
  const plan = field.querySelector('#roundPlan');
  function render() {
    const k = lab.settings.batch || 1;
    sel.value = String(k);
    plan.textContent = planText(lab.round && ['running', 'paused', 'waiting'].includes(lab.state) ? lab.round.plan : planRounds(lab.config.budget, k));
    sel.disabled = ['running', 'paused', 'waiting'].includes(lab.state);
  }
  sel.addEventListener('change', () => {
    lab.setSettings({ batch: Number(sel.value) });
    render();
  });
  for (const ev of ['started', 'cancelled', 'done', 'notice']) lab.on(ev, render);
  render();
  return { render };
}
