// problems.html (steps 1 and 2): the problem tabs and the selected problem's panel. The selection is kept in
// ?problem= (default: the dilution problem).
import { PROBLEMS } from './site.js';
import { problemFromQuery } from './problem-list.js';
import { mountTabs } from './problem-tabs.js';
import { panelHtml } from './problem-panel.js';

const panel = document.getElementById('problemPanel');

function show(id) {
  const p = PROBLEMS.find((x) => x.id === id);
  panel.setAttribute('aria-labelledby', `tab-${id}`);
  panel.innerHTML = panelHtml(p);
  const q = new URLSearchParams(location.search);
  q.set('problem', id);
  history.replaceState(null, '', `?${q}`);
}

const selected = problemFromQuery(location.search);
window.__tabs = mountTabs(document.getElementById('problemTabs'), selected, show);
show(selected);
