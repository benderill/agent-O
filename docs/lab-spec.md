# Lab: dilution (spec)

This is the product vision for the dilution lab. Claude Code is the engineer: build exactly this, in the small steps in `docs/lab-build-steps.md`.
Existing repo: this is added to https://github.com/benderill/agent-O, which already has the engine, the old workspace and the Ax page. See the first section of `docs/lab-build-steps.md`.
Visual source of truth: the mockup canvas https://claude.ai/artifact/MBadMBmqUg2e7BAbhShLMz (boards "Lab: dilution", "Lab: compare runs", "Page: Bayesian optimization", "Page: Surrogate models", "Page: Acquisition functions"). The working animation prototype is `docs/reference/robot-scene.html`. Colors and type follow `docs/design-spec.md`.

## What it is
A simulated lab. A pipetting robot makes one dilution per test: 1 ml of blue dye goes into an empty vial, then water is added. A camera compares the vial with a pale target color and reports a color distance (ΔE, lower is better). The visitor chooses how the optimizer decides, spends a budget of 10 tests, and can save runs to compare them. The problem is the existing one in `src/problems/dilution.js` (input: water, 0 to 30 ml on a log1p axis; objective: ΔE to the color made with 11 ml of water). Do not change the color model.

## Pages (shared tab bar: Run, Compare, Code)
1. `lab/dilution.html`, the Run tab.
2. `lab/dilution-compare.html`, the Compare tab.
3. The Code tab is the existing `ax/dilution.html` (the "Take it to Ax" board), reworked in Checkpoint F: a mapping from lab concepts to the real Ax script, the script with a Copy button, Honegumi settings, and credits. The script lives in `ax/dilution.py` and the notebook in `ax/dilution.ipynb`, which already exist.

The lab is linked with three concept pages, built in Checkpoint E: Bayesian optimization, Surrogate models, Acquisition functions (boards of the same names). The lab can open with settings preselected from the URL (`?surrogate=gp-rbf&acq=ei`).
All three share the header, nav and tab bar. Saved runs live in `localStorage` and are shared by the pages. Problem-specific parts (scene, plot views) live under `src/lab/dilution/`. Everything that does not depend on the problem (controls, terminal, run engine, compare logic) lives under `src/lab/` so a later problem can reuse it. Do not build a general framework before a second problem exists.

## Run tab: panels
Desktop order: hero, tab bar, controls row (two columns), then a two-column area (Lab on the left, Surrogate over Acquisition on the right), then the Terminal, then a "Ready for real code?" band, then the footer. Phone order: Optimizer controls, Bench controls, Surrogate, Acquisition, Lab, Terminal.

### Optimizer controls
- Surrogate model select: Gaussian process (RBF), Gaussian process (Matérn 5/2), No model (random search). Use `src/surrogates/index.js`.
- Acquisition function select: Expected improvement, Probability of improvement, Upper confidence bound. Use `src/acquisition/index.js`. Show that function's one parameter as a labeled slider (ξ or κ) with its default. Hide the selector and slider when the surrogate is random search.
- Primary button "Start run". Fixed budget: 10 tests (the first 4 are the starting design).
- Settings cannot change during a run. While running, the selects are greyed and "Locked during a run" is shown, and "Start run" is replaced by the text "Run in progress. Budget 10 tests." and a red-outlined button "Cancel run".
- Cancel asks for confirmation inline: "Cancel this run? The N tests so far will be cleared, and you will choose settings again." with "Keep running" and "Yes, cancel run". Confirming stops the run, empties all vials, clears the plots, and unlocks the controls. It does not refill supplies.
- After the last test the run is finished: show "Save to Compare" (primary) and "Start a new run". Settings unlock.

