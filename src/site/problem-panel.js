// The selected problem on problems.html, as HTML strings (no DOM), so the parts can be tested in Node.
import { visualHtml } from './problem-list.js';
import { vialStripSvg } from './vial-strip.js';
import { defineTiles, initTiles, tilesHtml } from './problem-tiles.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** The header: the title (h2), one line of description, and the visual. */
export function headerHtml(p) {
  const visual = p.id === 'dilution' ? `<div class="vial-strip-wrap">${vialStripSvg()}</div>` : `<figure class="visual-ph problem-visual-ph">${visualHtml(p)}</figure>`;
  return `<header class="problem-head">
    <h2 id="problemTitle">${esc(p.title)}</h2>
    <p class="problem-desc">${esc(p.description || p.blurb)}</p>
    ${visual}
  </header>`;
}

/** A titled row: "1 Define" with its subtitle, then the tiles. id: the heading's id (for ?step=). */
export function rowHtml(id, title, subtitle, tiles) {
  return `<section class="tile-row" aria-labelledby="${id}">
    <div class="row-head"><h3 id="${id}">${esc(title)}</h3><span class="row-sub">${esc(subtitle)}</span></div>
    ${tilesHtml(tiles, title)}
  </section>`;
}

/** "1 Define" and "2 Initialize" for a built problem. */
export function rowsHtml() {
  return rowHtml('hDefine', '1 Define', 'what you optimize', defineTiles()) + rowHtml('hInitialize', '2 Initialize', 'how you start', initTiles());
}

/** The whole panel for problem `p`. */
export function panelHtml(p) {
  if (p.status !== 'built') return headerHtml(p);
  return headerHtml(p) + rowsHtml();
}
