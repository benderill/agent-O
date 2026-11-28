// Lab constants that do not depend on the problem. Problem-specific values live in src/lab/<problem>/config.js.
import { JITTER } from '../surrogates/gp.js';

/** A supply gauge turns "low" (amber) at or below this fraction of capacity. */
export const LOW_FRACTION = 0.25;

/** Jitter on the GP's kernel diagonal (not measurement noise), shown in the terminal's fit line. */
export const GP_JITTER = JITTER;

/** Saved runs per problem on the Compare tab. */
export const MAX_SAVED_RUNS = 3;
