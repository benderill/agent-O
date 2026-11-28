// Comparison statistics for saved runs (generic: a run has slot, settings, ys and, for one input, waters).
import { numberWord } from './engine.js';
import { planRounds } from './rounds.js';

/** A run's tests per round (1 for records before N5) and its rounds. */
export const batchOf = (r) => (r.settings && r.settings.batch > 1 ? r.settings.batch : 1);
export const roundsOf = (r) => planRounds(r.ys.length, batchOf(r));

export const THRESHOLD = 2; // color distance below which two colors are hard to tell apart

/** Best value so far after each test. */
export const bestSoFar = (ys) => ys.reduce((out, y) => [...out, Math.min(y, out.length ? out[out.length - 1] : Infinity)], []);

/** The first test (1-based) whose value is below the threshold, or null for never. */
export function firstBelow(ys, threshold = THRESHOLD) {
  const i = ys.findIndex((y) => y < threshold);
  return i < 0 ? null : i + 1;
}

/** Whether all runs share their first n tests (the starting design). */
export function sharedStart(runs, n, key = (r) => r.waters) {
  if (runs.length < 2) return runs.length === 1;
  const first = key(runs[0]).slice(0, n);
  return runs.every((r) => key(r).slice(0, n).every((v, i) => Math.abs(v - first[i]) < 1e-9));
}

/** The per-test median of several best-so-far curves (all the same length). */
export function medianCurve(curves) {
  return curves[0].map((_, i) => {
    const v = curves.map((c) => c[i]).sort((a, b) => a - b);
    const m = v.length >> 1;
    return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
  });
}

const names = (rs) => {
  const n = rs.map((r) => `Run ${r.slot}`);
  return n.length < 3 ? n.join(' and ') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`;
};

/**
 * One or two sentences from the data, for example: "Run A got below 2 at test 5, Run B at test 7, and Run C never.
 * All three started from the same four tests." Empty for fewer than two runs.
 * runs: [{ slot, ys, reused? }] in slot order. shared: whether they share the starting tests; nStart: how many.
 * A run with reused tests (reused.ys) counts only its new tests; the second sentence then says which runs reused
 * how many, instead of comparing the starting tests.
 */
export function takeaway(runs, opts = {}) {
  const text = baseTakeaway(runs, opts);
  // N5: when any run worked in rounds, say how many rounds each needed.
  if (!text || !runs.some((r) => batchOf(r) > 1)) return text;
  const each = runs.map((r) => {
    const rs = roundsOf(r);
    return batchOf(r) > 1 ? `Run ${r.slot} took ${rs.length} rounds (${rs.join(', ')})` : `Run ${r.slot} worked one test at a time (${rs.length} rounds)`;
  });
  return `${text} ${each.slice(0, -1).join(', ')} and ${each[each.length - 1]}.`;
}

function baseTakeaway(runs, { shared, nStart = 4, threshold = THRESHOLD, answer = null } = {}) {
  if (runs.length < 2) return '';
  // N4.5: when any run had measurement noise, raw readings are not a fair score (a lucky low reading wins), so the
  // runs are compared by their answers: answer(r) -> { text, value } (lower value is better), for example the model's
  // pick under noise and its true distance.
  if (answer && runs.some((r) => r.settings && r.settings.noise > 0)) return answerTakeaway(runs, answer);
  const groups = [];
  for (const r of runs) {
    const t = firstBelow(r.ys, threshold);
    const g = groups.find((x) => x.t === t);
    if (g) g.runs.push(r);
    else groups.push({ t, runs: [r] });
  }
  groups.sort((a, b) => (a.t ?? Infinity) - (b.t ?? Infinity));
  const all = runs.length === 2 ? 'Both' : `All ${numberWord(runs.length)}`;
  let first;
  if (groups.length === 1) {
    const t = groups[0].t;
    first = t == null
      ? `${runs.length === 2 ? 'Neither run' : `None of the ${numberWord(runs.length)} runs`} got below ${threshold}.`
      : `${all} got below ${threshold} at test ${t}.`;
  } else {
    const together = (g) => (g.runs.length === 2 ? ' both' : g.runs.length > 2 ? ' all' : '');
    const parts = groups.map((g, i) => {
      if (g.t == null) return `${names(g.runs)} never`;
      return i === 0 ? `${names(g.runs)}${together(g)} got below ${threshold} at test ${g.t}` : `${names(g.runs)}${together(g)} at test ${g.t}`;
    });
    first = `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}.`;
  }
  const word = numberWord(nStart);
  const reusing = runs.filter((r) => reusedCount(r) > 0);
  if (reusing.length) {
    const each = reusing.map((r) => `${names([r])} started from ${reusedCount(r)} reused test${reusedCount(r) === 1 ? '' : 's'}`);
    const list = each.length < 3 ? each.join(' and ') : `${each.slice(0, -1).join(', ')} and ${each[each.length - 1]}`;
    return `${first} ${list}, not counted as tests, so ${reusing.length === 1 ? 'it' : 'they'} began with more data.`;
  }
  const second = shared
    ? `${all} started from the same ${word} tests.`
    : 'They started from different tests, so part of the difference is luck.';
  return `${first} ${second}`;
}

function answerTakeaway(runs, answer) {
  const a = runs.map((r) => ({ r, ...answer(r) }));
  const best = a.reduce((m, x) => (x.value < m.value ? x : m), a[0]);
  const ties = a.filter((x) => Math.abs(x.value - best.value) < 0.005);
  const list = a.map((x) => `Run ${x.r.slot} ${x.text}`).join(', ');
  const win = ties.length > 1 ? `${names(ties.map((x) => x.r))} are equally close` : `Run ${best.r.slot}'s answer is closest to the target`;
  return `Judged by each run's answer (the model's pick when there is noise, else the best test): ${list}. ${win}.`;
}

