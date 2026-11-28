import test from 'node:test';
import assert from 'node:assert/strict';
import { xOf, yOf, box, progressSvg, spread, Y_RANGE, HEIGHT } from '../src/lab/compare-chart.js';
import { bestSoFar, firstBelow, sharedStart, medianCurve, THRESHOLD } from '../src/lab/compare.js';

const close = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} vs ${b}`);

test('coordinates: tests spread evenly across the plot, the y axis is logarithmic and clamped', () => {
  const b = box(600);
  close(xOf(1, 10, b), b.l + 0.05 * (b.r - b.l));
  close(xOf(10, 10, b), b.l + 0.95 * (b.r - b.l));
  close(xOf(6, 10, b) - xOf(5, 10, b), (b.r - b.l) / 10);
  close(yOf(Y_RANGE[0], b), b.b);
  close(yOf(Y_RANGE[1], b), b.t);
  close(yOf(1, b) - yOf(10, b), yOf(0.1, b) - yOf(1, b)); // equal steps per factor of 10
  close(yOf(0, b), b.b);
  close(yOf(500, b), b.t);
  assert.ok(box(352).r - box(352).l > 180, 'room for the plot on a phone');
  assert.ok(HEIGHT > b.b + 34);
});

test('the reference line sits at a color distance of 2, labelled', () => {
  const s = progressSvg({ runs: [], n: 10 });
  const y = yOf(THRESHOLD).toFixed(1);
  assert.ok(s.includes(`class="c-threshold" x1="40" x2="410" y1="${y}" y2="${y}"`), s.slice(0, 400));
  assert.match(s, /Below 2: hard to tell apart/);
  assert.equal(THRESHOLD, 2);
});

test('one line per run with its own dash and marker shape and an end label; shading only when shared', () => {
  const runs = [{ slot: 'A', ys: [5, 3, 1] }, { slot: 'B', ys: [5, 4, 0.5] }, { slot: 'C', ys: [6, 6, 6] }];
  const s = progressSvg({ runs, n: 3, shared: 1, reference: [5, 4, 3] });
  assert.match(s, /class="c-line c-A" points/);
  assert.match(s, /class="c-line c-B" stroke-dasharray="7 4"/);
  assert.match(s, /class="c-line c-C" stroke-dasharray="2 3"/);
  assert.equal((s.match(/<circle class="c-mark c-A"/g) || []).length, 3);
  assert.equal((s.match(/<rect class="c-mark c-B"/g) || []).length, 3);
  assert.equal((s.match(/<polygon class="c-mark c-C"/g) || []).length, 3);
  for (const l of ['Run A', 'Run B', 'Run C', 'Random search, for reference']) assert.ok(s.includes(`>${l}</text>`), l);
  assert.match(s, /class="c-shared"/);
  assert.match(s, /class="c-ref"/);
  assert.doesNotMatch(progressSvg({ runs, n: 3, shared: 0 }), /c-shared|c-ref/);
  assert.ok(progressSvg({ runs, n: 3, reference: [5, 4, 3], width: 360 }).includes('>Random</text>'));
});

test('end labels are spread apart; stats helpers', () => {
  const p = spread([100, 101, 50]);
  assert.ok(Math.abs(p[0] - p[1]) >= 14 && p[2] === 50);
  assert.deepEqual(bestSoFar([5, 7, 3, 4]), [5, 5, 3, 3]);
  assert.equal(firstBelow([5, 2, 1.9]), 3, 'below means strictly below 2');
  assert.equal(firstBelow([5, 3]), null);
  assert.equal(sharedStart([{ waters: [2, 25, 5, 18, 9] }, { waters: [2, 25, 5, 18, 11] }], 4), true);
  assert.equal(sharedStart([{ waters: [2, 25, 5, 18] }, { waters: [3, 25, 5, 18] }], 4), false);
  assert.deepEqual(medianCurve([[3, 1], [5, 2], [4, 9]]), [4, 2]);
  assert.deepEqual(medianCurve([[3, 1], [5, 2]]), [4, 1.5]);
});
