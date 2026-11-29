// The selected problem on problems.html, as HTML strings (no DOM), so the parts can be tested in Node.
import { visualHtml } from './problem-list.js';
import { vialStripSvg } from './vial-strip.js';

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

/** The whole panel for problem `p`. */
export function panelHtml(p) {
  return headerHtml(p);
}
