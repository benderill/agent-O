// Draws the dilution lab's Surrogate and Acquisition plots from the engine's optimizer after every test and when
// the next proposal is known. The target position stays hidden until the run is done or "Show the answer" is on.
import { surrogateSvg, acquisitionSvg, waterToU, uToWater } from './plots.js';

const GRID = Array.from({ length: 121 }, (_, i) => i / 120);
const f1 = (v) => v.toFixed(1);

export function mountPlots(lab, { surPlot, acqPlot, acqSection, showAnswer }) {
  const target = lab.problem.optimum.x[0];
  let next = null; // the next test's water, when known

  function draw() {
    const opt = lab.optimizer;
    // The run's own surrogate once a run exists; the selected one before that.
    const random = opt ? Boolean(opt.surrogate.random) : lab.settings.surrogate === 'random';
    acqSection.hidden = random;
    const h = opt ? opt.history : [];
    const a = opt && !random && h.length >= 2 ? opt.analyze(GRID.map((u) => [u])) : null;
    const done = lab.state === 'done' || (lab.state === 'idle' && h.length === lab.config.budget);
    const showTarget = showAnswer.checked || done;
    // The drawn run's water range; before any run, the next run's (it follows the equipment and the search range).
    const input = (opt ? opt.problem : lab.problem).inputs[0];
    const pick = a && opt.incumbentRule === 'mean' ? opt.modelPick() : null;
    const nextU = next != null && !done ? waterToU(next, input) : null;
    const inRange = target >= input.min && target <= input.max;
    surPlot.innerHTML = surrogateSvg({
      us: GRID,
      mean: a && a.mean,
      std: a && a.std,
      random,
      // Reused tests (N3.2) are drawn hollow and labelled R; they are the model's data but not tests of this run.
      points: [...(opt ? opt.prior : []).map((r) => ({ u: r.u[0], y: r.y, n: 'R', water: r.x[0], reused: true })), ...h.map((r) => ({ u: r.u[0], y: r.y, n: r.iter, water: r.x[0] }))],
      nextU,
      targetU: showTarget && inRange ? waterToU(target, input) : null,
      // The true (noise-free) color distance over the range, so the model can be compared with the truth.
      truth: showTarget ? GRID.map((u) => lab.problem.evaluate([uToWater(u, input)])) : null,
      input,
      objective: 'Color distance',
      // Under noise, the model's pick (where the mean is lowest); with the answer shown, its true value too.
      pick: pick && { u: pick.u[0], mean: pick.mean, sd: pick.sd, truth: showTarget ? lab.problem.evaluate(pick.x) : null },
    });
    const nInit = opt ? opt.nInit : lab.config.startPoints.length;
    // N5: in the middle of a round the model waits for the round's last test before it learns or picks again.
    const r = lab.round;
    const midRound = r && (lab.settings.batch || 1) > 1 && r.done > 0 && r.done < r.size && !done && ['running', 'paused', 'waiting'].includes(lab.state);
    const picking = a && h.length >= nInit && !done && !midRound;
    acqPlot.innerHTML = acquisitionSvg({
      us: GRID,
      score: picking ? a.score : null,
      nextU,
      nextWater: next,
      input,
      note: midRound ? `Waiting for the round to finish (test ${r.done + 1} of ${r.size}). The model learns when all ${r.size} are measured.` : !opt ? 'Start a run to see where the optimizer wants to test.' : done ? 'The run is finished.' : nInit === 0 ? 'The model needs two data points before it can pick; this test is random.' : `Tests 1 to ${nInit} are the starting design. This takes over at test ${nInit + 1}.`,
    });
    const best = opt && opt.best;
    surPlot.setAttribute('aria-label', !h.length ? 'Surrogate model: no tests yet'
      : `Surrogate model after ${h.length} test${h.length === 1 ? '' : 's'}${a ? `, lowest predicted color distance near ${f1(uToWater(GRID[a.mean.indexOf(Math.min(...a.mean))], input))} ml` : ''}. Best measured: ${f1(best.y)} at ${f1(best.x[0])} ml.${nextU != null ? ` Next test at ${f1(next)} ml.` : ''}${pick ? ` Model's pick ${f1(pick.x[0])} ml, predicted ${f1(pick.mean)}.` : ''}${showTarget ? ` Target at ${target} ml.` : ''}`);
    acqPlot.setAttribute('aria-label', midRound ? `Acquisition function: waiting for the round to finish (test ${r.done + 1} of ${r.size}).` : picking && next != null ? `Acquisition function: highest score at ${f1(next)} ml, the next test.` : 'Acquisition function: not in use yet.');
  }

  const setNext = (d) => {
    next = d.x[0];
    draw();
  };
  // In a round (N5) the proposals come together at its start; 'round-test' names each test as it begins.
  const single = (d) => !d.round && !(lab.settings.batch > 1);
  lab.on('start-point', (d) => single(d) && setNext(d));
  lab.on('random', (d) => single(d) && setNext(d));
  lab.on('acq', (d) => single(d) && setNext(d));
  lab.on('round-test', setNext);
  lab.on('round-done', () => draw());
  lab.on('tell', () => {
    next = null;
    draw();
  });
  for (const ev of ['started', 'cancelled', 'done']) lab.on(ev, () => {
    next = null;
    draw();
  });
  showAnswer.addEventListener('change', draw);
  return { draw };
}
