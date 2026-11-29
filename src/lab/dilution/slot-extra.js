// The dilution lab's extra Run now fields on the Compare tab: measurement noise, its seed, and whether the model is
// told about it.
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const NOISES = Array.from({ length: 13 }, (_, i) => i * 0.25); // 0 to 3 in steps of 0.25, as on the Run tab

/** Turns a slot draft into runCampaign settings. getRun(slot) is part of the hook's signature (unused here). */
export function campaignSettings(draft) {
  const { noise = 0, noiseTold = true, seed = 1, ...rest } = draft;
  const s = { ...rest, design: 'fixed' };
  if (noise > 0) Object.assign(s, { noise, noiseTold, seed });
  return s;
}

/** The extra fields hook for mountSlots. */
export const slotExtra = {
  defaults: () => ({ noise: 0, noiseTold: true, seed: 1 }),
  fromRun: (run) => ({
    noise: run.settings.noise || 0,
    noiseTold: run.settings.noiseTold !== false,
    seed: run.settings.seed || 1,
  }),
  html(d, id) {
    return `<div class="row">
        <div class="field"><label for="${id('noise')}">Measurement noise</label><select id="${id('noise')}" data-k="x-noise">${NOISES.map((v) => `<option value="${v}"${v === d.noise ? ' selected' : ''}>${v ? `sd ${v.toFixed(2)}` : 'none'}</option>`).join('')}</select></div>
        <div class="field"><label for="${id('seed')}">Seed</label><input id="${id('seed')}" type="number" inputmode="numeric" min="1" step="1" data-k="x-seed" value="${esc(d.seed)}"></div>
      </div>
      <label class="check"><input type="checkbox" id="${id('told')}" data-k="x-noiseTold"${d.noiseTold ? ' checked' : ''}> Tell the model about the noise</label>`;
  },
  read(d, key, value) {
    if (key === 'noiseTold') d.noiseTold = Boolean(value);
    else if (key === 'seed') d.seed = Math.max(1, Math.round(Number(value) || 1));
    else d[key] = value === '' ? NaN : Number(value);
  },
};
