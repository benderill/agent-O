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
| A3 | Problems: figure on the 0 to 80 axis | a4dac18 | None. |
| B1 | init-designs.js: the four designs, seed search | 7bbe5ea | None. |
| B2 | init-figure.js: model figure and strategy plot | 04e31d3 | Styles come with the page (B3 to B5). |
| B3 | initialize.html shell, tiles, site wiring, bottom links | 8a4f0a6 | None. |
| B4 | Your turn: click strip, inputs, live refits | 6a16406 | None. |
| B5 | The four strategy cards, overlay, slider, new draws | 15523e1 | See decision 19. |
| B6 | Best practice band, narrow screens | 09f034d | None. |
| B7 | All checks, screenshots, report section | 70c9018 | None. |
| C2 | Acquisition figure on the log axis | dcb3a39 | None. |
| C3 | Method figure on the shared axis | deba3cf | None. |
| C4 | Axis audit (docs/axis-audit.md) and the source-scan test | 3c34542 | Lab, older workspace and lesson axes listed in open-issues (decision 24). |
| Final | Every page shows the same ticks | (follow-up commit) | None. |

## Decisions

1. **water-axis.js re-exports the lab's functions** from src/lab/dilution/plots.js (`waterToU`, `uToWater`, `ticksFor`, `WATER_INPUT`) bound to the 0 to 30 ml input, so there is no second copy of the mapping. WATER_TICKS is computed with `ticksFor` (it gives [0, 1, 3, 10, 30]) and frozen. plots.js has no DOM code, so the site can import it.
2. **It also exports `WATER_AXIS_TITLE = 'water (ml, log scale)'`**, so the axis title is written once too (C2 to C4 and B2/B5 use it).
3. **A1: the lab button sits in its own row above the page-end nav**, which now has exactly the markup of the other pages (`<p id="nextStep">` then `<p><a href="./">Back to the main page</a></p>`), so Next and Back sit side by side on wide screens as they do there.
4. **A2: the halo is written into the SVG** (paint-order, white stroke 4 px) as well as in css/pages.css, so it is tested and survives any stylesheet; the label is anchored 6 px inside the plot's right edge. The Problems-page report and progress notes that discussed "Fixed spread" and the old caption now say they were resolved.
5. **A3: the ΔE axis is exported** from method-figure.js (`DE_MAX = 80`, `DE_TICKS = [0, 20, 40, 60, 80]`) so the Initialize figures reuse it. The prior is mean 40, sd 15 (band 10 to 70) with the same seeds 11, 23 and 37 and the same length scale 0.22. The true curve still goes through `pyRaw` and the plot clipPath, so above 80 (below about 0.2 ml) it leaves the plot.
6. **B1, Fixed for other N**: the first N of 2, 25, 5, 18, 10, 1 ml (`FIXED_EXTENDED`); for N = 4 exactly `DILUTION_LAB.fixedStart`. The page shows these values as given; the lab scales its start into the equipment range, so a lab run with the default 0.1 to 29 ml starts at 2.03, 24.18, 4.92 and 17.44 ml, a difference too small to see on the plots.
7. **B1, seeds**: Random uses mulberry32(seed) and Latin hypercube mulberry32(seed + 1000), so one seed gives two unrelated draws; "Draw new first tests" moves both to the next seed. The first seed that shows the difference (Random gap above 0.42, Latin hypercube below 0.34, N = 4) is 1: Random 7.61, 0.10, 5.12, 28.05 ml (gap 0.50), Latin hypercube 2.14, 8.79, 29.00, 0.67 ml (gap 0.33). Values outside 0.1 to 29 ml are clamped, which keeps every Latin hypercube test in its slice for N up to 6 (tested).
8. **B1, Sobol** is the illustration asked for, u = (i + 0.4) / N, with a comment that it is not the engine's.
9. **B2, one test is not a model.** The engine fits nothing below two tests (`Optimizer.model` returns null), and the GP scales its prior by the spread of the data, so a single test would draw a band only about ±2 ΔE wide everywhere, the opposite of "wide where you did not test". With one pick, "See your model" shows the prior with that test as a dot; from two picks on it shows the fitted model. The student overlay on the strategy cards likewise shows the squares only until there are two picks.
10. **B2, one geometry for all Initialize plots** (viewBox 520 wide, ΔE 0 to 80 from method-figure.js's `DE_TICKS`), x from water-axis.js. The overlay is one `<g class="if-student">` drawn under the strategy's own dots, so removing it gives the plot without it (tested).
11. **B3: Initialize is not in the header nav.** The brief lists no nav entry; the header keeps Problems, Model, Acquisition, Lab, Take it to Ax, and the page is reached from the main page's step card and the Problems page's "Next". The page uses the shared header (no item current) and footer, and the header test now covers it through SITE_PAGES.
12. **B3: "Your choices" is an h2** (the page's sections are h2 under the single h1); its tiles are the Problems page's `initTiles()` drawn by `tilesHtml`.
13. **B4: picks are rounded to 0.1 ml** after clamping to 0.1 to 29 ml, matching the inputs' step, so a click and the number it shows agree.
14. **B4: typing** commits on change (Enter or leaving the field), not on every keystroke. A value in an empty field adds the next test in order (typing 12 into Test 3 with one pick makes it test 2), so tests stay numbered in placing order; clearing a field removes that test. The live region says "Placed test n at x ml", "Moved test n to x ml", "Removed test n".
15. **B4: markers are keyboard targets** (role=button, Tab, Delete, Backspace, Enter or Space removes); focus then moves to the next marker or the matching input. Clicks anywhere on the figure within the axis place a test, not only on the strip.
16. **B4: the pick markers are larger** (radius 14 of 520) so their numbers stay at least 11 px at 390 px.
17. **B5: "Draw new first tests" changes Random and Latin hypercube only.** The brief says it redraws Random, Latin hypercube and Sobol, but also defines Sobol as the fixed pattern u = (i + 0.4) / N with no seed, so Sobol cannot change; the announcement says so ("Fixed and Sobol follow fixed patterns"). The visible note under the controls stays "Fixed stays the same." as asked.
18. **B5: the orange #b5541f is a site token** (`--orange` in css/site.css, 4.9:1 on white), used for the student overlay, the legend swatch and the "TO ADD" tag. The card descriptions follow N ("The same six tests every time.", "6 equal slices ...").
19. **B5: values above 80 are held at the top edge.** On the 0 to 80 axis a test at 0.1 ml (ΔE about 85, as Random's first draw has) is drawn at 80 and the band is cut there; the lab's own plots do the same above their cap. A label with the real value was not added.
20. **B6: the band label "Best practice" is the section's h2** (styled as the small capital label), so the band is a named section. "How many?" is computed from `DILUTION_LAB.budget` and the current N and follows the slider.
21. **B6: the 11 px rule is checked in the browser** at 390 px: every visible text element in the page body, SVG text included (its font size times the SVG's scale), must be at least 11 px. Cards stack under 800 px; the practice tiles go to two columns under 800 px, as asked, also at 390 px.
22. **C2: one change does all the x positions.** acq-figure.js has a single `px()`; it now maps through `waterToU`, so the mean, band, tests, the dashed pick lines in the model panel and the score panels move together (a test checks each pick line has the same x in both panels and sits on the log position). The ml numbers in the sentences and the table are unchanged (the picks were already chosen on the log scale). The axis title reads "Water (ml, log scale)" as the C2 brief writes it; the note is written by acquisition-page.js under the figure, once.
23. **C3: both x axes of the Method figure are titled "water (ml, log scale)"** (WATER_AXIS_TITLE); the old "water (ml), log scale as in the lab" line is gone and LOG_AXIS_NOTE is a note under the figure, once. method-figure.js lost its private `toU`/`fromU` and `X_MAX` (nothing else imported `X_MAX`).

## C4 audit notes (kept from the pause; the result is docs/axis-audit.md)

| Figure | File | Scale | Ticks | Says log? |
| --- | --- | --- | --- | --- |
| Acquisition page: model and score panels | src/site/acq-figure.js | log1p (water-axis.js) | WATER_TICKS | yes, "Water (ml, log scale)" + note |
| Problems page: Method figure (2 panels) | src/site/method-figure.js | log1p (water-axis.js) | WATER_TICKS | yes, both axes + note |
| Initialize page: 2 model cards, 4 strategy plots | src/site/init-figure.js | log1p (water-axis.js) | WATER_TICKS | yes + note once |
| Lab Run: surrogate and acquisition plots | src/lab/dilution/plots.js (plot-view.js) | log1p | ticksFor(range), [0, 1, 3, 10, 30] by default | **no**: titled "Water added (ml)" (lab not to be changed: list in open-issues) |
| Compare: strips and refit plots | src/lab/dilution/plots.js (compare-page.js) | log1p | ticksFor(range) | **no** (same titles) |
| Compare: progress chart | src/lab/compare-chart.js | x is the test number, not water | - | not a water axis |
| Older workspace (app.html) | src/ui/plots.js frame() | **linear** in ml | niceTicks | **no** (not in the brief's list; not lab or engine, so could be changed, decide) |
| Lesson (lessons/surrogate-acquisition.html) | inline script, warp() = log1p for the model only | check sx(): drawn **linear** in ml (xs = WMAX * i / (N-1)) | own | **no** (lesson is self-contained; was out of scope before) |
| Ax page (ax/dilution.html) | table row "Water (ml), 0 to 30" | no figure | - | not a figure |
| Main page robot scene, Problems vial strip | src/site/home-scene.js, vial-strip.js | no axis (vials) | - | not an axis |

Source-scan test idea: every file under src/site that draws a water x position (uses waterToU/uToWater, a "water (ml" title, or px from ml) must import ./water-axis.js; files that only show vials (vial-strip.js, home-scene.js) and the axis module itself are exempt. Today acq-figure.js, method-figure.js, init-figure.js, init-designs.js and init-state.js import it.
24. **C4: three places show water without saying log and were left as they are**: the lab Run and Compare plots (log scale, titled "Water added (ml)"; the lab was not to be changed), the older workspace and the older lesson (both linear). They are in docs/axis-audit.md and open-issues.md for you to decide.
25. **C4: the source scan** fails if a file under src/site uses waterToU, uToWater, WATER_TICKS or a log-scale water title without importing ./water-axis.js, writes its own log1p mapping, or quotes the old tick lists.
26. **Final check, in the browser** (npm run check, page "water-ticks"): on problems.html, initialize.html and acquisition.html every water figure's tick labels read 0, 1, 3, 10, 30 (WATER_TICKS), every water axis title says "log scale", and the log-axis note appears exactly once per page. The lab's ticks are the same by construction (tested in tests/site-water-axis.test.js: WATER_TICKS equals ticksFor(WATER_INPUT)).
