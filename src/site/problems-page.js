// problems.html (steps 1 and 2): the problem tabs and the selected problem's panel. The selection is kept in
// ?problem= (default: the dilution problem).
import { PROBLEMS } from './site.js';
import { problemFromQuery } from './problem-list.js';
import { mountTabs } from './problem-tabs.js';
import { panelHtml, STEP_TARGETS } from './problem-panel.js';
import { methodFigure } from './method-figure.js';

const panel = document.getElementById('problemPanel');
const step = new URLSearchParams(location.search).get('step');
let first = true;

function show(id) {
  const p = PROBLEMS.find((x) => x.id === id);
  panel.setAttribute('aria-labelledby', `tab-${id}`);
  panel.innerHTML = panelHtml(p, step);
  const spoiler = panel.querySelector('#spoiler');
  if (spoiler) spoiler.addEventListener('change', () => (panel.querySelector('#methodFig').innerHTML = methodFigure({ showTruth: spoiler.checked })));
  const q = new URLSearchParams(location.search);
  q.set('problem', id);
  history.replaceState(null, '', `?${q}`);
  markStep(first);
  first = false;
}

/** ?step=define or ?step=initialize: highlight that row's heading (and scroll to it on the first load). */
function markStep(scroll) {
  const t = STEP_TARGETS[step];
  const h = t && document.getElementById(t.id);
  if (!h) return;
  const head = h.closest('.row-head');
  head.classList.add('here');
  head.querySelector('.here-tag').hidden = false;
  if (scroll) h.scrollIntoView({ block: 'start' });
}

const selected = problemFromQuery(location.search);
window.__tabs = mountTabs(document.getElementById('problemTabs'), selected, show);
show(selected);
