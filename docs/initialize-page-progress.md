# Initialize page progress (Parts A, B and C)

Order of the job: C1, then A1 to A3, then B1 to B7, then C2 to C4, then a final check that every page shows the same
water ticks. One commit per step after `npm test` and `npm run check` pass; each step's hash is filled in by the next
commit. To resume: "continue from docs/initialize-page-progress.md".

## Steps

| Step | What | Commit | Left over |
| --- | --- | --- | --- |
| C1 | One shared water axis: src/site/water-axis.js | (next commit) | None. |
| A1 to A3 | Part A | | **Blocked: the Part A brief has not been received.** |
| B1 to B7 | Part B (Initialize page) | | **Blocked: the Part B brief has not been received.** |
| C2 | Acquisition figure on the log axis | | Waits for A and B (order of the job). |
| C3 | Method figure on the shared axis | | Waits for A and B. |
| C4 | Axis audit (docs/axis-audit.md) and the source-scan test | | Waits for A and B. |
| Final | Every page shows the same ticks | | |

## Decisions

1. **water-axis.js re-exports the lab's functions** from src/lab/dilution/plots.js (`waterToU`, `uToWater`, `ticksFor`, `WATER_INPUT`) bound to the 0 to 30 ml input, so there is no second copy of the mapping. WATER_TICKS is computed with `ticksFor` (it gives [0, 1, 3, 10, 30]) and frozen. plots.js has no DOM code, so the site can import it.
2. **It also exports `WATER_AXIS_TITLE = 'water (ml, log scale)'`**, so the axis title is written once too (C2 to C4 and B2/B5 use it).
