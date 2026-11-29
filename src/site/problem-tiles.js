// The read-only tiles of "1 Define" and "2 Initialize" on problems.html. Values come from the lab's configuration
// (DILUTION_LAB, the default equipment and the noise slider's range), not from the page.
import { DILUTION_LAB } from '../lab/dilution/config.js';
import { DEFAULT_EQUIPMENT, hardwareRange } from '../lab/dilution/equipment.js';
import { NOISE_MAX } from '../lab/dilution/noise-controls.js';

/** The engine's default measurement noise (src/lab/engine.js; tests/site-problems-page.test.js checks it). */
export const DEFAULT_NOISE = 0;

const fmt = (v) => String(Number(v.toFixed(2)));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** The seven Define tiles for the dilution problem: [{ label, value, hint }]. */
export function defineTiles(cfg = DILUTION_LAB, equipment = DEFAULT_EQUIPMENT) {
  const [lo, hi] = hardwareRange(equipment, cfg.dyePerTest);
  return [
    { label: 'Input', value: 'Water', hint: 'ml, one number' },
    { label: 'Lower bound', value: `${fmt(lo)} ml`, hint: 'pipette minimum' },
    { label: 'Upper bound', value: `${fmt(hi)} ml`, hint: `vial minus ${fmt(cfg.dyePerTest)} ml of dye` },
    { label: 'Measured', value: 'ΔE', hint: 'color distance' },
    { label: 'Objective', value: 'Minimize', hint: 'lowest ΔE wins' },
    { label: 'Budget', value: `${cfg.budget} tests`, hint: 'one vial each' },
    { label: 'Noise', value: DEFAULT_NOISE > 0 ? `sd ${fmt(DEFAULT_NOISE)}` : 'Off', hint: `optional, sd 0 to ${fmt(NOISE_MAX)}` },
  ];
}

/** The three Initialize tiles. The lab starts from a fixed spread of tests by default (its alternative, a seeded
 *  Latin hypercube, is a setting in the lab). */
export function initTiles(cfg = DILUTION_LAB) {
  return [
    { label: 'Prior', value: 'Fixed spread', hint: 'how first tests are picked' },
    { label: 'First tests', value: String(cfg.startPoints.length), hint: 'before the model steps in' },
    { label: 'Earlier tests', value: 'None', hint: 'reuse after a run' },
  ];
}

/** The Define tiles of a planned problem: the labels, with "To come" where nothing is decided. */
export function plannedDefineTiles(p) {
  return defineTiles().map((t) => ({ label: t.label, value: t.label === 'Input' ? `${p.inputs} input${p.inputs === 1 ? '' : 's'}` : null, hint: '' }));
}

/** A row of tiles; a tile without a value reads "To come" (muted). */
export function tilesHtml(tiles, label) {
  const items = tiles.map((t) => `<li class="tile"><span class="tile-label">${esc(t.label)}</span>` +
    (t.value == null ? '<span class="tile-value todo">To come</span>' : `<span class="tile-value">${esc(t.value)}</span>`) +
    (t.hint ? `<span class="tile-hint">${esc(t.hint)}</span>` : '') + '</li>');
  return `<div class="tile-scroll" role="region" aria-label="${esc(label)}" tabindex="0"><ul class="tiles tiles-${tiles.length}">${items.join('')}</ul></div>`;
}
