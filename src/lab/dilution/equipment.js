// The dilution lab's equipment and the water range it allows. Pure, no DOM.
// A vial of size V holds the 1 ml of dye and at most V - 1 ml of water; the pipette cannot measure less than its
// smallest volume. So the water range is [pipetteMin, vialSize - dye]. The target is made with 11 ml of water, so a
// combination whose range excludes 11 ml cannot reach the target and is refused.

export const VIAL_SIZES = [5, 10, 20, 30];
export const PIPETTE_MINS = [0.1, 0.5, 1];
export const DEFAULT_EQUIPMENT = Object.freeze({ vialSize: 30, pipetteMin: 0.1 });

const fmt = (v) => String(Number(v.toFixed(2)));

/** [lo, hi] in ml of water for this equipment. */
export function hardwareRange({ vialSize, pipetteMin }, dyeMl = 1) {
  return [pipetteMin, vialSize - dyeMl];
}

/** "Water range: 0.1 to 29 ml". */
export const rangeText = ([lo, hi]) => `Water range: ${fmt(lo)} to ${fmt(hi)} ml`;

/**
 * Whether the equipment can make the target. Returns { ok, range, message }; message explains a refusal.
 */
export function checkEquipment(equipment, { targetWater = 11, dyeMl = 1 } = {}) {
  const range = hardwareRange(equipment, dyeMl);
  if (!VIAL_SIZES.includes(equipment.vialSize)) return { ok: false, range, message: `Unknown vial size: ${equipment.vialSize} ml.` };
  if (!PIPETTE_MINS.includes(equipment.pipetteMin)) return { ok: false, range, message: `Unknown pipette size: ${equipment.pipetteMin} ml.` };
  if (targetWater > range[1] || targetWater < range[0]) {
    const fits = VIAL_SIZES.filter((v) => targetWater <= v - dyeMl);
    return {
      ok: false,
      range,
      message: `The target needs ${fmt(targetWater)} ml of water, but a ${equipment.vialSize} ml vial holds at most ${fmt(range[1])} ml with the dye. Choose a ${fits.join(' or ')} ml vial.`,
    };
  }
  return { ok: true, range, message: '' };
}
