// "Next: <next step>" at the end of the site pages. A step whose page is not ready is named without a link;
// steps 6 to 8 are text only.
import { STEPS, LOOP_STEPS } from './site.js';

/** HTML for the step after step n (1 to 5). */
export function nextStepHtml(n) {
  const next = STEPS.find((s) => s.n === n + 1);
  if (next) return next.ready ? `Next: <a href="${next.href}">${next.n} ${next.title}</a>` : `Next: ${next.n} ${next.title} (page coming soon)`;
  const loop = LOOP_STEPS.find((s) => s.n === n + 1);
  return `Next: ${loop.n} ${loop.title}, in the lab: the robot runs the tests.`;
}
