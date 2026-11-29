// problems.html: the step band from ?step=, the problem list (choose) and its visual, and the Next line.
import { mountProblemList } from './problem-list.js';
import { nextStepHtml } from './step-nav.js';

export const STEP_BANDS = {
  define: { n: 1, text: 'Step 1: Define. Choose the process you want to improve, its inputs, bounds and budget.', placeholder: 'This band will say what each problem lets you set, and why the bounds and the budget matter.' },
  initialize: { n: 2, text: 'Step 2: Initialize. Choose how the first experiments are picked.', placeholder: 'This band will compare a fixed starting design, random picks and Latin hypercube sampling.' },
};

const step = new URLSearchParams(location.search).get('step');
const band = STEP_BANDS[step];
if (band) {
  document.getElementById('stepText').textContent = band.text;
  document.getElementById('stepPlaceholder').textContent = band.placeholder;
  document.getElementById('stepBand').hidden = false;
}
document.getElementById('nextStep').innerHTML = nextStepHtml(band ? band.n : 1);
window.__problems = mountProblemList(document.getElementById('problemList'), document.getElementById('visual'), { mode: 'select' });
