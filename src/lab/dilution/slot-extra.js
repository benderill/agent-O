// The dilution lab's extra Run now fields on the Compare tab (N3.3): a search range and "reuse the tests of another
// slot's run that lie inside it". Runs on the default equipment (30 ml vial, 0.1 ml pipette).
import { DEFAULT_EQUIPMENT, hardwareRange } from './equipment.js';
import { DILUTION_LAB } from './config.js';

const fmt = (v) => String(Number(Number(v).toFixed(2)));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const HW = hardwareRange(DEFAULT_EQUIPMENT, DILUTION_LAB.dyePerTest);
const NOISES = Array.from({ length: 13 }, (_, i) => i * 0.25); // 0 to 3 in steps of 0.25, as on the Run tab

/**
 * Turns a slot draft into runCampaign settings: searchRange when narrowed, and reuse from the chosen run (its own
 * tests inside the range). getRun(slot) returns the saved run in a slot.
 */
export function campaignSettings(draft, getRun) {
  const { lo = HW[0], hi = HW[1], reuseFrom = '', noise = 0, noiseTold = true, seed = 1, batch = 1, ...rest } = draft;
  const range = [Number(lo), Number(hi)];
  const s = { ...rest, design: 'fixed' };
  if (noise > 0) Object.assign(s, { noise, noiseTold, seed });
  if (batch > 1) s.batch = batch;
  if (Math.abs(range[0] - HW[0]) > 1e-9 || Math.abs(range[1] - HW[1]) > 1e-9) s.searchRange = range;
  if (reuseFrom) {
    const src = getRun(reuseFrom);
    if (!src) throw new Error(`Run ${reuseFrom} is empty: there are no tests to reuse.`);
    const points = src.waters.map((w, i) => ({ x: [w], y: src.ys[i] })).filter((p) => p.x[0] >= range[0] - 1e-9 && p.x[0] <= range[1] + 1e-9);
    if (!points.length) throw new Error(`None of the tests of Run ${reuseFrom} lie inside ${fmt(range[0])} to ${fmt(range[1])} ml.`);
    s.reuse = { run: reuseFrom, points };
  }
  return s;
}

/** The extra fields hook for mountSlots. */
export const slotExtra = {
  defaults: () => ({ lo: HW[0], hi: HW[1], reuseFrom: '', noise: 0, noiseTold: true, seed: 1, batch: 1 }),
  fromRun: (run) => ({
    lo: run.settings.range ? run.settings.range[0] : HW[0],
    hi: run.settings.range ? run.settings.range[1] : HW[1],
    reuseFrom: '',
    noise: run.settings.noise || 0,
    noiseTold: run.settings.noiseTold !== false,
    seed: run.settings.seed || 1,
    batch: run.settings.batch || 1,
  }),
  html(d, id, { slot, runs }) {
    const others = runs.filter((r) => r.slot !== slot);
    return `<div class="row">
        <div class="field"><label for="${id('lo')}">Lowest water (ml)</label><input id="${id('lo')}" type="number" inputmode="decimal" step="0.1" min="${HW[0]}" max="${HW[1]}" data-k="x-lo" value="${esc(fmt(d.lo))}"></div>
        <div class="field"><label for="${id('hi')}">Highest water (ml)</label><input id="${id('hi')}" type="number" inputmode="decimal" step="0.1" min="${HW[0]}" max="${HW[1]}" data-k="x-hi" value="${esc(fmt(d.hi))}"></div>
      </div>
      <div class="field"><label for="${id('reuse')}">Start from earlier tests</label><select id="${id('reuse')}" data-k="x-reuseFrom">
        <option value="">None: the fixed starting design</option>
        ${others.map((r) => `<option value="${r.slot}"${d.reuseFrom === r.slot ? ' selected' : ''}>Reuse the tests of Run ${r.slot} inside the range</option>`).join('')}
      </select></div>
      <div class="row">
        <div class="field"><label for="${id('noise')}">Measurement noise</label><select id="${id('noise')}" data-k="x-noise">${NOISES.map((v) => `<option value="${v}"${v === d.noise ? ' selected' : ''}>${v ? `sd ${v.toFixed(2)}` : 'none'}</option>`).join('')}</select></div>
        <div class="field"><label for="${id('seed')}">Seed</label><input id="${id('seed')}" type="number" inputmode="numeric" min="1" step="1" data-k="x-seed" value="${esc(d.seed)}"></div>
      </div>
      <div class="field"><label for="${id('batch')}">Tests per round</label><select id="${id('batch')}" data-k="x-batch">${[1, 2, 3].map((k) => `<option value="${k}"${k === d.batch ? ' selected' : ''}>${k}</option>`).join('')}</select></div>
      <label class="check"><input type="checkbox" id="${id('told')}" data-k="x-noiseTold"${d.noiseTold ? ' checked' : ''}> Tell the model about the noise (when there is noise)</label>`;
  },
  read(d, key, value) {
    if (key === 'noiseTold') d.noiseTold = Boolean(value);
    else if (key === 'seed') d.seed = Math.max(1, Math.round(Number(value) || 1));
    else d[key] = key === 'reuseFrom' ? value : value === '' ? NaN : Number(value);
  },
};
