// Entry point of lab/dilution-compare.html: up to three runs side by side.
import { createRunStore } from '../runs.js';
import { mountSlots } from '../ui/slots.js';
import { runCampaign } from './campaign.js';
import { DILUTION_LAB } from './config.js';

const $ = (id) => document.getElementById(id);
const store = createRunStore(window.localStorage, DILUTION_LAB.storageKey);

const firstBelow = (ys, t = 2) => ys.findIndex((y) => y < t) + 1 || null;
const meta = (run) => {
  const best = Math.min(...run.ys);
  const f = firstBelow(run.ys);
  return `${run.ys.length} of ${DILUTION_LAB.budget} tests. Best color distance ${best.toFixed(2)}${f ? `, below 2 from test ${f}` : ', never below 2'}.`;
};

function refresh() {
  const n = store.list().length;
  $('compareTab').textContent = n ? `Compare (${n} saved run${n === 1 ? '' : 's'})` : 'Compare';
  $('storeProblem').hidden = !store.problem;
  $('storeProblem').textContent = store.problem || '';
}

mountSlots($('slots'), { store, runNow: (settings) => runCampaign({ ...settings, design: 'fixed' }), meta, onChange: refresh });
refresh();

// For the browser checks.
window.__store = store;
