// The problem list shared by the Problems page (choose: buttons) and the Design page (open: links to built labs).
// Data from PROBLEMS in src/site/site.js. The right column shows a placeholder for the problem's visual.
//
//   mode 'select' (problems.html): a list of buttons; the current one has aria-current="true". Click, Enter, Space or
//     the arrow keys (Up/Down, Home/End) select; the selection is kept in the URL as ?problem=<id>.
//   mode 'open' (design.html): a built problem is a link to its lab; a notebook problem is a link to its section on
//     problems.html (?problem=<id>). The visual follows hover and focus.
import { PROBLEMS } from './site.js';

/** What a built problem's visual will show (the placeholder's second line). Notebook problems have none. */
export const VISUALS = {
  dilution: 'It will show the color distance against the water volume.',
};

/** Status words: 'built' or 'notebook'. */
export const STATUS_LABEL = { built: 'Built', notebook: 'Notebook' };

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const inputs = (n) => `${n} input${n === 1 ? '' : 's'}`;
const badge = (p) => `<span class="badge ${p.status}">${STATUS_LABEL[p.status]}</span>`;
const body = (p) => `<span class="p-head"><span class="p-title">${esc(p.title)}</span>${badge(p)}</span><span class="p-meta">${inputs(p.inputs)}</span><span class="p-blurb">${esc(p.blurb)}</span>`;

/** The list's HTML. mode 'select' or 'open'; selected: the current problem's id. */
export function listHtml(mode, selected, problems = PROBLEMS) {
  const items = problems.map((p) => {
    if (mode === 'select') return `<li><button type="button" class="problem-item" data-id="${p.id}" aria-current="${p.id === selected}">${body(p)}</button></li>`;
    if (p.status === 'built' && p.lab) return `<li><a class="problem-item" data-id="${p.id}" href="${p.lab}">${body(p)}</a></li>`;
    return `<li><a class="problem-item" data-id="${p.id}" href="problems.html?problem=${p.id}">${body(p)}</a></li>`;
  });
  return `<ul class="problem-list">${items.join('')}</ul>`;
}

/** The visual box for a problem (fixed 16:10): a placeholder for a built problem; a notebook problem's title and blurb. */
export function visualHtml(p) {
  if (p.status === 'notebook') return `<p class="ph-title">${esc(p.title)}</p><p class="ph-line">A Colab notebook. ${esc(p.blurb)}</p>`;
  return `<p class="ph-title">Visual placeholder: ${esc(p.title)}</p><p class="ph-line">${esc(VISUALS[p.id] || '')}</p>`;
}

/** Valid problem id from a query string, else the first problem's. */
export function problemFromQuery(search, problems = PROBLEMS) {
  const id = new URLSearchParams(search).get('problem');
  return (problems.find((p) => p.id === id) || problems[0]).id;
}

/**
 * Mounts the list into `listRoot` and the visual into `visualRoot`. Returns { select(id), get selected }.
 */
export function mountProblemList(listRoot, visualRoot, { mode = 'select', problems = PROBLEMS } = {}) {
  let selected = mode === 'select' ? problemFromQuery(location.search, problems) : problems[0].id;
  listRoot.innerHTML = listHtml(mode, selected, problems);
  const items = [...listRoot.querySelectorAll('.problem-item')];
  const byId = (id) => problems.find((p) => p.id === id);
  const show = (id) => {
    visualRoot.innerHTML = visualHtml(byId(id));
    visualRoot.dataset.problem = id;
  };

  function select(id, { focus = false } = {}) {
    selected = id;
    for (const el of items) el.setAttribute('aria-current', String(el.dataset.id === id));
    show(id);
    if (mode === 'select') {
      const q = new URLSearchParams(location.search);
      q.set('problem', id);
      history.replaceState(null, '', `?${q}`);
    }
    if (focus) items.find((el) => el.dataset.id === id).focus();
  }

  if (mode === 'select') {
    for (const el of items) {
      el.addEventListener('click', () => select(el.dataset.id));
      el.addEventListener('keydown', (e) => {
        const i = items.indexOf(el);
        const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: items.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        select(items[(to + items.length) % items.length].dataset.id, { focus: true });
      });
    }
  } else {
    for (const el of items) {
      el.addEventListener('mouseenter', () => show(el.dataset.id));
      el.addEventListener('focus', () => show(el.dataset.id));
    }
  }
  show(selected);
  return { select, get selected() { return selected; } };
}
