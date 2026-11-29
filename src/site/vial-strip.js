// The vial strip on problems.html: 1 ml of dye with 1, 3, 7, 15 and 30 ml of water, an arrow, and the target vial.
// Colors come from the lab's color model (dilutionRGB, the function the lab scene paints vials with) and liquid
// heights from the scene's volH, so the strip looks like the lab's rack. Returns an SVG string; no DOM.
import { dilutionRGB, rgbCss } from '../problems/color-model.js';
import { volH } from '../lab/dilution/scene.js';
import { DILUTION_LAB } from '../lab/dilution/config.js';

export const STRIP_WATERS = [1, 3, 7, 15, 30];

const VIAL = { w: 30, h: 58, top: 10, step: 56, x0: 14 };
const fmt = (v) => String(Number(v.toFixed(2)));

/** One vial at x with `water` ml (and 1 ml of dye) and its label under it. */
function vial(x, water, label) {
  const h = (volH(water) / volH(30)) * (VIAL.h - 12); // the fullest vial fills most of the glass
  const y = VIAL.top + VIAL.h - 3 - h;
  return `<rect class="vial-glass" x="${x}" y="${VIAL.top}" width="${VIAL.w}" height="${VIAL.h}" rx="4"/>` +
    `<rect class="vial-liquid" x="${x + 3}" y="${y.toFixed(2)}" width="${VIAL.w - 6}" height="${h.toFixed(2)}" rx="2" fill="${rgbCss(dilutionRGB(water))}"/>` +
    `<text class="vial-label" x="${x + VIAL.w / 2}" y="84" text-anchor="middle">${label}</text>`;
}

/** The strip as an SVG string (viewBox 390 x 92). */
export function vialStripSvg(waters = STRIP_WATERS, targetWater = DILUTION_LAB.targetVial.water) {
  const vials = waters.map((w, i) => vial(VIAL.x0 + i * VIAL.step, w, `${fmt(w)} ml`)).join('');
  const tx = VIAL.x0 + waters.length * VIAL.step + 46;
  const label = `Vials of 1 ml of dye with ${waters.slice(0, -1).map(fmt).join(', ')} and ${fmt(waters.at(-1))} ml of water, and the target shade`;
  return `<svg class="vial-strip" viewBox="0 0 390 92" role="img" aria-label="${label}">${vials}` +
    `<text class="vial-arrow" x="${tx - 36}" y="46" aria-hidden="true">→</text>${vial(tx, targetWater, 'target')}</svg>`;
}
