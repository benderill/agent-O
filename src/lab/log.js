// Turns lab engine events into terminal lines in the formats of docs/lab-spec.md.
// Volumes moved and x values have 3 decimals; reservoir levels 1 decimal (see docs/open-issues.md, Lab, question 4).
// formatEvent(name, data) returns [{ tag, text, line }]; `line` is the padded text the terminal shows.

const ml3 = (v) => v.toFixed(3);
const ml1 = (v) => v.toFixed(1);
const n2 = (v) => v.toFixed(2);
const sci = (v) => v.toExponential(0).replace('e+', 'e'); // 1e-4

const FORMATS = {
  'start-point': (d) => [['bo', `start point ${d.i} of ${d.of}: x=${ml3(d.x)} ml`]],
  random: (d) => [['bo', `random x=${ml3(d.x)} ml`]],
  fit: (d) => [['bo', `fit GP(kernel=${d.kernel}, lengthscale=${n2(d.lengthscale)}, jitter=${sci(d.jitter)}) on n=${d.n}`]],
  acq: (d) => [['bo', `acq=${d.label} best_f=${n2(d.best)} argmax x=${ml3(d.x)} ml value=${d.value.toFixed(3)}`]],
  aspirate: (d) => [['bench', `aspirate(${d.liquid}, ${ml3(d.ml)} ml) -> vial ${d.vial} | ${d.liquid} ${ml1(d.level)} ml`]],
  dispense: (d) => [['bench', `dispense(${d.liquid}, ${ml3(d.ml)} ml) -> vial ${d.vial} | ${d.liquid} ${ml1(d.level)} ml`]],
  camera: (d) => {
    const t = (v) => `(${v.map((c) => c.toFixed(1)).join(', ')})`;
    return [['camera', `Lab=${t(d.lab)} target=${t(d.target)} dE76=${n2(d.dE)}`]];
  },
  tell: (d) => [['bo', `tell(x=${ml3(d.x)}, y=${n2(d.y)}) best=${n2(d.best)} remaining=${d.remaining}`]],
  short: (d) => [
    ['bench', `${d.short} reservoir has ${ml1(d.have)} ml, needs ${ml3(d.need)} ml`],
    ['bench', `paused: add ${d.short} to continue`],
  ],
  added: (d) => [['you', `added ${d.kind}, reservoir now ${ml1(d.level)} ml`]],
  cancelled: (d) => [['you', `run cancelled after ${d.tests} test${d.tests === 1 ? '' : 's'}`]],
  paused: () => [['you', 'paused']],
  resumed: () => [['you', 'resumed']],
  notice: (d) => [['you', d.message]],
  emptied: (d) => [['you', `emptied the vials, ${d.free} free`]],
  started: (d) => {
    const s = d.settings;
    const acq = s.surrogate === 'random' ? '' : `, acq=${s.acquisition.toUpperCase()}(${Object.entries(s.params).map(([k, v]) => `${k}=${v}`).join(', ')})`;
    return [['you', `start run: surrogate=${s.surrogate}${acq}, starts=${d.initX.map(ml3).join(' ')} ml`]];
  },
  done: (d) => [['bo', `done: best=${n2(d.best)} after ${d.ys.length} tests, dye ${ml1(d.dyeUsed)} ml, water ${ml1(d.waterUsed)} ml`]],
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
