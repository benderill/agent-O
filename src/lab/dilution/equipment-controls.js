// Group 1 Define, "Equipment": vial size and smallest pipette volume, the water range they allow, and why.
// Changes are allowed only when the lab is idle and the vials are empty.
import { VIAL_SIZES, PIPETTE_MINS, checkEquipment, rangeText } from './equipment.js';

export function mountEquipment(lab, fieldset, { onChange = () => {} } = {}) {
  fieldset.insertAdjacentHTML('beforeend', `
    <div class="row">
      <div class="field"><label for="vialSize">Vial size</label>
        <select id="vialSize" aria-describedby="eqHint">${VIAL_SIZES.map((v) => `<option value="${v}">${v} ml</option>`).join('')}</select></div>
      <div class="field"><label for="pipetteMin">Smallest pipette volume</label>
        <select id="pipetteMin" aria-describedby="eqHint">${PIPETTE_MINS.map((v) => `<option value="${v}">${v} ml</option>`).join('')}</select></div>
    </div>
    <p class="range-line" id="rangeLine"></p>
    <p class="hint" id="eqHint">The vial must hold the dye and the water; the pipette cannot measure less than its smallest volume.</p>
    <p class="banner" id="eqProblem" role="alert" hidden></p>
    <p class="locked-why" id="eqLocked" hidden></p>`);
  const vial = fieldset.querySelector('#vialSize');
  const pip = fieldset.querySelector('#pipetteMin');
  const line = fieldset.querySelector('#rangeLine');
  const problem = fieldset.querySelector('#eqProblem');
  const locked = fieldset.querySelector('#eqLocked');

  function render() {
    const eq = lab.settings.equipment;
    vial.value = String(eq.vialSize);
    pip.value = String(eq.pipetteMin);
    const c = checkEquipment(eq);
    line.textContent = rangeText(c.range);
    problem.hidden = c.ok;
    problem.textContent = c.message;
    const running = ['running', 'paused', 'waiting'].includes(lab.state);
    const used = lab.freeVials() < lab.config.testVials;
    const why = running ? 'Locked during a run.' : used ? 'Press "Empty vials" first: the rack holds tests made with this equipment.' : '';
    vial.disabled = pip.disabled = Boolean(why);
    locked.hidden = !why;
    locked.textContent = why;
  }
  const change = () => {
    lab.setSettings({ equipment: { vialSize: Number(vial.value), pipetteMin: Number(pip.value) } });
    render();
    onChange();
  };
  vial.addEventListener('change', change);
  pip.addEventListener('change', change);
  for (const ev of ['started', 'cancelled', 'done', 'emptied', 'tell']) lab.on(ev, render);
  render();
  return { render };
}
