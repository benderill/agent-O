// Group 1 Define, "Measurement noise" (N4.1): a slider for the sd of the noise on each camera reading, 0 to 3 in
// steps of 0.25 (color distance units). The setting is noise; the engine draws it from a stream seeded by the run.
export const NOISE_MAX = 3;
export const NOISE_STEP = 0.25;
export const noiseText = (v) => (v > 0 ? `noise sd ${Number(v).toFixed(2)}` : 'no noise');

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
