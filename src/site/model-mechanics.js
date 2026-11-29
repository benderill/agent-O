// model.html, section 2: the flowchart, the code window and the printed numbers, redrawn on every change of the
// tests, ℓ, kernel, noise and x* (the sandbox's onChange).
import { onChange, state, render, undoLast } from './model-page.js';
import { flowchartSvg, codeHtml, printedBlock, alignedLayout, evenLayout } from './model-flow.js';

const $ = (id) => document.getElementById(id);

/** The latest test the student added, while it is still in the list: { ml, n, y }. */
function latestAdded(tests) {
  const a = state.lastAdded;
  if (!a || a.n > tests.length || tests[a.n - 1].ml !== a.ml || tests[a.n - 1].kind !== 'added') return null;
  return { ml: a.ml, n: a.n, y: tests[a.n - 1].y };
}

function draw(s, c) {
  const latest = latestAdded(c.tests);
  $('mechLead').textContent = latest
    ? `You clicked at ${latest.ml.toFixed(1)} ml, which is test ${latest.n}. The model runs the same seven steps again, in this order: equations on the left, the code that does them on the right. Drag x* to see its numbers change.`
    : 'Add a test and the seven steps run again.';
  $('codeText').innerHTML = codeHtml({ lengthscale: s.lengthscale, noiseSd: s.noiseSd });
  $('printedText').textContent = printedBlock({ ml: c.tests.map((t) => t.ml), y: c.tests.map((t) => t.y), xStarMl: s.xStar, lengthscale: s.lengthscale, noiseSd: s.noiseSd, kernel: s.kernel }).text;
  $('flowFig').innerHTML = flowchartSvg({ newTest: latest, xStar: s.xStar, mu: c.stats ? c.stats.mu : null, sd: c.stats ? c.stats.sd : null, layout: measureLayout() });
  $('undoLast').disabled = !s.prev;
}

/**
 * Side by side (two columns), each box sits level with the start of its code block and the flowchart is as tall as
 * the code column; stacked, the boxes are spread evenly.
 */
function measureLayout() {
  const cols = getComputedStyle(document.querySelector('.mech-cols')).gridTemplateColumns.split(' ').length;
  if (cols < 2) return evenLayout();
  const win = document.querySelector('.code-window').getBoundingClientRect();
  const tops = [...document.querySelectorAll('#codeText .code-comment')].map((el) => el.getBoundingClientRect().top - win.top);
  const codeCol = document.querySelector('.mech-code').getBoundingClientRect().height;
  const below = [...document.querySelectorAll('.mech-flow > :not(#flowFig)')].reduce((t, el) => t + el.getBoundingClientRect().height + 8, 0);
  return alignedLayout(tops, Math.max(codeCol - below, 0));
}

onChange(draw);
let resizeTimer = 0;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(render, 150); });
$('undoLast').addEventListener('click', undoLast);
render();
