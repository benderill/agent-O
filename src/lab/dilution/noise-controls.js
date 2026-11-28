// Group 1 Define, "Measurement noise" (N4.1): a slider for the sd of the noise on each camera reading, 0 to 3 in
// steps of 0.25 (color distance units). The setting is noise; the engine draws it from a stream seeded by the run.
export const NOISE_MAX = 3;
export const NOISE_STEP = 0.25;
export const noiseText = (v) => (v > 0 ? `noise sd ${Number(v).toFixed(2)}` : 'no noise');

/** Group 2 Model, "Tell the model about the noise" (N4.2): shown when there is noise and a model. */
export function mountNoiseTold(lab, field) {
  field.insertAdjacentHTML('beforeend', `
    <label class="check"><input type="checkbox" id="noiseTold" aria-describedby="toldHint"> Tell the model about the noise</label>
    <p class="hint" id="toldHint">On: the model knows readings are noisy and smooths through them. Off: the model trusts every reading, so it bends its curve through the noise.</p>`);
  const box = field.querySelector('#noiseTold');
  function render() {
    const s = lab.settings;
    field.hidden = !(s.noise > 0) || s.surrogate === 'random';
    box.checked = s.noiseTold !== false;
    box.disabled = ['running', 'paused', 'waiting'].includes(lab.state);
  }
  box.addEventListener('change', () => {
    lab.setSettings({ noiseTold: box.checked });
    render();
  });
  for (const ev of ['started', 'cancelled', 'done']) lab.on(ev, render);
  render();
  return { render };
}

export function mountNoise(lab, fieldset, { onChange = () => {} } = {}) {
  fieldset.insertAdjacentHTML('beforeend', `
    <div class="param field">
      <label for="noise"><span>Noise on each reading</span><output id="noiseVal" for="noise"></output></label>
      <input id="noise" type="range" min="0" max="${NOISE_MAX}" step="${NOISE_STEP}" aria-describedby="noiseHint">
    </div>
    <p class="hint" id="noiseHint">Real cameras do not read the same color twice. Each reading gets random noise of this size (in color distance); the same run number gives the same noise.</p>`);
  const input = fieldset.querySelector('#noise');
  const out = fieldset.querySelector('#noiseVal');
  function render() {
    const v = lab.settings.noise || 0;
    if (document.activeElement !== input) input.value = String(v);
    out.textContent = noiseText(Number(input.value));
    input.disabled = ['running', 'paused', 'waiting'].includes(lab.state);
  }
  input.addEventListener('input', () => {
    out.textContent = noiseText(Number(input.value));
  });
  input.addEventListener('change', () => {
    lab.setSettings({ noise: Number(input.value) });
    render();
    onChange();
  });
  for (const ev of ['started', 'cancelled', 'done']) lab.on(ev, render);
  render();
  return { render };
}
