// The problem tabs on problems.html: a horizontal tablist, one tab per problem in PROBLEMS (src/site/site.js).
// Arrow keys move between tabs (and select, as automatic activation), Home and End jump to the ends. The selected
// problem is kept in ?problem= (problemFromQuery from src/site/problem-list.js).
import { PROBLEMS } from './site.js';
import { STATUS_LABEL } from './problem-list.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** "1 input · Built", "10 inputs · Notebook". */
export const tabMeta = (p) => `${p.inputs} input${p.inputs === 1 ? '' : 's'} · ${STATUS_LABEL[p.status]}`;

/** The tablist's HTML; `selected` is a problem id. */
export function tabsHtml(selected, problems = PROBLEMS) {
  const tabs = problems.map((p) => {
    const on = p.id === selected;
    return `<button type="button" role="tab" class="problem-tab" id="tab-${p.id}" data-id="${p.id}" aria-selected="${on}" aria-controls="problemPanel" tabindex="${on ? 0 : -1}"><span class="t-title">${esc(p.title)}</span><span class="t-meta">${tabMeta(p)}</span></button>`;
  });
  return `<div role="tablist" aria-label="Problems" class="problem-tablist">${tabs.join('')}</div>`;
}

/** The index a key moves to from `i` among `n` tabs, or null for other keys. */
export function keyTarget(key, i, n) {
  const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: n - 1 }[key];
  return to === undefined ? null : (to + n) % n;
}

/** Mounts the tabs in `root`; onSelect(id) runs on every change. Returns { select(id) }. */
export function mountTabs(root, selected, onSelect, problems = PROBLEMS) {
  root.innerHTML = tabsHtml(selected, problems);
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  function select(id, focus = false) {
    for (const t of tabs) {
      const on = t.dataset.id === id;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
      if (on) t.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
    onSelect(id);
  }
  for (const t of tabs) {
    t.addEventListener('click', () => select(t.dataset.id));
    t.addEventListener('keydown', (e) => {
      const to = keyTarget(e.key, tabs.indexOf(t), tabs.length);
      if (to === null) return;
      e.preventDefault();
      select(tabs[to].dataset.id, true);
    });
  }
  return { select };
}
