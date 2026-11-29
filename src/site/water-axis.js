// The one water axis of the site's figures (docs/axis-audit.md). Every site figure with water on the x axis gets its
// mapping and ticks from here, and they are the lab's own (src/lab/dilution/plots.js): the log1p scale of 0 to 30 ml,
// so the site's figures line up with the lab's plots.
import { waterToU as labWaterToU, uToWater as labUToWater, ticksFor, WATER_INPUT } from '../lab/dilution/plots.js';

export { WATER_INPUT };

/** Water in ml (0 to 30) to the unit axis 0 to 1, on the lab's log1p scale. */
export const waterToU = (ml) => labWaterToU(ml, WATER_INPUT);

/** The unit axis back to ml of water. */
export const uToWater = (u) => labUToWater(u, WATER_INPUT);

/** The lab's ticks for 0 to 30 ml. */
export const WATER_TICKS = Object.freeze(ticksFor(WATER_INPUT));

/** Shown once under each figure that uses this axis. */
export const LOG_AXIS_NOTE = 'The water axis is stretched at the low end: the first few ml change the color much more than the last few.';

/** The axis title for site figures. */
export const WATER_AXIS_TITLE = 'water (ml, log scale)';
