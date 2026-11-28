// Readouts under the scene: what the robot is doing (visible, updated at every action), a polite live region with
// test-level news only (so screen readers are not flooded), progress dots, mixed and target swatches, color
// distance and best so far. Generic: colors come from the problem's optional `visual` hook.
const f1 = (v) => v.toFixed(1);
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/** options.actionStatus: say each aspirate, dispense and camera reading (when no scene describes the actions). */
export function mountReadouts(lab, el, { actionStatus = true } = {}) {
  const { status, live, dots, testOf, mixSw, targetSw, dE, best, bestLabel, pick, pickWrap } = el;
  const budget = lab.config.budget;
  const visual = lab.problem.visual;
  const unit = lab.problem.inputs[0].unit || '';
  const pt = (x) => (x.length === 1 ? `${f1(x[0])}${unit ? ` ${unit}` : ''}` : `(${x.map(f1).join(', ')})`);
  let current = null; // the test being made, 1-based
  if (visual) targetSw.style.background = visual.targetColor;
  targetSw.setAttribute('aria-label', 'Target color');

  dots.innerHTML = Array.from({ length: budget }, () => '<li></li>').join('');
  const say = (text, news = false) => {
    status.textContent = text;
    if (news) live.textContent = text;
  };

  function render() {
    const h = lab.optimizer ? lab.optimizer.history : [];
    [...dots.children].forEach((li, i) => (li.dataset.s = i < h.length ? 'done' : i + 1 === current ? 'current' : ''));
    dots.setAttribute('aria-label', `Progress: ${h.length} of ${budget} tests done`);
    const last = h[h.length - 1];
    dE.textContent = last ? f1(last.y) : '-';
    best.textContent = lab.optimizer && lab.optimizer.best ? f1(lab.optimizer.best.y) : '-';
    // Under noise: "Best seen" (lowest reading) next to "Model's pick" (where the model mean is lowest).
    const noisy = lab.settings.noise > 0 || (lab.optimizer && lab.optimizer.incumbentRule === 'mean');
    if (bestLabel) bestLabel.textContent = noisy ? 'Best seen' : 'Best so far';
    if (pick) {
      pickWrap.hidden = !noisy;
      const p = noisy && lab.optimizer && !lab.optimizer.surrogate.random ? lab.optimizer.modelPick() : null;
      pick.textContent = p ? `${pt(p.x)}, ${f1(p.mean)} ± ${f1(2 * p.sd)}` : '-';
    }
    mixSw.style.background = last && visual ? visual.colorOf(last.x) : '';
    mixSw.setAttribute('aria-label', last ? `Mixed color of test ${last.iter}` : 'No mix yet');
    testOf.textContent = lab.state === 'done' || (lab.state === 'idle' && h.length === budget) ? `Finished, ${budget} of ${budget}`
      : current ? `Test ${current} of ${budget}` : 'No run yet';
  }

  const choose = (d) => {
    current = lab.optimizer.history.length + 1;
    say(`Test ${current}: ${d.i ? `starting point ${d.i} of ${d.of}` : d.random ? 'random pick' : 'the optimizer chose'} ${pt(d.x)}`, true);
    render();
  };
  // In a round (N5) the proposals are announced together when it starts; each test is then named by 'round-test'.
  lab.on('start-point', (d) => !lab.round || (lab.settings.batch || 1) === 1 ? choose(d) : null);
  lab.on('acq', (d) => (d.round ? null : choose(d)));
  lab.on('random', (d) => (d.round ? null : choose({ x: d.x, random: true })));
  lab.on('round-test', (d) => {
    current = d.test;
    const what = d.kind === 'start' ? 'starting point' : d.believer ? 'chosen with the round (believer)' : 'the optimizer chose';
    say(`Test ${d.test} (round ${d.round}, ${d.index} of ${d.size}): ${what} ${pt(d.x)}`, true);
    render();
  });
  if (actionStatus) {
    lab.on('aspirate', (d) => say(`Taking ${f1(d.ml)} ml of ${d.liquid}`));
    lab.on('dispense', (d) => say(`Adding ${f1(d.ml)} ml of ${d.liquid} to vial ${d.vial}`));
    lab.on('camera', (d) => say(`Camera comparing the target vial with vial ${d.vial}`));
  }
  lab.on('tell', (d) => {
    say(`Test ${d.test} done: color distance ${f1(d.y)}, best so far ${f1(d.best)}`, true);
    render();
  });
  lab.on('short', (d) => say(`Waiting for supplies. ${d.message}`, true));
  lab.on('added', (d) => say(`${cap(d.kind)} refilled to ${f1(d.level)} ml.`, true));
  lab.on('supplied', (d) => say(`Supplies are enough. Test ${d.test} starts.`, true));
  lab.on('paused', () => say('Paused.', true));
  lab.on('resumed', () => say('Running.', true));
  lab.on('notice', (d) => say(d.message, true));
  lab.on('emptied', () => say('Vials emptied. The bench is ready for a new run.', true));
  lab.on('started', () => {
    current = null;
    say('Run started.', true);
    render();
  });
  lab.on('cancelled', (d) => {
    current = null;
    say(`Run cancelled after ${d.tests} test${d.tests === 1 ? '' : 's'}. Choose settings and start again.`, true);
    render();
  });
  lab.on('done', (d) => {
    current = null;
    const i = d.ys.indexOf(d.best);
    if (d.modelPick) say(`Run finished. Model's pick: ${pt(d.modelPick.x)}, predicted color distance ${f1(d.modelPick.mean)} ± ${f1(2 * d.modelPick.sd)}. Best seen: ${f1(d.best)} at test ${i + 1}. With noise the model's pick is the answer; the lowest reading may be luck.`, true);
    else say(`Run finished. Best color distance ${f1(d.best)} at test ${i + 1} (${pt(d.xs[i])}).`, true);
    render();
  });
  render();
  return { render };
}