/** How many earlier tests a run reused (records saved before N3 have none). */
export const reusedCount = (r) => (r.reused && r.reused.ys ? r.reused.ys.length : 0);

/**
 * The summary table: one column per run, rows in this order. label(run) hooks describe settings and supplies.
 * Returns [{ label, lead?, cells: [string per run] }].
 */
export function summaryRows(runs, { surrogate, acquisition, water, dye, refills, range, noise, answer, threshold = THRESHOLD }) {
  const batched = runs.some((r) => batchOf(r) > 1);
  const noisy = runs.some((r) => r.settings && r.settings.noise > 0);
  const best = (r) => Math.min(...r.ys);
  return [
    { label: `First test below ${threshold}`, lead: true, cells: runs.map((r) => String(firstBelow(r.ys, threshold) ?? 'never')) },
    { label: 'Best color distance', cells: runs.map((r) => best(r).toFixed(2)) },
    { label: 'Test where the best was found', cells: runs.map((r) => String(r.ys.indexOf(best(r)) + 1)) },
    { label: 'Surrogate', cells: runs.map(surrogate) },
    { label: 'Acquisition', cells: runs.map(acquisition) },
    ...(range ? [{ label: 'Search range', cells: runs.map(range) }] : []),
    ...(noisy && noise ? [{ label: 'Measurement noise', cells: runs.map(noise) }] : []),
    ...(noisy && answer ? [{ label: "Answer (model's pick under noise)", lead: true, cells: runs.map(answer) }] : []),
    ...(batched ? [{ label: 'Tests per round', cells: runs.map((r) => `${batchOf(r)} (rounds: ${roundsOf(r).join(', ')})`) }] : []),
    { label: 'Reused tests', cells: runs.map((r) => (reusedCount(r) ? `${reusedCount(r)}, not counted` : 'none')) },
    { label: 'Water used', cells: runs.map(water) },
    { label: 'Dye used', cells: runs.map(dye) },
    { label: 'Refills needed', cells: runs.map(refills) },
  ];
}
