// Turns lab engine events into terminal lines in the formats of docs/lab-spec.md.
// Volumes moved and x values have 3 decimals; reservoir levels 1 decimal. Reservoir levels appear only on
// aspirate and refill lines. Points are arrays: one input prints as "2.000 ml", several as "(2.000, 0.500)".
// formatEvent(name, data) returns [{ tag, text, line }]; `line` is the padded text the terminal shows.

import { numberWord } from './engine.js';

const f3 = (v) => v.toFixed(3);
const ml1 = (v) => v.toFixed(1);
const n2 = (v) => v.toFixed(2);
const sci = (v) => v.toExponential(0).replace('e+', 'e'); // 1e-4
const num = (v) => String(Number(v.toPrecision(6)));

/** A point with its unit when there is one input: "9.310 ml"; several inputs: "(1.000, 2.000)". */
const pt = (x, units = []) => (x.length === 1 ? `${f3(x[0])}${units[0] ? ` ${units[0]}` : ''}` : `(${x.map(f3).join(', ')})`);
/** A point without units, as in tell(x=...). */
const bare = (x) => (x.length === 1 ? f3(x[0]) : `(${x.map(f3).join(', ')})`);
const list = (kinds) => kinds.join(' and ');
/** " (trip 1 of 2)" when a transfer takes several pipette trips, nothing otherwise. */
const trip = (d) => (d.trips > 1 ? ` (trip ${d.trip} of ${d.trips})` : '');