### Bench controls
- Three gauges with number and bar, never color alone: Dye `x of 20 ml`, Water `x of 120 ml`, Free vials `x of 10`. A gauge turns amber at 25% and red when the next test cannot run.
- Buttons: Add dye (refills the dye reservoir to 20 ml), Add water (refills to 120 ml), Empty vials (empties the 10 test vials, keeps the target; during a run it does nothing except log "Cancel the run first."), Pause (toggles to Resume). Pause only stops the animation clock. It never changes the optimizer.
- Supply rule. Before each proposal runs, the engine checks that the supplies cover all of its tests. A proposal is the four starting tests at the start of a run, then one test at a time (and a whole round once batches exist). If the supplies fall short, no test of the proposal starts: the robot stops before picking anything up, status becomes "waiting for supplies", the matching Add button gets a red outline, a banner under the controls says what is short with the numbers for the whole proposal, and the terminal logs it. Examples: one test, "Out of water. Test 8 needs 9.2 ml and the reservoir has 6.0 ml."; the starting tests [2, 25, 5, 18] need 50 ml of water together, so with 30 ml in the reservoir: "Out of water. The four starting tests need 50.0 ml and the reservoir has 30.0 ml." and in the terminal `[bench]  water reservoir has 30.0 ml, the four starting tests need 50.000 ml` then `[bench]  paused: add water to continue`. After the visitor adds enough, the same points run; a partial addition keeps the wait and updates the numbers. There is no "continue anyway". The optimizer state and the proposed points are untouched while waiting. The per-test check stays as a safety net. The Add buttons work at any time, and Pause and Cancel work during a wait. The amber "Low" gauge state is a passive hint only.
- Sizes are chosen so a typical run needs no refill (a run uses 10 ml of dye and about 105 to 116 ml of water). Reservoirs start full. The ml numbers are teaching units, so show one caption: "Volumes are scaled for teaching. Real vials hold much less."
- When all 10 test vials are used, the run is finished. Free vials goes to 0 and "Empty vials" is the way to reuse them.

### Lab (the scene) and its readouts
- The animated scene (see "Animation" below), then under it: a status line (aria-live) saying what the robot is doing, ten progress dots (done, current, not yet), the mixed color swatch, the target color swatch, "Color distance" and "Best so far".
- Playback: Pause is a bench control. Also provide a "Step" button that advances one robot action when paused.

### Surrogate plot and Acquisition plot
- Surrogate: x axis is water in ml on the log1p scale with ticks 0, 1, 3, 10, 30; y axis is color distance. Draw the posterior mean, a band of mean ± 2 standard deviations, the tests so far as numbered points, and a dashed vertical line at the proposed next test. Redraw after every test. With the random surrogate, show only the points.
- Acquisition: same x axis and x scale, the score curve, a marker and label "Next test: X ml", and the same dashed line. Hide it for the random surrogate.
- Do not show the target position (11 ml) until the run is finished or the visitor ticks "Show the answer". The target color swatch is always shown.
- Links under each plot: "About surrogate models", "About acquisition functions".

### Terminal
A read-only monospace log along the bottom, newest line at the bottom, auto-scrolling unless the visitor has scrolled up. Technical, one line per event, with a short tag in color (and the tag text itself, never color alone):
```
[bo]     fit GP(kernel=RBF, lengthscale=0.31, jitter=1e-4) on n=4
[bo]     acq=EI best_f=4.12 argmax x=9.310 ml value=0.418
[bench]  aspirate(dye, 1.000 ml) -> vial 5 | dye 15.0 ml
[bench]  dispense(dye, 1.000 ml) -> vial 5
[bench]  aspirate(water, 4.655 ml) -> vial 5 | water 45.7 ml (trip 1 of 2)
[bench]  dispense(water, 4.655 ml) -> vial 5 (trip 1 of 2)
[bench]  aspirate(water, 4.655 ml) -> vial 5 | water 41.0 ml (trip 2 of 2)
[bench]  dispense(water, 4.655 ml) -> vial 5 (trip 2 of 2)
[camera] Lab=(78.2, -2.1, -14.8) target=(81.5, -1.0, -10.9) dE76=5.14
[bo]     tell(x=9.310, y=5.14) best=4.12 remaining=5
[bench]  dye reservoir has 0.6 ml, needs 1.000 ml
[bench]  paused: add dye to continue
[you]    added dye, reservoir now 6.0 ml
[you]    run cancelled after 4 tests
```
Numbers must be the real values from the engine. For starting-design tests log `[bo] start point 3 of 4: x=7.000 ml` instead of the fit and acq lines. For the random surrogate log `[bo] random x=...`. The log can be cleared only by starting a new run.

