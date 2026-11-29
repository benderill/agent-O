// The dilution lab's extra Run now fields on the Compare tab (N3.3): a search range. Runs on the default equipment
// (30 ml vial, 0.1 ml pipette).
import { DEFAULT_EQUIPMENT, hardwareRange } from './equipment.js';
import { DILUTION_LAB } from './config.js';

const fmt = (v) => String(Number(Number(v).toFixed(2)));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const HW = hardwareRange(DEFAULT_EQUIPMENT, DILUTION_LAB.dyePerTest);
const NOISES = Array.from({ length: 13 }, (_, i) => i * 0.25); // 0 to 3 in steps of 0.25, as on the Run tab

/**
 * Turns a slot draft into runCampaign settings: searchRange when narrowed. getRun(slot) is kept for the hook's
 * signature.
 */
export function campaignSettings(draft, getRun) {
  const { lo = HW[0], hi = HW[1], noise = 0, noiseTold = true, seed = 1, ...rest } = draft;
  const range = [Number(lo), Number(hi)];
  const s = { ...rest, design: 'fixed' };
  if (noise > 0) Object.assign(s, { noise, noiseTold, seed });
  if (Math.abs(range[0] - HW[0]) > 1e-9 || Math.abs(range[1] - HW[1]) > 1e-9) s.searchRange = range;
  return s;
}

/** The extra fields hook for mountSlots. */
export const slotExtra = {
  defaults: () => ({ lo: HW[0], hi: HW[1], noise: 0, noiseTold: true, seed: 1 }),
  fromRun: (run) => ({
    lo: run.settings.range ? run.settings.range[0] : HW[0],
    hi: run.settings.range ? run.settings.range[1] : HW[1],
    noise: run.settings.noise || 0,
    noiseTold: run.settings.noiseTold !== false,
    seed: run.settings.seed || 1,
  }),
  html(d, id) {
    return `<div class="row">
        <div class="field"><label for="${id('lo')}">Lowest water (ml)</label><input id="${id('lo')}" type="number" inputmode="decimal" step="0.1" min="${HW[0]}" max="${HW[1]}" data-k="x-lo" value="${esc(fmt(d.lo))}"></div>
        <div class="field"><label for="${id('hi')}">Highest water (ml)</label><input id="${id('hi')}" type="number" inputmode="decimal" step="0.1" min="${HW[0]}" max="${HW[1]}" data-k="x-hi" value="${esc(fmt(d.hi))}"></div>
      </div>
      <div class="row">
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
