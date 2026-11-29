// Optimizer controls as tabs: one tablist for the model and one for the acquisition function, built from the
// registries, each with a panel underneath. The selected tab is the setting (selecting changes it at once).
// ARIA tabs pattern: role=tablist/tab/tabpanel, aria-selected, roving tabindex, Left/Right, Home and End.
// Locked during a run (aria-disabled, greyed). With random search the acquisition tabs are disabled.
import { SURROGATES, getSurrogate } from '../../surrogates/index.js';
import { ACQUISITIONS, getAcquisition } from '../../acquisition/index.js';

const ACTIVE = ['running', 'paused', 'waiting'];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** "Gaussian process (RBF)" -> ["Gaussian process", "RBF"]. */
export const splitLabel = (label) => {
  const m = /^(.*) \((.*)\)$/.exec(label);
  return m ? [m[1], m[2]] : [label, ''];
};
/** The two lines of each model tab and each acquisition tab, from the registries. */
export const modelTabs = () => SURROGATES.map((s) => ({ id: s.id, lines: splitLabel(s.label) }));
export const acquisitionTabs = () => ACQUISITIONS.map((a) => ({ id: a.id, lines: [a.label, a.id.toUpperCase()] }));
export const RANDOM_TEXT = 'Random search has no acquisition function: it picks any spot.';

/** The index a key moves to among n tabs, or null for other keys. */
export function tabKey(key, i, n) {
  const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: n - 1 }[key];
  return to === undefined ? null : (to + n) % n;
}

function tablistHtml(name, tabs, label) {
  return `<div class="opt-tabs" role="tablist" aria-label="${esc(label)}">${tabs.map((t) =>
    `<button type="button" role="tab" class="opt-tab" id="${name}-tab-${t.id}" data-id="${t.id}" aria-controls="${name}-panel" aria-selected="false" tabindex="-1"><span class="t1">${esc(t.lines[0])}</span><span class="t2">${esc(t.lines[1])}</span></button>`).join('')}</div>` +
    `<div class="opt-panel" role="tabpanel" id="${name}-panel"></div>`;
}

/**
 * root.model and root.acquisition are the two column bodies. toldField is the "Tell the model about the noise" field,
 * moved into the model panel. Returns { render }.
 */
export function mountModelTabs(lab, { model, acquisition, toldField }) {
  model.innerHTML = tablistHtml('model', modelTabs(), 'Model');
  acquisition.innerHTML = tablistHtml('acq', acquisitionTabs(), 'Acquisition function');
  const modelPanel = model.querySelector('#model-panel');
  const acqPanel = acquisition.querySelector('#acq-panel');
  modelPanel.appendChild(toldField);
  acqPanel.innerHTML = `<div class="param field" id="paramField"><label for="param"><span id="paramLabel"></span><output id="paramVal" for="param"></output></label><input id="param" type="range"></div><p class="opt-random" id="acqRandom" hidden>${RANDOM_TEXT}</p>`;
  const param = acqPanel.querySelector('#param');
  const fmt = (p, v) => Number(v).toFixed(p.step < 0.1 ? 2 : 1);

  function locked() {
    return ACTIVE.includes(lab.state);
  }
  function render() {
    const s = lab.settings;
    const random = Boolean(getSurrogate(s.surrogate).random);
    const lock = locked();
    for (const [list, sel, off] of [[model, s.surrogate, lock], [acquisition, s.acquisition, lock || random]]) {
      for (const t of list.querySelectorAll('[role="tab"]')) {
        const on = t.dataset.id === sel;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        if (off) t.setAttribute('aria-disabled', 'true');
        else t.removeAttribute('aria-disabled');
      }
      list.querySelector('[role="tablist"]').classList.toggle('off', off);
    }
    modelPanel.setAttribute('aria-labelledby', `model-tab-${s.surrogate}`);
    acqPanel.setAttribute('aria-labelledby', `acq-tab-${s.acquisition}`);
    modelPanel.classList.toggle('empty', random || toldField.hidden);
    const p = getAcquisition(s.acquisition).params[0];
    acqPanel.querySelector('#paramField').hidden = random || !p;
    acqPanel.querySelector('#acqRandom').hidden = !random;
    if (p && !random) {
      acqPanel.querySelector('#paramLabel').textContent = p.label;
      Object.assign(param, { min: p.min, max: p.max, step: p.step });
      if (document.activeElement !== param) param.value = s.params[p.id];
      acqPanel.querySelector('#paramVal').textContent = fmt(p, param.value);
    }
    param.disabled = lock;
    param.setAttribute('aria-disabled', String(lock));
  }

  function choose(kind, id, focus) {
    if (locked()) return;
    if (kind === 'model') lab.setSettings({ surrogate: id });
    else if (!getSurrogate(lab.settings.surrogate).random) lab.setSettings({ acquisition: id });
    render();
    onChange.forEach((cb) => cb());
    if (focus) (kind === 'model' ? model : acquisition).querySelector(`[data-id="${id}"]`).focus();
  }
  for (const [list, kind] of [[model, 'model'], [acquisition, 'acq']]) {
    const tabs = () => [...list.querySelectorAll('[role="tab"]')];
    list.querySelector('[role="tablist"]').addEventListener('click', (e) => {
      const t = e.target.closest('[role="tab"]');
      if (t && t.getAttribute('aria-disabled') !== 'true') choose(kind === 'model' ? 'model' : 'acq', t.dataset.id);
    });
    list.querySelector('[role="tablist"]').addEventListener('keydown', (e) => {
      const t = e.target.closest('[role="tab"]');
      if (!t) return;
      const all = tabs();
      const to = tabKey(e.key, all.indexOf(t), all.length);
      if (to === null) return;
      e.preventDefault();
      if (t.getAttribute('aria-disabled') === 'true') return;
      choose(kind === 'model' ? 'model' : 'acq', all[to].dataset.id, true);
    });
  }
  param.addEventListener('input', () => {
    const p = getAcquisition(lab.settings.acquisition).params[0];
    lab.setSettings({ params: { [p.id]: Number(param.value) } });
    acqPanel.querySelector('#paramVal').textContent = fmt(p, param.value);
  });
  const onChange = [];
  for (const ev of ['started', 'cancelled', 'done', 'paused', 'resumed', 'short']) lab.on(ev, render);
  render();
  return { render, onChange: (cb) => onChange.push(cb) };
}