## Compare tab
- Slots for up to three saved runs (A, B, C). A slot shows the settings, "Saved, 10 of 10 tests", View in Lab (opens the Run tab and shows that run's plots read-only) and Remove. An empty slot shows "Start a new run".
- A checkbox "Use the same four starting points for every run" (default on, stored with the settings). On: the four starting tests are the fixed design `[2, 25, 5, 18]` ml. Off: a different start for each run (seeded), to show how much luck matters. The fixed design deliberately misses the target region so every run must explore.
- Takeaway sentence computed from the data, for example: "Run A got below 2 at test 7, and Run B at test 10. Both used the same first four tests and the same dye. Run A spent 116 ml of water and Run B 119 ml." Handle "never".
- Progress chart: best color distance so far over tests 1 to 10, one line per run (different dash and marker per run), a dotted "random search, for reference" line, the shared starting tests shaded, and a reference line at ΔE 2 ("hard to tell apart").
- Summary table: surrogate, acquisition function, best color distance, test where the best was found, first test below 2, dye used, water used, refills needed.
- Where each run tested: a strip per run along the water axis with numbered dots and a dashed line at the target.
- Final surrogate model for each run, refit from the saved tests (deterministic).
- Storage: key `optlive.dilution.runs.v1`, JSON array, each run `{id, slot, settings, waters, ys, dyeUsed, waterUsed, refills, savedAt}`. Handle corrupt or missing storage by starting empty.

## Animation (the scene)
Built by Claude Code as `src/lab/dilution/scene.js`, from the working prototype `docs/reference/robot-scene.html`. The scene is a view. It contains no optimization or supply logic.

Contract:
- `createScene(svgElement, { reducedMotion })` returns `{ play(script), pause(), resume(), step(), setSupplies({dye, water}), setVials(array), reset(), onAction(cb) }`.
- A script is an ordered list of actions the engine builds for one test (`src/lab/dilution/script.js`): `move`(to: dye|water|vial k|home), `dip`(into: dye|water|vial k), `aspirate`(liquid, ml, trip, trips), `lift`, `dispense`(liquid, ml, into vial k, trip, trips), `mix`, `camera`(vials [0, k]).
- The pipette holds at most `pipetteMax` ml (5 ml, in `src/lab/dilution/config.js`). A larger transfer is split into ceil(volume / 5) trips of equal size (9.97 ml is 4.985 + 4.985), each the sequence move, dip, aspirate, lift, move, dip, dispense, lift. A transfer of 0 ml makes no trip. The 1 ml of dye is one trip. The starting design [2, 25, 5, 18] takes 1, 5, 1 and 4 water trips. The test is still the unit for pausing and cancelling, and supplies are drawn per aspirate.
- `play` returns a promise that resolves when the script finishes. It calls `onAction` at the moment each action starts and ends, so the engine can update supplies, gauges and the terminal in sync with the picture.
- Timing constants live in one object at the top of the file. With reduced motion, actions finish almost instantly and the robot does not wiggle; the Step button becomes the way to watch.
- The scene redraws from state, so Pause and Step are trivial and a tab switch can restore the picture from `setVials`/`setSupplies`.

What the picture must show (each of these was corrected during design; keep them):
1. A gantry rail across the top, a carriage, and a vertical guide rail that telescopes, so the pipette is always attached and the guide shortens when the pipette rises. Never a pipette floating on its own.
2. A complete pipette: plunger button that depresses and releases with aspirate and dispense, a barrel with a small display showing its size ("5 ml") and a blue band, a collar, a tip that visibly fills with the liquid it holds, shown relative to the 5 ml it can hold. Volumes above 5 ml take several trips between the reservoir and the vial.
3. Between moves the pipette rises only to a travel height just above the tallest obstacle, a few steps, never all the way up. It dips into reservoirs to just below the current liquid surface, so the tip always enters the liquid.
4. Dye and water are open reservoirs. Their liquid levels drop with each aspiration, in proportion to the volume taken.
5. A rack of 11 vials: the first (marked T) holds the target color, ten are tests, marked 1 to 10. Vials are glass tubes with a rim and a liquid surface. Each fills with 1 ml of dye first, then water, and its color changes as water is added using `dilutionRGB`.
6. A camera under the vial rack. To read, it slides under the target vial, lights up, slides under the test vial, lights up, then returns to the middle. A small status light on the carriage is green normally and amber while reading.
7. A back wall and a deck with a top surface and front edge, glass highlights on reservoirs and vials. Flat colors only. The scene uses its own physical colors, which do not change with the page theme.
8. The scene is an SVG with `role="img"` and an `aria-label` that is updated with the current state, for example "Pipette over vial 5, adding 9.3 millilitres of water".

## Engine contract (as built in Checkpoint A, approved 2026-11-28)
The shared lab code under `src/lab/` is generic: nothing assumes one input or particular liquids. Dilution is one experiment.
- `createLab({ makeProblem, config, buildScript, camera })` (`src/lab/engine.js`):
  - `makeProblem()` returns a problem instance (inputs with bounds and units, `evaluate`, `optimum`).
  - `config` has `capacity` ({liquid: ml}), `lowFraction`, `testVials`, `budget`, `startPoints` (one array per point) and `targetVial` ({liquid: ml}).
  - `buildScript({ vialIndex, x })` returns the robot actions for one test at point `x` (an array, one value per input). What a test needs from each reservoir is the sum of its `aspirate` actions.
  - `camera(x)` returns what the camera reports; it is passed on in the `camera` event.
  - The dilution wiring is `src/lab/dilution/lab.js`.
- Supplies (`src/lab/supplies.js`) work for any liquids: `createSupplies(capacity)`, `canRun(needsList)` over the tests of a proposal (one `{liquid: ml}` per test, or one object for one test) returning `{ok, short: [liquids], have, need}` with `need` the sum per liquid, `draw(liquid, ml)`, `refill`, `add(liquid, ml)`, `level`, `fraction`, `status`.
- Events, besides those listed in the build steps: `started` (settings, seed, starting points), `resumed`, `notice` (for example "Cancel the run first."), `emptied`, and `bound` (a proposal on a bound of an input).
- Supplies: one stop lists every short liquid, for the whole proposal (see the Supply rule). If one is short: "Out of dye. Test 5 needs 1.0 ml and the reservoir has 0.6 ml." If several are: "Out of dye and water. Refill both to continue." followed by the numbers for each, for example "Dye: test 7 needs 1.0 ml, the reservoir has 0.0 ml. Water: test 7 needs 11.2 ml, the reservoir has 0.0 ml." The proposal starts only when all of them are covered. While waiting, `lab.wait` is `{ reason: 'short', short, have, need, message, proposal }`; `addSupply(liquid, ml?)` refills to capacity, or adds `ml`, and checks again; enough sends `supplied`.
- `finish()` takes a finished run (`done`) back to `idle` so "Start a new run" works. The finished results stay on screen until the new run starts.
- A new run refuses to start until there are enough free vials, with a message that points to "Empty vials".
- With "same starting points" off, each run takes the next seed (1, 2, 3, ...). The first `[bo]` line of a run names the start and the seed: `start point 1 of 4: x=2.000 ml (fixed start, seed 1)`.
- Terminal lines: one aspirate/dispense pair per pipette trip, with " (trip 1 of 2)" when a transfer takes more than one. Number formats: moved volumes and x with 3 decimals, reservoir levels with 1 decimal, shown only on aspirate and refill lines (dispense lines have no level). On-screen counters use 1 decimal. Points with several inputs print as `(1.000, 2.500)`.
- When a proposal lands on a bound, the terminal adds one `[bo]` line, for example `proposal at lower bound (0 ml): expected improvement is highest in the unexplored region`. The optimizer is not changed.
- The fit line shows `jitter`, the GP's diagonal term (`JITTER`, exported from `src/surrogates/gp.js`), not measurement noise. The tag is `[camera]`.
- Until the concept pages exist, the nav lists only the pages that exist.

## Settings groups and equipment (N2 to N5)
Every setting sits in a numbered group on the Run tab, with a short label and a one-line hint: **1 Define** (Equipment; later Search range and Measurement noise), **2 Model** (surrogate; later Tell the model about the noise), **3 Strategy** (acquisition function; later Tests per round), **4 Initialize** (later Start from earlier tests).
- **Equipment** (1 Define): Vial size 5, 10, 20 or 30 ml (default 30) and Smallest pipette volume 0.1, 0.5 or 1 ml (default 0.1); the pipette still holds at most 5 ml. The water range is [smallest pipette volume, vial size - 1 ml of dye], shown as "Water range: 0.1 to 29 ml", with the hint "The vial must hold the dye and the water; the pipette cannot measure less than its smallest volume." A combination whose range excludes the 11 ml target (5 and 10 ml vials) is refused with a message that names the vials that work. The controls can change only when the lab is idle and the vials are empty; otherwise they are disabled and the reason is shown.
- **The run's range everywhere.** The fixed start [2, 25, 5, 18] (written for 0 to 30 ml) is scaled into the range and rounded to 0.01 ml (default: 2.03, 24.18, 4.92, 17.44). The surrogate, acquisition and Compare strip axes run from the range's low end to its high end on the same log1p scale, with ticks at both ends plus 1, 3 and 10 where they fit (other round values on a narrow range). The target line is drawn only when 11 ml is inside the range; "Show the answer" also draws the true (noise-free) color distance as a thin curve. The terminal's first line after the start says the setup, for example "[you] setup: water range 0.1 to 29 ml (30 ml vial, smallest pipette volume 0.1 ml)". The Compare record keeps `equipment` and `range`; records saved before N2 have neither and are drawn on 0 to 30 ml.
- **Search range** (1 Define, N3.1): Lowest water and Highest water (ml), default the full hardware range, with the hint "Narrow the search when you already know roughly where the answer is. It must stay inside the water range above, with at least 2 ml between the two." The setting is `searchRange: [lo, hi]` (absent for the full range). Validation: both numbers, inside the hardware range, lowest < highest, at least 2 ml apart; the message shows under the fields and Start run refuses with it. "Suggest from my tests" is active after a finished run: the tests with a color distance below 10, their lowest and highest water padded on each side by 20% of that span (at least 1 ml), rounded outward to 0.1 ml and clamped to the hardware range; the sentence says how. "Use this range" applies it; "Full range" undoes a narrowing. Changing the equipment resets the search range to the new full range. The starting design is scaled into the search range; the terminal's setup line says "narrowed from 0.1 to 29 ml". The plots show the last run's range until the next run starts.
- **Start from earlier tests** (4 Initialize, N3.2): a checkbox "Reuse the tests of the last run that lie inside the search range", a line such as "5 of the 10 tests from run 1 lie inside 7 to 16 ml. The next run starts from them and makes 10 new tests.", and the hint "Reused tests are already measured: they cost no vials, supplies or time and do not count against the 10-test budget. With at least one, the fixed starting design is skipped, because the model already has data." The setting is `reuse: { run, points: [{ x, y }] }`, recomputed from the last finished run whenever the box, the range or the equipment changes. The engine passes the points to the Optimizer as `initData`: they are model data (`opt.prior`, `opt.data`) but not part of `history`, so test numbers, vials and the budget count only new tests; `best` is the best new test, and the acquisition's incumbent (`best_f`) is the lowest value in all the data. A reused test outside the range is refused at start. The terminal shows "[reuse] 4 tests from run 1, already measured: 9.889 ml, ...; no starting design (seed 2)" and "starts=none (reusing 4 tests)". With a single reused test there is no model yet, so test 1 is a random pick. Reused tests are drawn hollow and marked R in the surrogate plot.
- **Compare with ranges and reused tests** (N3.3): the record keeps `settings.range` and, for a run that reused tests, `reused: { waters, ys }` (apart from its own `waters`/`ys`). The summary table adds "Search range" and "Reused tests" ("5, not counted"); the slot line says "10 of 10 tests, plus 5 reused. Range 7 to 16 ml."; the progress chart counts only new tests and adds a column R with a hollow marker at the best reused value; the strips and final models draw reused tests hollow, marked R (the final model is refit with them). The takeaway names runs that reused tests. Starting tests are "shared" only when no run reused tests. Run now has Lowest and Highest water and "Start from earlier tests" (none, or the tests of another slot's run inside the range); an invalid range or nothing to reuse is shown in the slot.
- **Measurement noise** (1 Define, N4.1): a slider "Noise on each reading" from 0 to 3 in steps of 0.25, shown as "no noise" or "noise sd 0.75", with the hint "Real cameras do not read the same color twice. Each reading gets random noise of this size (in color distance); the same run number gives the same noise." The setting is `noise`. At each camera action the engine draws Gaussian noise from its own stream (mulberry32 of the run's seed, separate from the optimizer's), adds it to the true color distance and keeps the result at or above 0 (`config.noiseFloor`); that measured value is what the optimizer records (`opt.step({ y })`). With noise 0 nothing is drawn, so runs are exactly as before. The terminal adds "[you] noise: each reading gets Gaussian noise with sd 0.75, from a stream seeded by the run (seed 2)" and the camera line reads "dE76=2.41 (measured, noise sd 0.75)"; the true value is not printed (it is the curve under "Show the answer"). The record keeps `noise` and `seed` when noise > 0.
- **Tell the model about the noise** (2 Model, N4.2): a checkbox under the surrogate, shown only when noise > 0 and a model is used, on by default (setting `noiseTold`). Hint: "On: the model knows readings are noisy and smooths through them. Off: the model trusts every reading, so it bends its curve through the noise." On: the Optimizer's `modelNoise` (passed to the GP as `noiseSd`, the existing option in src/surrogates/gp.js) is the noise level; off: 0, jitter only. The fit line reads "fit GP(kernel=RBF, lengthscale=0.15, noise=1.5) on n=4" or "... jitter=1e-4) ...", and the noise setup line ends "the model is told" or "the model is not told (it treats readings as exact)". The record keeps `noiseTold`. Measured (seed 2, noise 1.5, after 10 tests): mean band sd at the tested points 0.99 told, against 0.22 with noise 0.
- **Best value under noise** (N4.3): with noise > 0 the readouts show "Best seen" (the lowest reading) and "Model's pick" ("10.7 ml, 0.3 ± 1.4": where the model mean is lowest on a 401-point grid, its predicted value ± 2 sd; `opt.modelPick()`). The surrogate plot marks the pick with an amber diamond (hover: its prediction, and with "Show the answer" its true value). The finished-run line says "Run finished. Model's pick: 10.7 ml, predicted color distance 0.3 ± 1.4. Best seen: 0.0 at test 6. With noise the model's pick is the answer; the lowest reading may be luck." The summary and the record (`modelPick: { water, mean, sd }`) carry the pick. EI's reference value (best_f) under noise is the lowest model mean at the tested points (Optimizer `incumbent: 'mean'`, `incumbentValue()`), not the lowest raw reading, which noise biases low; without noise it is the lowest reading, as before.
- **Plots under noise** (N4.4): the band comes from the GP with `noiseSd`, so with the toggle on it is wider at the tested points (tested); "Show the answer" draws the true noise-free curve (thin dashed) during and after a run, and the model's pick with its true value. Screenshot states `noise` and `reuse` in scripts/lab-shots.mjs.
- **Compare under noise** (N4.5): the record keeps `noise`, `noiseTold`, `seed` and `modelPick`. Run now has Measurement noise (none, sd 0.25 to 3), Seed and "Tell the model about the noise". Presets "Compare noise: none, small, large" (sd 0, 0.75, 2; told; seed 1) and "Compare model told / not told about noise" (sd 1.5 told, sd 1.5 not told, and the same run without noise for reference). When any run had noise, the table adds "Measurement noise" and leads with "Answer (model's pick under noise)", and the takeaway compares answers by their true distance: "Judged by each run's answer (the model's pick when there is noise, else the best test): Run A 10.7 ml (true distance 0.35), ... Run C's answer is closest to the target." The final models are refit as the run was (noiseSd when told) and mark the pick. The progress chart still plots readings (best seen).

## Run states
`idle` -> `running` -> `done`; `running` <-> `paused`; `running` -> `waiting` (supplies) -> `running`; `waiting` <-> `paused` (resume returns to the wait); `running` or `paused` or `waiting` -> `cancelled` (then reset to `idle`). Only these transitions are legal and all are unit tested.

## Not in scope for this lab
Two-dye and ten-dye problems, the benchmark problems, the Home page redesign, the problem picker, accounts, server code, real chemistry claims.
