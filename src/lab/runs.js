// Saved runs for the Compare tab: at most three, one per slot (A, B, C), kept as a JSON array in storage.
// Generic: a record is any object with { id, slot, ... }; the dilution record is built in src/lab/dilution/record.js.
// Missing or corrupt storage starts empty (and says so in `problem`), so a broken entry never breaks the page.
import { MAX_SAVED_RUNS } from './config.js';

export const SLOTS = ['A', 'B', 'C'].slice(0, MAX_SAVED_RUNS);
export const FULL_MESSAGE = `Compare holds ${SLOTS.length} runs. Remove one first.`;

const valid = (r) =>
  r && typeof r === 'object' && typeof r.id === 'string' && SLOTS.includes(r.slot) && Array.isArray(r.ys) && r.ys.every(Number.isFinite);

/**
 * storage: an object with getItem/setItem (window.localStorage in the page, a fake in tests).
 * now/newId: injectable clock and id maker, for tests.
 */
export function createRunStore(storage, key, { now = () => new Date().toISOString(), newId } = {}) {
  let counter = 0;
  const makeId = newId || (() => `run-${Date.now().toString(36)}-${(counter++).toString(36)}-${Math.random().toString(36).slice(2, 7)}`);
  let problem = null; // why the stored data was ignored, if it was

  function read() {
    problem = null;
    let raw;
    try {
      raw = storage.getItem(key);
    } catch {
      problem = 'Saved runs could not be read here, so Compare starts empty.';
      return [];
    }
    if (raw == null) return [];
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      problem = 'The saved runs were damaged, so Compare starts empty.';
      return [];
    }
    if (!Array.isArray(data)) {
      problem = 'The saved runs were damaged, so Compare starts empty.';
      return [];
    }
    const ok = [];
    for (const r of data) if (valid(r) && !ok.some((o) => o.slot === r.slot || o.id === r.id)) ok.push(r);
    if (ok.length !== data.length) problem = 'Some saved runs were damaged and were left out.';
    return ok.sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot));
  }
  function write(runs) {
    try {
      storage.setItem(key, JSON.stringify(runs));
      return true;
    } catch {
      problem = 'The browser refused to store the runs (storage full or blocked).';
      return false;
    }
  }

  return {
    /** The saved runs, ordered A, B, C. */
    list: () => read(),
    get: (slot) => read().find((r) => r.slot === slot) || null,
    get problem() { return problem; },
    freeSlot() {
      const used = read().map((r) => r.slot);
      return SLOTS.find((s) => !used.includes(s)) || null;
    },
    /** Saves into the first free slot. Returns { ok: true, run } or { ok: false, message } when all slots are full. */
    save(run) {
      const runs = read();
      const slot = SLOTS.find((s) => !runs.some((r) => r.slot === s));
      if (!slot) return { ok: false, message: FULL_MESSAGE };
      const rec = { ...run, id: makeId(), slot, savedAt: now() };
      if (!write([...runs, rec])) return { ok: false, message: problem };
      return { ok: true, run: rec };
    },
    /** Saves into a given slot, replacing what is there. */
    put(run, slot) {
      if (!SLOTS.includes(slot)) throw new Error(`Unknown slot: ${slot}`);
      const runs = read().filter((r) => r.slot !== slot);
      const rec = { ...run, id: makeId(), slot, savedAt: now() };
      if (!write([...runs, rec])) return { ok: false, message: problem };
      return { ok: true, run: rec };
    },
    /** Moves a run to another slot; a run already there takes the first slot's place. */
    move(id, slot) {
      const runs = read();
      const r = runs.find((x) => x.id === id);
      if (!r || !SLOTS.includes(slot)) return false;
      const other = runs.find((x) => x.slot === slot && x.id !== id);
      if (other) other.slot = r.slot;
      r.slot = slot;
      return write(runs);
    },
    remove(id) {
      const runs = read();
      const left = runs.filter((r) => r.id !== id);
      return left.length !== runs.length && write(left);
    },
    clear() {
      return write([]);
    },
  };
}
