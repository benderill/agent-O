import { todayLab, TODAY } from './helpers/today.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRunStore, SLOTS, FULL_MESSAGE } from '../src/lab/runs.js';
import { toRecord } from '../src/lab/dilution/record.js';
import { createDilutionLab } from '../src/lab/dilution/lab.js';
import { DILUTION_LAB } from '../src/lab/dilution/config.js';

const KEY = 'optlive.dilution.runs.v1';
function fakeStorage(initial) {
  const data = new Map(initial == null ? [] : [[KEY, initial]]);
  return { getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, String(v)), raw: () => data.get(KEY) };
}
let n = 0;
const store = (s) => createRunStore(s, KEY, { now: () => '2026-11-28T12:00:00.000Z', newId: () => `id${++n}` });

const finishedRun = () => {
  const lab = todayLab();
  lab.start();
  while (lab.state !== 'done') {
    const r = lab.next();
    if (r.status === 'waiting') r.short.forEach((k) => lab.addSupply(k));
    else lab.complete();
  }
  return toRecord(lab.summary(), 'lab');
};

test('the storage key and three slots', () => {
  assert.equal(DILUTION_LAB.storageKey, KEY);
  assert.deepEqual(SLOTS, ['A', 'B', 'C']);
});

test('a record from a finished lab run round-trips through storage', () => {
  const rec = finishedRun();
  assert.deepEqual(Object.keys(rec).sort(), ['dyeUsed', 'refills', 'settings', 'source', 'waterUsed', 'waters', 'ys']);
  assert.deepEqual(rec.settings, { surrogate: 'gp-rbf', acquisition: 'ei', params: { xi: 0.01 }, design: 'fixed', budget: 10, equipment: { vialSize: 30, pipetteMin: 0.1 }, range: [0, 30] });
  assert.equal(rec.waters.length, 10);
  assert.deepEqual(rec.waters.slice(0, 4), [2, 25, 5, 18]);
  assert.equal(rec.dyeUsed, 10);
  assert.deepEqual(rec.refills, { dye: 0, water: 0 });
  const s = fakeStorage();
  const a = store(s);
  const saved = a.save(rec);
  assert.equal(saved.ok, true);
  assert.equal(saved.run.slot, 'A');
  assert.equal(saved.run.savedAt, '2026-11-28T12:00:00.000Z');
  const again = store(s).list();
  assert.deepEqual(again, [saved.run], 'a fresh store reads back exactly what was saved');
  assert.deepEqual(again[0].ys, rec.ys);
});

test('slots fill A, B, C; a fourth save is refused with a clear message; remove frees a slot', () => {
  const a = store(fakeStorage());
  const rec = { source: 'quick', ys: [1, 2], waters: [3, 4] };
  assert.deepEqual([a.save(rec), a.save(rec), a.save(rec)].map((r) => r.run.slot), ['A', 'B', 'C']);
  assert.equal(a.freeSlot(), null);
  assert.deepEqual(a.save(rec), { ok: false, message: FULL_MESSAGE });
  assert.equal(FULL_MESSAGE, 'Compare holds 3 runs. Remove one first.');
  const b = a.get('B');
  assert.equal(a.remove(b.id), true);
  assert.equal(a.freeSlot(), 'B');
  assert.equal(a.save(rec).run.slot, 'B', 'the first free slot');
  assert.equal(a.remove('nope'), false);
  a.clear();
  assert.deepEqual(a.list(), []);
});

test('put replaces a slot; move swaps two', () => {
  const a = store(fakeStorage());
  const x = a.save({ source: 'lab', ys: [1] }).run;
  a.put({ source: 'quick', ys: [2] }, 'C');
  a.put({ source: 'quick', ys: [3] }, 'C');
  assert.deepEqual(a.list().map((r) => [r.slot, r.ys[0]]), [['A', 1], ['C', 3]]);
  assert.equal(a.move(x.id, 'C'), true);
  assert.deepEqual(a.list().map((r) => [r.slot, r.ys[0]]), [['A', 3], ['C', 1]]);
  assert.throws(() => a.put({ ys: [] }, 'D'), /Unknown slot/);
});

test('corrupt or missing storage starts empty, and says why', () => {
  for (const bad of ['{not json', '{"a":1}', '42']) {
    const a = store(fakeStorage(bad));
    assert.deepEqual(a.list(), []);
    assert.match(a.problem, /damaged/);
    assert.equal(a.save({ ys: [1] }).ok, true, 'saving still works and replaces the damage');
    assert.equal(a.list().length, 1);
  }
  const missing = store(fakeStorage());
  assert.deepEqual(missing.list(), []);
  assert.equal(missing.problem, null);
  const mixed = store(fakeStorage(JSON.stringify([{ id: 'a', slot: 'A', ys: [1] }, { id: 'b', slot: 'Z', ys: [1] }, { slot: 'B' }, { id: 'c', slot: 'A', ys: [2] }])));
  assert.deepEqual(mixed.list().map((r) => r.id), ['a'], 'bad slots, missing fields and duplicate slots are left out');
  assert.match(mixed.problem, /left out/);
  const throwing = createRunStore({ getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } }, KEY);
  assert.deepEqual(throwing.list(), []);
  assert.equal(throwing.save({ ys: [1] }).ok, false);
});
