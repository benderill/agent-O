// The selected problem on problems.html, as HTML strings (no DOM), so the parts can be tested in Node.
import { visualHtml } from './problem-list.js';
import { vialStripSvg } from './vial-strip.js';
import { defineTiles, initTiles, plannedDefineTiles, tilesHtml } from './problem-tiles.js';
import { nextStepHtml } from './step-nav.js';
import { methodFigure } from './method-figure.js';
import { LOG_AXIS_NOTE } from './water-axis.js';
import { getSurrogate } from '../surrogates/index.js';
import { getAcquisition } from '../acquisition/index.js';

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
    <div class="row-head"><h3 id="${id}">${esc(title)}</h3><span class="row-sub">${esc(subtitle)}</span><span class="here-tag" hidden>You are here</span></div>
    ${tilesHtml(tiles, title)}
  </section>`;
}

/** "1 Define" and "2 Initialize" for a built problem. */
export function rowsHtml() {
  return rowHtml('hDefine', '1 Define', 'what you optimize', defineTiles()) + rowHtml('hInitialize', '2 Initialize', 'how you start', initTiles());
}

/** The figure's chips: the lab's default model for this page and EI, by their registry labels, and the test count. */
export function chipsHtml(tests = 0) {
  const chips = [['model', `Model: ${getSurrogate('gp-matern').label}`], ['acq', `Acquisition: ${getAcquisition('ei').label.toLowerCase()}`], ['tests', `Tests so far: ${tests}`]];
  return `<ul class="chips">${chips.map(([k, t]) => `<li class="chip chip-${k}"><span class="chip-key" aria-hidden="true"></span>${esc(t)}</li>`).join('')}</ul>`;
}

/** "Method": the heading, the spoiler checkbox, and the card with the figure (the prior today), chips and note. */
export function methodHtml({ showTruth = false } = {}) {
  return `<section class="method" aria-labelledby="hMethod">
    <div class="row-head method-head"><div><h3 id="hMethod">Method</h3> <span class="row-sub">Build a model by searching the space with an acquisition function</span></div>
      <label class="check"><input type="checkbox" id="spoiler"${showTruth ? ' checked' : ''}> Reveal the true curve (spoiler)</label></div>
    <div class="method-card">
      <div class="method-fig-scroll" id="methodFig" role="region" aria-label="Method figure" tabindex="0">${methodFigure({ showTruth })}</div>
      ${chipsHtml(0)}
      <p class="note">Illustrative. With no tests the model has no data, so it has no preference.</p>
      <p class="note axis-note">${LOG_AXIS_NOTE}</p>
    </div>
  </section>`;
}

/** The steps ?step= can point at: the heading to scroll to and the step number for "Next". */
export const STEP_TARGETS = { define: { id: 'hDefine', n: 1 }, initialize: { id: 'hInitialize', n: 2 } };

/** The sage band for a planned problem: its seven Define tiles, "To come" where nothing is decided. */
export const COLAB_BASE = 'https://colab.research.google.com/github/benderill/agent-O/blob/main/downloads/';

/** A planned problem's "Run it in Colab" section (p.notebook): heading, paragraphs, figures, note, two buttons. */
export function notebookHtml(p) {
  const nb = p.notebook;
  if (!nb) return '';
  const id = `hNotebook-${p.id}`;
  return `<section class="nb-section" aria-labelledby="${id}">
      <h3 id="${id}">${esc(nb.heading)}</h3>
      ${nb.paragraphs.map((t) => `<p>${esc(t)}</p>`).join('')}
      <div class="nb-figures">${nb.figures.map((f) => `<figure><img src="${esc(f.src)}" alt="${esc(f.alt)}" loading="lazy"><figcaption>${esc(f.caption)}</figcaption></figure>`).join('')}</div>
      <p class="nb-note">${esc(nb.note)}</p>
      <div class="nb-actions"><a class="btn primary" href="${COLAB_BASE}${esc(nb.file)}" target="_blank" rel="noopener">Open in Colab<span class="ext" aria-label="(opens in a new tab)">↗</span></a><a class="btn" href="downloads/${esc(nb.file)}" download>Download notebook</a></div>
    </section>`;
}

export function plannedHtml(p) {
  return `<section class="planned-band" aria-labelledby="hPlanned">
    <div class="inner">
      <p class="kicker planned-kicker">A planned problem, selected</p>
      <h3 id="hPlanned">${esc(p.title)} <span class="row-sub">Planned</span></h3>
      ${tilesHtml(plannedDefineTiles(p), '1 Define, planned')}
      ${notebookHtml(p)}
    </div>
  </section>`;
}

/** The bottom: "Open the lab" for a built problem, then the page-end nav every site page has: the next step and
 *  "Back to the main page" (the same markup as design.html, model.html and acquisition.html). */
export function linksHtml(p, step) {
  const n = STEP_TARGETS[step] ? STEP_TARGETS[step].n : 1;
  const lab = p.status === 'built' && p.lab ? `<div class="inner problem-links"><a class="btn primary" href="${p.lab}">Open the lab</a></div>` : '';
  return `${lab}<nav class="page-end" aria-label="Next step">
    <div class="inner">
      <p id="nextStep">${nextStepHtml(n)}</p>
      <p><a href="./">Back to the main page</a></p>
    </div>
  </nav>`;
}

/** The whole panel for problem `p`; step is the ?step= value (or null). */
export function panelHtml(p, step = null) {
  if (p.status !== 'built') return `<div class="inner">${headerHtml(p)}</div>${plannedHtml(p)}${linksHtml(p, step)}`;
  return `<div class="inner">${headerHtml(p)}${rowsHtml()}${methodHtml()}</div>${linksHtml(p, step)}`;
}