const FORMATS = {
  'start-point': (d) => {
    const note = d.i === 1 && d.seed != null ? ` (${d.sameStart ? 'fixed start' : 'seeded start'}, seed ${d.seed})` : '';
    return [['bo', `start point ${d.i} of ${d.of}: x=${pt(d.x, d.units)}${note}`]];
  },
  random: (d) => [['bo', `random x=${pt(d.x, d.units)}${d.believer ? ' (believer)' : ''}`]],
  // Told about the noise: noise=<sd>; otherwise the readings are treated as exact: jitter=1e-4.
  fit: (d) => [['bo', `fit GP(kernel=${d.kernel}, lengthscale=${n2(d.lengthscale)}, ${d.noise > 0 ? `noise=${num(d.noise)}` : `jitter=${sci(d.jitter)}`}) on n=${d.n}`]],
  acq: (d) => [['bo', `acq=${d.label} best_f=${n2(d.best)} argmax x=${pt(d.x, d.units)} value=${d.value.toFixed(3)}${d.believer ? ' (believer)' : ''}`]],
  // N5: a round of tests chosen together.
  round: (d) => {
    const what = d.proposals && d.starts ? `${d.starts} starting test${d.starts === 1 ? '' : 's'} and proposing ${d.proposals}` : d.proposals ? `proposing ${d.proposals} test${d.proposals === 1 ? '' : 's'}` : `${d.starts} starting test${d.starts === 1 ? '' : 's'}`;
    return [['bo', `round ${d.round} of ${d.of}: ${what}`]];
  },
  'round-done': (d) => [['bo', `round ${d.round} done: the model learns from its ${d.tests} test${d.tests === 1 ? '' : 's'} now`]],
  bound: (d) => {
    const where = d.dims > 1 ? `${d.side} bound of ${d.name}` : `${d.side} bound`;
    return [['bo', `proposal at ${where} (${num(d.value)}${d.unit ? ` ${d.unit}` : ''}): ${d.acquisitionLabel.toLowerCase()} is highest in the unexplored region`]];
  },
  aspirate: (d) => [['bench', `aspirate(${d.liquid}, ${f3(d.ml)} ml) -> vial ${d.vial} | ${d.liquid} ${ml1(d.level)} ml${trip(d)}`]],
  dispense: (d) => [['bench', `dispense(${d.liquid}, ${f3(d.ml)} ml) -> vial ${d.vial}${trip(d)}`]],
  camera: (d) => {
    const t = (v) => `(${v.map((c) => c.toFixed(1)).join(', ')})`;
    // With noise the camera reports the measured distance (the true one is not shown).
    if (d.measured != null) return [['camera', `Lab=${t(d.lab)} target=${t(d.target)} dE76=${n2(d.measured)} (measured, noise sd ${num(d.noise)})`]];
    return [['camera', `Lab=${t(d.lab)} target=${t(d.target)} dE76=${n2(d.dE)}`]];
  },
  tell: (d) => [['bo', `tell(x=${bare(d.x)}, y=${n2(d.y)}) best=${n2(d.best)} remaining=${d.remaining}`]],
  short: (d) => {
    // One test: "needs 1.000 ml". The starting tests as one proposal: "the four starting tests need 50.000 ml".
    const who = d.proposal && d.proposal.kind === 'start' ? `the ${numberWord(d.proposal.count)} starting tests need` : 'needs';
    return [
      ...d.short.map((k) => ['bench', `${k} reservoir has ${ml1(d.have[k])} ml, ${who} ${f3(d.need[k])} ml`]),
      ['bench', `paused: add ${list(d.short)} to continue`],
    ];
  },
  added: (d) => [['you', `added ${d.kind}, reservoir now ${ml1(d.level)} ml`]],
  cancelled: (d) => [['you', `run cancelled after ${d.tests} test${d.tests === 1 ? '' : 's'}`]],
  paused: () => [['you', 'paused']],
  resumed: () => [['you', 'resumed']],
  notice: (d) => [['you', d.message]],
  emptied: (d) => [['you', `emptied the vials, ${d.free} free`]],
  reuse: (d) => {
    const ws = d.points.map((p) => pt(p.x, d.units)).join(', ');
    return [['reuse', `${d.count} test${d.count === 1 ? '' : 's'} from run ${d.run ?? '?'}, already measured: ${ws}; no starting design (seed ${d.seed})`]];
  },
  started: (d) => {
    const s = d.settings;
    const acq = s.surrogate === 'random' ? '' : `, acq=${s.acquisition.toUpperCase()}(${Object.entries(s.params).map(([k, v]) => `${k}=${v}`).join(', ')})`;
    const starts = !d.initX.length ? `none (reusing ${d.reused} test${d.reused === 1 ? '' : 's'})` : d.initX.length && d.initX[0].length === 1 ? `${d.initX.map((x) => f3(x[0])).join(' ')}${d.units[0] ? ` ${d.units[0]}` : ''}` : d.initX.map((x) => bare(x)).join(' ');
    const lines = [['you', `start run: surrogate=${s.surrogate}${acq}, starts=${starts}`]];
    if (d.setup) lines.push(['you', `setup: ${d.setup}`]);
    if (s.noise > 0) lines.push(['you', `noise: each reading gets Gaussian noise with sd ${num(s.noise)}, from a stream seeded by the run (seed ${d.seed}); the model is ${s.noiseTold === false ? 'not told (it treats readings as exact)' : 'told'}`]);
    return lines;
  },
  done: (d) => {
    const used = Object.entries(d.used).map(([k, v]) => `${k} ${ml1(v)} ml`).join(', ');
    return [['bo', `done: best=${n2(d.best)} after ${d.ys.length} tests${used ? `, used ${used}` : ''}`]];
  },
};

export const LOG_EVENTS = Object.keys(FORMATS);

export function formatEvent(name, data) {
  const f = FORMATS[name];
  if (!f) return [];
  return f(data).map(([tag, text]) => ({ tag, text, line: `${`[${tag}]`.padEnd(9)}${text}` }));
}

/** Subscribes to every event the formatter knows and calls onLine for each line. Returns an unsubscribe function. */
export function attachLog(lab, onLine) {
  const offs = LOG_EVENTS.map((ev) => lab.on(ev, (d) => formatEvent(ev, d).forEach(onLine)));
  return () => offs.forEach((off) => off());
}
