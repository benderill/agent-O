// Reservoirs of the lab bench: how much dye and water is left, whether the next test can run, and refills.
// Pure state, no DOM. Levels are kept to 1e-6 ml so that sums of draws do not drift (1.000 ml left is enough
// for a 1.000 ml draw).
import { LOW_FRACTION } from './config.js';

const EPS = 1e-9;
const round = (v) => Math.round(v * 1e6) / 1e6;

/** capacity: { dye, water } in ml. Reservoirs start full. */
export function createSupplies(capacity, { lowFraction = LOW_FRACTION, dyePerTest = 1 } = {}) {
  const cap = { dye: capacity.dye, water: capacity.water };
  const lvl = { dye: cap.dye, water: cap.water };
  const used = { dye: 0, water: 0 };
  const refills = { dye: 0, water: 0 };
  const check = (kind) => {
    if (!(kind in cap)) throw new Error(`Unknown supply: ${kind}`);
  };

  function draw(kind, ml) {
    check(kind);
    if (!(ml >= 0)) throw new Error(`Cannot draw ${ml} ml of ${kind}`);
    if (lvl[kind] + EPS < ml) throw new Error(`Not enough ${kind}: ${lvl[kind]} ml left, ${ml} ml needed`);
    lvl[kind] = Math.max(0, round(lvl[kind] - ml));
    used[kind] = round(used[kind] + ml);
    return lvl[kind];
  }

  return {
    capacity: { ...cap },
    /** Whether a test with this much water (and dyePerTest of dye) can run. Dye is checked first. */
    canRun({ waterMl, dyeMl = dyePerTest }) {
      if (lvl.dye + EPS < dyeMl) return { ok: false, short: 'dye', have: lvl.dye, need: dyeMl };
      if (lvl.water + EPS < waterMl) return { ok: false, short: 'water', have: lvl.water, need: waterMl };
      return { ok: true, short: null, have: null, need: null };
    },
    drawDye: (ml) => draw('dye', ml),
    drawWater: (ml) => draw('water', ml),
    /** Fills a reservoir back to capacity. Returns the new level. */
    refill(kind) {
      check(kind);
      if (lvl[kind] < cap[kind]) refills[kind]++;
      lvl[kind] = cap[kind];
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
    snapshot: () => ({ dye: lvl.dye, water: lvl.water }),
  };
}
