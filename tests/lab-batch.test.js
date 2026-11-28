// N5.3: running rounds (N5.1 planning: lab-rounds.test.js; N5.2 believer: lab-believer.test.js). Rounds of 1, 2 or 3 tests; proposals by the kriging believer; the model learns only when a round ends;
// the whole round is checked for supplies (and cut when a full reservoir cannot cover it); Cancel mid-round.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createDilutionLab } from '../src/lab/dilution/lab.js';
import { runCampaign } from '../src/lab/dilution/campaign.js';
import { firstBelow } from '../src/lab/compare.js';
import { attachLog } from '../src/lab/log.js';

const baseline = JSON.parse(readFileSync(new URL('./fixtures/baseline-runs.json', import.meta.url), 'utf8'));

function finish(lab, onEach = () => {}) {
  while (lab.state !== 'done') {
    const r = lab.next();
    if (r.status === 'waiting') r.short.forEach((k) => lab.addSupply(k));
    else {
      lab.complete();
      onEach();
    }
  }
  return lab.summary();
}

test('batch 1 reproduces the runs recorded before N2 exactly', () => {
  for (const b of baseline.runs) {
    const r = runCampaign({ ...b.settings, bounds: [[0, 30]], batch: 1 });
    assert.deepEqual(r.waters, b.waters);
    assert.deepEqual(r.ys, b.ys);
    assert.equal(r.settings.batch, undefined);
  }
});

test('batch 3: rounds 3, 3, 3, 1; the terminal names each round and tags believer picks', () => {
  const lab = createDilutionLab();
  lab.setSettings({ batch: 3 });
  const lines = [];
  const rounds = [];
  attachLog(lab, (l) => lines.push(l.line));
  lab.on('round', (d) => rounds.push(d));
  lab.start();
  assert.deepEqual(lab.round.plan, [3, 3, 3, 1]);
  finish(lab);
  assert.deepEqual(rounds.map((r) => r.size), [3, 3, 3, 1]);
  assert.deepEqual(rounds.map((r) => [r.starts, r.proposals]), [[3, 0], [1, 2], [0, 3], [0, 1]]);
  assert.ok(lines.includes('[bo]     round 3 of 4: proposing 3 tests'));
  assert.ok(lines.includes('[bo]     round 2 of 4: 1 starting test and proposing 2'));
  const acq = lines.filter((l) => l.startsWith('[bo]') && l.includes('argmax'));
  assert.deepEqual(acq.map((l) => l.endsWith('(believer)')), [false, true, false, true, true, false]);
});

test('the proposals of one round are different points (the believer spreads them)', () => {
  const lab = createDilutionLab();
  lab.setSettings({ batch: 3 });
  const byRound = {};
  lab.on('acq', (d) => (byRound[d.round] ||= []).push(d.x[0]));
  lab.start();
  finish(lab);
  for (const [round, xs] of Object.entries(byRound)) {
    for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++) assert.ok(Math.abs(xs[i] - xs[j]) > 0.05, `round ${round}: ${xs}`);
  }
  assert.deepEqual(byRound[3].map((x) => Number(x.toFixed(2))), [10.65, 0.1, 9.89]);
});

test('the model is not refit between the tests of a round (fits are counted)', () => {
  // Batch 1 refits after every test (7 fits on 3 to 9 tests). In rounds at most once per round: batch 2 has rounds 2
  // to 5 with a model (4 fits), batch 3 rounds 2 to 4 (3 fits).
  for (const [batch, fits] of [[1, 7], [2, 4], [3, 3]]) {
    const lab = createDilutionLab();
    lab.setSettings({ batch });
    lab.start();
    const seen = [];
    finish(lab, () => {
      // Inside a round the plots ask the model again after every test: it must stay the round's model.
      if (lab.optimizer.history.length >= 3 && lab.state !== 'done') lab.optimizer.analyze([[0.5]]);
      seen.push(lab.optimizer.fits);
    });
    assert.equal(lab.optimizer.fits, fits, `batch ${batch}: ${seen}`);
  }
  // Mid-round, the frozen model has the data of the round's start only.
  const lab = createDilutionLab();
  lab.setSettings({ batch: 3 });
  lab.start();
  for (let i = 0; i < 7; i++) {
    lab.next();
    lab.complete();
  }
  assert.equal(lab.round.done, 1);
  assert.equal(lab.optimizer.modelLimit, 6, 'round 3 started with 6 tests; the 7th is not in the model yet');
});

