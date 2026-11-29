// The Run column's "Hyperparameter: length scale ℓ": Auto | Manual, and in Manual a slider (0.05 to 1, step 0.05).
// Auto lets the GP pick ℓ from its grid after every fit (the lab's behavior before this setting existed).
// Disabled, with the reason, for random search; locked during a run.
import { getSurrogate } from '../../surrogates/index.js';

const ACTIVE = ['running', 'paused', 'waiting'];
export const LS_MANUAL_DEFAULT = 0.25;
export const LS_HINT = 'Auto picks ℓ from the tests after every fit. Manual shows a slider.';
export const LS_RANDOM = 'Random search has no model, so it has no length scale.';

export function mountLengthscale(lab, root) {
  root.innerHTML = `<p class="ls-label" id="lsLabel">Hyperparameter: length scale ℓ</p>
    <div class="ls-modes" role="group" aria-labelledby="lsLabel">
      <button type="button" class="btn" data-mode="auto" aria-pressed="true">Auto</button><button type="button" class="btn" data-mode="manual" aria-pressed="false">Manual</button>
    </div>
    <p class="hint" id="lsHint">${LS_HINT}</p>
    <div class="param field" id="lsField" hidden>
      <label for="lsSlider"><span>Length scale ℓ</span><output id="lsVal" for="lsSlider">${LS_MANUAL_DEFAULT.toFixed(2)}</output></label>
      <input id="lsSlider" type="range" min="0.05" max="1" step="0.05" value="${LS_MANUAL_DEFAULT}">
    </div>`;
  const buttons = [...root.querySelectorAll('[data-mode]')];
  const slider = root.querySelector('#lsSlider');
  const out = root.querySelector('#lsVal');
  const hint = root.querySelector('#lsHint');
  let manualValue = LS_MANUAL_DEFAULT;

  function render() {
    const s = lab.settings;
    const random = Boolean(getSurrogate(s.surrogate).random);
    const locked = ACTIVE.includes(lab.state);
    const manual = s.lengthscale !== 'auto';
    if (manual) manualValue = s.lengthscale;
    for (const b of buttons) {
      b.setAttribute('aria-pressed', String((b.dataset.mode === 'manual') === manual));
      b.disabled = random || locked;
    }
    root.querySelector('#lsField').hidden = !manual || random;
    if (document.activeElement !== slider) slider.value = String(manualValue);
    out.textContent = Number(slider.value).toFixed(2);
    slider.disabled = random || locked;
    hint.textContent = random ? LS_RANDOM : LS_HINT;
    root.classList.toggle('off', random);
  }
  for (const b of buttons) {
    b.addEventListener('click', () => {
      lab.setSettings({ lengthscale: b.dataset.mode === 'manual' ? manualValue : 'auto' });
      render();
    });
  }
  slider.addEventListener('input', () => {
    manualValue = Number(slider.value);
    out.textContent = manualValue.toFixed(2);
    lab.setSettings({ lengthscale: manualValue });
  });
  for (const ev of ['started', 'cancelled', 'done', 'paused', 'resumed', 'short']) lab.on(ev, render);
  render();
  return { render };
}

/** The caption under the surrogate plot after a fit (nothing before the first fit). */
export const lsCaption = (fit) => (fit ? `ℓ = ${Number(fit.lengthscale).toFixed(2)}, ${fit.lengthscaleSet ? 'set by you' : 'chosen by the data'}` : '');
