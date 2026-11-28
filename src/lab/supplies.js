// Reservoirs of the lab bench, for any set of liquids: how much is left, whether the next test can run, refills.
// Pure state, no DOM. Levels are kept to 1e-9 ml so that sums of draws do not drift (1.000 ml left is enough
// for a 1.000 ml draw).
import { LOW_FRACTION } from './config.js';

const EPS = 1e-7; // ml; comparisons tolerate this much floating-point error
const round = (v) => Math.round(v * 1e9) / 1e9; // fine enough that many pipette trips add up to the exact total

/** capacity: { liquid: ml }, for example { dye: 6, water: 60 }. Reservoirs start full. */
export function createSupplies(capacity, { lowFraction = LOW_FRACTION } = {}) {
  const kinds = Object.keys(capacity);
  const cap = { ...capacity };
  const lvl = { ...capacity };
  const used = Object.fromEntries(kinds.map((k) => [k, 0]));
  const refills = Object.fromEntries(kinds.map((k) => [k, 0]));
  const check = (kind) => {
    if (!(kind in cap)) throw new Error(`Unknown supply: ${kind}`);
  };

  return {
    kinds,
    capacity: { ...cap },
    /**
     * Whether the supplies cover a whole proposal. needsList: one { liquid: ml } per test (a single object is one
     * test). `need` is the sum per liquid; every liquid that is short is listed, in the order of `capacity`.
     */
    canRun(needsList) {
      const list = Array.isArray(needsList) ? needsList : [needsList];
      const needs = {};
      for (const n of list) for (const [k, v] of Object.entries(n)) needs[k] = round((needs[k] || 0) + v);
      const short = kinds.filter((k) => lvl[k] + EPS < (needs[k] || 0));
      if (!short.length) return { ok: true, short: [], have: {}, need: {} };
      return {
        ok: false,
        short,
        have: Object.fromEntries(short.map((k) => [k, lvl[k]])),
        need: Object.fromEntries(short.map((k) => [k, needs[k]])),
      };
    },
    /** Takes ml of a liquid. Throws, and changes nothing, if there is not enough. Returns the new level. */
    draw(kind, ml) {
      check(kind);
      if (!(ml >= 0)) throw new Error(`Cannot draw ${ml} ml of ${kind}`);
      if (lvl[kind] + EPS < ml) throw new Error(`Not enough ${kind}: ${lvl[kind]} ml left, ${ml} ml needed`);
      lvl[kind] = Math.max(0, round(lvl[kind] - ml));
      used[kind] = round(used[kind] + ml);
      return lvl[kind];
    },
    /** Fills a reservoir back to capacity. Returns the new level. */
    refill(kind) {
      check(kind);
      if (lvl[kind] < cap[kind]) refills[kind]++;
      lvl[kind] = cap[kind];
      return lvl[kind];
    },
    /** Adds ml of a liquid, up to capacity, and counts it as a refill. Returns the new level. */
    add(kind, ml) {
      check(kind);
      if (!(ml > 0)) throw new Error(`Cannot add ${ml} ml of ${kind}`);
      refills[kind]++;
      lvl[kind] = Math.min(cap[kind], round(lvl[kind] + ml));
      return lvl[kind];
    },
    level: (kind) => (check(kind), lvl[kind]),
    fraction: (kind) => (check(kind), lvl[kind] / cap[kind]),
    /** 'empty' when less than `need` ml is left (or nothing at all), 'low' at or below the low fraction, else 'ok'. */
    status(kind, need = 0) {
      check(kind);
      if (lvl[kind] <= EPS || lvl[kind] + EPS < need) return 'empty';
      if (lvl[kind] / cap[kind] <= lowFraction + EPS) return 'low';
      return 'ok';
    },
    used: () => ({ ...used }),
    refills: () => ({ ...refills }),
    snapshot: () => ({ ...lvl }),
  };
}
