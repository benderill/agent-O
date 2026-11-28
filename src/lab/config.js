// Lab constants that do not depend on the problem. Problem-specific values live in src/lab/<problem>/config.js.

/** A supply gauge turns "low" (amber) at or below this fraction of capacity. */
export const LOW_FRACTION = 0.25;

/** Jitter added to the GP's kernel diagonal, shown in the terminal's fit line.
 *  Copy of the private constant JITTER in src/surrogates/gp.js; keep them equal (see docs/open-issues.md). */
export const GP_JITTER = 1e-4;

/** Saved runs per problem on the Compare tab. */
export const MAX_SAVED_RUNS = 3;
