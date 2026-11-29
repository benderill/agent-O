// design.html: the problem list (built problems open their lab) and the visual, which follows hover and focus.
import { mountProblemList } from './problem-list.js';
import { nextStepHtml } from './step-nav.js';

document.getElementById('nextStep').innerHTML = nextStepHtml(5);
window.__problems = mountProblemList(document.getElementById('problemList'), document.getElementById('visual'), { mode: 'open' });
