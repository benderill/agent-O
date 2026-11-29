# Initialize page progress (Parts A, B and C)

Order of the job: C1, then A1 to A3, then B1 to B7, then C2 to C4, then a final check that every page shows the same
water ticks. One commit per step after `npm test` and `npm run check` pass; each step's hash is filled in by the next
commit. To resume: "continue from docs/initialize-page-progress.md".

## Steps

| Step | What | Commit | Left over |
| --- | --- | --- | --- |
| C1 | One shared water axis: src/site/water-axis.js | 4b0abc0 | None. |
| A1 | Problems: back to the main page link | 59562e3 | None. |
| A2 | Problems: prior tile and caption | 320862c | None. |
| A3 | Problems: figure on the 0 to 80 axis | (next commit) | None. |
| B1 | init-designs.js: the four designs, seed search | | |
| B2 | init-figure.js: model figure and strategy plot | | |
| B3 | initialize.html shell, tiles, site wiring, bottom links | | |
| B4 | Your turn: click strip, inputs, live refits | | |
| B5 | The four strategy cards, overlay, slider, new draws | | |
| B6 | Best practice band, narrow screens | | |
| B7 | All checks, screenshots, report section | | |
| C2 | Acquisition figure on the log axis | | |
| C3 | Method figure on the shared axis | | |
| C4 | Axis audit (docs/axis-audit.md) and the source-scan test | | |
| Final | Every page shows the same ticks | | |

## Decisions

1. **water-axis.js re-exports the lab's functions** from src/lab/dilution/plots.js (`waterToU`, `uToWater`, `ticksFor`, `WATER_INPUT`) bound to the 0 to 30 ml input, so there is no second copy of the mapping. WATER_TICKS is computed with `ticksFor` (it gives [0, 1, 3, 10, 30]) and frozen. plots.js has no DOM code, so the site can import it.
2. **It also exports `WATER_AXIS_TITLE = 'water (ml, log scale)'`**, so the axis title is written once too (C2 to C4 and B2/B5 use it).
3. **A1: the lab button sits in its own row above the page-end nav**, which now has exactly the markup of the other pages (`<p id="nextStep">` then `<p><a href="./">Back to the main page</a></p>`), so Next and Back sit side by side on wide screens as they do there.
4. **A2: the halo is written into the SVG** (paint-order, white stroke 4 px) as well as in css/pages.css, so it is tested and survives any stylesheet; the label is anchored 6 px inside the plot's right edge. The Problems-page report and progress notes that discussed "Fixed spread" and the old caption now say they were resolved.
5. **A3: the ΔE axis is exported** from method-figure.js (`DE_MAX = 80`, `DE_TICKS = [0, 20, 40, 60, 80]`) so the Initialize figures reuse it. The prior is mean 40, sd 15 (band 10 to 70) with the same seeds 11, 23 and 37 and the same length scale 0.22. The true curve still goes through `pyRaw` and the plot clipPath, so above 80 (below about 0.2 ml) it leaves the plot.