test('the whole round is checked for supplies before its first test; short, nothing starts', () => {
  const lab = createDilutionLab();
  lab.setSettings({ batch: 3 });
  lab.start();
  for (let i = 0; i < 6; i++) {
    const r = lab.next();
    if (r.status === 'waiting') r.short.forEach((k) => lab.addSupply(k));
    else lab.complete();
  }
  while (lab.optimizer.history.length < 6) {
    const r = lab.next();
    if (r.status === 'waiting') r.short.forEach((k) => lab.addSupply(k));
    else lab.complete();
  }
  // Round 3 (tests 7 to 9) needs 3 ml of dye: leave 2.
  lab.supplies.draw('dye', lab.supplies.snapshot().dye - 2);
  const r = lab.next();
  assert.equal(r.status, 'waiting');
  assert.match(r.message, /^Out of dye\. Round 3 \(3 tests\) needs 3\.0 ml and the reservoir has 2\.0 ml\.$/);
  assert.equal(lab.wait.proposal.kind, 'round');
  assert.equal(lab.optimizer.history.length, 6, 'nothing started');
  lab.addSupply('dye');
  assert.equal(lab.next().status, 'ready');
});

test('a round that needs more than a full reservoir is cut, and the rest move to later rounds', () => {
  const lab = createDilutionLab({ capacity: { dye: 20, water: 40 } });
  lab.setSettings({ batch: 3, bounds: [[0, 30]] });
  const notices = [];
  lab.on('notice', (d) => notices.push(d.message));
  lab.start();
  const s = finish(lab);
  assert.equal(s.xs.length, 10);
  assert.ok(notices.length >= 1, 'the start design (2, 25, 5 ml) needs 32 ml; a later round more than 40 ml');
  assert.match(notices[0], /^Round \d cut to [12] tests?: all 3 would need more than a full reservoir holds\./);
  assert.equal(lab.round.plan.reduce((a, b) => a + b, 0), 10);
});

test('Cancel in the middle of a round drops the unfinished tests and does not refit', () => {
  const lab = createDilutionLab();
  lab.setSettings({ batch: 3 });
  lab.start();
  for (let i = 0; i < 7; i++) {
    lab.next();
    lab.complete();
  }
  const opt = lab.optimizer;
  const fits = opt.fits;
  let cancelled = null;
  lab.on('cancelled', (d) => (cancelled = d));
  lab.next();
  lab.cancel();
  assert.equal(cancelled.tests, 7);
  assert.equal(opt.fits, fits, 'no refit on cancel');
  assert.equal(lab.state, 'idle');
  assert.equal(lab.freeVials(), 10);
});

test('the record keeps the batch size; report: first test below 2 for batch 1, 2 and 3 (default settings)', () => {
  const first = [1, 2, 3].map((batch) => {
    const r = runCampaign({ surrogate: 'gp-rbf', acquisition: 'ei', batch });
    if (batch > 1) assert.equal(r.settings.batch, batch);
    return firstBelow(r.ys);
  });
  assert.deepEqual(first, [5, 5, 7]);
});

test('N5.4: Compare for batches: preset, table row, takeaway with round counts, chart lines at round starts', async () => {
  const { PRESETS } = await import('../src/lab/dilution/presets.js');
  const { campaignSettings } = await import('../src/lab/dilution/slot-extra.js');
  const { takeaway, summaryRows } = await import('../src/lab/compare.js');
  const { progressSvg } = await import('../src/lab/compare-chart.js');
  const preset = PRESETS.find((p) => p.id === 'batch');
  const runs = preset.runs.map((s, i) => ({ slot: 'ABC'[i], ...runCampaign(campaignSettings(s, () => null)) }));
  assert.deepEqual(runs.map((r) => r.settings.batch), [undefined, 2, 3]);
  assert.deepEqual(runs.map((r) => firstBelow(r.ys)), [5, 5, 7]);
  const text = takeaway(runs, { shared: true });
  assert.ok(text.endsWith('Run A worked one test at a time (10 rounds), Run B took 5 rounds (2, 2, 2, 2, 2) and Run C took 4 rounds (3, 3, 3, 1).'), text);
  const rows = summaryRows(runs, { surrogate: () => '', acquisition: () => '', water: () => '', dye: () => '', refills: () => '' });
  assert.deepEqual(rows.find((r) => r.label === 'Tests per round').cells, ['1 (rounds: 1, 1, 1, 1, 1, 1, 1, 1, 1, 1)', '2 (rounds: 2, 2, 2, 2, 2)', '3 (rounds: 3, 3, 3, 1)']);
  const svg = progressSvg({ runs, n: 10 });
  assert.equal((svg.match(/class="c-round c-B"/g) || []).length, 4, 'run B: rounds start at tests 3, 5, 7, 9');
  assert.equal((svg.match(/class="c-round c-C"/g) || []).length, 3, 'run C: at tests 4, 7, 10');
  assert.equal((svg.match(/class="c-round c-A"/g) || []).length, 0);
  assert.equal(campaignSettings({ surrogate: 'gp-rbf', acquisition: 'ei', batch: 3 }, () => null).batch, 3);
});
