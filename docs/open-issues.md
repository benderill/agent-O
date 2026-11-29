# Open issues

## Lab simplified (S1 to S7, 2026-11-29)
- **Removed:** equipment, search range, warm start, batches (see docs/lab-spec.md, "Run tab controls"). The N2, N3 and N5 entries below are history. They no longer describe the lab.
- **Old saved runs** are kept in localStorage under `optlive.dilution.runs.v1` but not read (the key is now v2). A visitor who had runs saved sees an empty Compare tab once. No migration was written, because a v1 record could carry a range or reused tests that the page can no longer draw.
- **Manual ℓ in Ax.** The Code tab says how to fix the length scale in BoTorch, but the generated notebook keeps Ax's fitted default. Adding a Manual variant to the notebook would need a custom model in the script (not done).
- **The fixed note repeats** the bench facts in every state. It is short, but a returning visitor may find it redundant; it could fold after the first run.
- **CI on Node 22** still fails the three baseline comparisons by the last digit (see below). Not changed here.

## Lab: dilution (L0 summary, 2026-11-28)

Baseline at L0: `npm test` 41 of 41 passed; `npm run check` passed (the lesson's known layout issues only, below).

Plan in ten lines:
1. A: pure engine under `src/lab/`: fixed starts (`initX` in the optimizer), constants, supplies, robot script, run engine with the state machine and events, log formatter. All tested with `node --test`, no DOM.
2. B: `lab/dilution.html` in the new design (`css/site.css`), controls, gauges, SVG plots, terminal, readouts, no animation yet.
3. C: port `docs/reference/robot-scene.html` to `src/lab/dilution/scene.js` and drive it from the engine's scripts.
4. D: saved runs (localStorage), the Compare tab, Code tab link, phone layout and accessibility, quality loop.
5. E: three concept pages after checking every Honegumi/BoTorch statement in the installed packages.
6. F: Ax script and notebook moved to 10 trials (and the same starts, if Ax 0.4.3 allows), Code page restyle, then the old workspace sends dilution visitors to the lab.
7. Reused unchanged: optimizer loop, GP surrogates, EI/PI/UCB, `dilution.js` and `color-model.js`.
8. Old pages keep `css/style.css` until a later restyle.
9. Every step is committed as `lab: L<n> <title>` with `npm test` green.
10. Work stops for approval after each checkpoint (A to F).

Resolved at Checkpoint A (owner, 2026-11-28). All of these are now written into docs/lab-spec.md, "Engine contract (as built)":
- `JITTER` is exported from `src/surrogates/gp.js` and read in `src/lab/config.js`. The terminal shows `jitter=1e-4` and `[camera]`; the mockup's `noise=1e-4` and `[cam]` were wrong.
- `finish()` returns `done` to `idle`; a new run needs empty vials and the message points to "Empty vials"; seeds count up and appear on the first `[bo]` line; reservoir levels 1 decimal, moved volumes 3 (terminal only); one aspirate/dispense pair per pipette trip (was four bench lines per test, before the 5 ml pipette limit); the nav lists only pages that exist.
- Both shortages in one stop; no reservoir level on dispense lines; a `[bo]` note when a proposal lands on a bound.
- The extra events (`started`, `resumed`, `notice`, `emptied`, `bound`) and `createLab({ makeProblem, config, buildScript, camera })` are approved. The shared lab code is generic (points are arrays, supplies are keyed by liquid).
- "Home" in the footer links to `../`, which since Checkpoint P is the new main page (`index.html`). The old workspace is `app.html`.

Checkpoint B notes (decided, tell the owner):
- **Colors beyond the design spec's eight.** The board itself uses red `#a32d2d` (Cancel), a field border `#c9d1d7` and three terminal tag colors, and the spec asks for an amber "low" gauge. These are defined once in `css/site.css` as extra roles: `--danger`, `--warn` (`#8a5300`, 6.2:1 on mist), `--line`, `--field`, `--term-*`. The gauges use steel blue, not the board's physical dye blue, because only the scene may use physical colors.
- **Plots.** The y axis stops at a color distance of 40: the 0 ml test (about 88) would otherwise flatten everything near the target. Higher points sit on the top edge with their value, as "6 (89)", and the curve and band are clipped. Point numbers that would overlap are left out; every point keeps a hover title with its test number, water and color distance. Until test 5 the acquisition panel says the first 4 tests are the starting design; after the run it says the run is finished. "Show the answer" sits under the surrogate plot.
- **"About surrogate models / acquisition functions" links** under the plots are left out until those pages exist (checkpoint E), like the nav.

Supply check on proposals (decided 2026-11-28, tell the owner):
- **Pause during a wait.** The owner asked that Pause works during a wait; the state list had no such move. Added `waiting` <-> `paused`; resume returns to the wait, which checks the supplies again.
- **Partial additions.** The Add buttons fill to capacity, as before. `addSupply(liquid, ml)` takes an optional amount (capped at capacity, counted as a refill) for tests and later use. So in the page a partial addition is refilling one liquid of two.
- **Updates while waiting.** After an addition the engine checks again and sends a new `short` only when the numbers change, so the banner updates and the terminal does not repeat itself. Enough sends `supplied`.
- **Starting tests checked once.** The four starting tests are checked together before test 1; tests 2 to 4 then get the per-test check only.
- **The gauge word** names the proposal: "Too little for the starting tests" or "Too little for the next test".
- **(Obsolete since S1: batches were removed.) Open for G6 (batches).** A proposal that needs more than a reservoir holds can never run. Today it cannot happen (four starts of at most 30 ml need at most 120 ml, the water capacity), but a batch round could; G6 should cap the round or say so.

Pipette volume limit (2026-11-28):
- **Animation time grows with the trips.** The pipette holds 5 ml, so a test takes 1 dye trip plus ceil(water / 5) water trips: up to 7 trips for 30 ml, against 2 before. The scene (checkpoint C) will play every trip, so a test with a lot of water takes noticeably longer to watch. Speed per action, or a shorter move between trips, may be needed.
- **Supplies keep 1e-9 ml.** With several trips per test, rounding each draw to 1e-6 ml let the water used drift from the sum of the tests by up to about 1e-5 ml. Levels are now kept to 1e-9 ml (comparisons allow 1e-7), so the totals are unchanged.

Compare tab (Part 4, 2026-11-28):
- **Where runCampaign lives.** The step names src/lab/campaign.js. The generic part is there (`runHeadless(makeLab, settings, { seed })`, the real engine with an instant stand-in for the robot); the dilution `runCampaign(settings)` that returns the Compare record is src/lab/dilution/campaign.js, so the shared code has no dilution in it.
- **Seeds.** `start({ seed })` takes an optional seed for headless runs (the random-search reference uses seeds 1 to 20). Without it, seeds count up as before. Run now uses the engine's first seed, 1, so the same settings always give the same run; the seed only matters for random search.
- **Use a saved lab run (question).** Saved lab runs already sit in slots (D1 keeps at most three runs). The select in a slot therefore lists lab runs in the other slots and moves the chosen one into this slot, swapping with what is there. If the intent was a separate archive of lab runs beyond the three slots, D1 needs more storage; say so.
- **No View in Lab, no same-start checkbox.** Part 4 lists the slot controls; the board's View in Lab and the same-starting-points checkbox are not in it, so they are not built (the checkbox belongs to the starting-design work, S).
- **Progress chart on a log scale.** The differences that matter are below 2 (0.06, 0.21, 1.4); on a linear 0 to 40 axis they would sit in the bottom few pixels. The axis says "log scale".
- **The margin ξ preset ties** (was "exploration", renamed in S4). With xi 0.01, 0.1 and 0.5 all three first get below 2 at test 5 (the first model pick is near 10 ml for all), so the sentence reads "All three got below 2 at test 5." The runs differ a lot afterwards (best 0.21, 1.52 and 0.62; xi = 0.5 spends four tests at almost 0 ml). The summary table shows it; the sentence rule could add the best value when runs tie.
- **A proposal that needs more than a full reservoir** can never run. The page cannot reach it with the dilution capacities, but a headless campaign now stops at once with "The run cannot go on: ... Even a full reservoir is not enough." instead of waiting forever. The engine itself still just waits (see the G6 note above).

Robot animation (Checkpoint C, 2026-11-28):
- **Engine: next() and complete() are allowed while paused.** Pause only stops the animation clock, so with the scene the engine may prepare and finish a test while paused, and Step can cross from one test into the next. Two lines of the illegal-transitions test changed accordingly. The state moves themselves are unchanged. The old stand-in player (?speed=<number>) still waits while paused.
- **Vial numbers on the base strip.** In the prototype the numbers sit above the vials, in the pipette's path, so the pipette covered a number whenever it dipped. They now sit on the base strip under the rack, where nothing moves.
- **Pale mixes get a meniscus line.** A vial with 25 ml of water is almost white (dilutionRGB) and looked empty; a slightly darker surface rim keeps it visible without changing its color.
- **1x run time: 160 s, about 10 s over the 2.5 min target.** One trip 3.8 s and a typical test 14.4 s meet their targets; the starting tests take many trips (25 ml is 5 trips, 18 ml is 4). Proposal, not made: moves of 500 ms instead of 600 ms (about 152 s), or 450 ms (about 147 s). Tell me which.
- **Small text in the scene on a phone.** At 400 px the reservoir amounts in the scene are about 5 px; the gauges above show the same numbers. The vial numbers are 13 px tall (9.4 px font).
- **Target label.** The prototype's separate "Target" label sat where the tip travels; the target is the vial marked T, explained in the caption under the rack.

Next build, N2 to N5 (decided while working; also in docs/next-build-progress.md):
- **N2: the default run is no longer today's run.** The plan makes the default water range [0.1, 29] (smallest pipette volume to vial size minus the dye) while asking that vial 30 "behaves exactly as today", whose range is [0, 30]. Both cannot hold. Decision: the engine is unchanged, so a run set to today's bounds ([0, 30], the setting `bounds`) reproduces the runs recorded before N2 exactly (tests/fixtures/baseline-runs.json, tested); the default run is new. The older tests of engine mechanics are pinned to today's range through tests/helpers/today.js so they keep checking the same numbers.
- **N2: a 10 ml vial is refused, so "a 10 ml vial run completes" uses 20 ml.** A 10 ml vial holds at most 9 ml of water, which excludes the 11 ml target; the plan and the owner's decision say such equipment is refused. The smaller-vial run that completes is the 20 ml vial.
- **N2: the scaled start.** The fixed start [2, 25, 5, 18] is written for 0 to 30 ml (config.startBase) and scaled to the run's range, rounded to 2 decimals (the plan's "pipette resolution, 2 decimals" read as 0.01 ml). With the default range it is 2.03, 24.18, 4.92 and 17.44 ml.
- **N3.1: the suggestion's padding.** "Padded by 20%" is read as 20% of the span of the good tests on each side. With one good test (or two close ones) that is almost nothing, so the padding is at least 1 ml, and the result is rounded outward to 0.1 ml and kept at least 2 ml wide, so a suggestion always passes the validation.
- **N3.1: a narrowed range may leave out 11 ml.** The target vial is made from the equipment, not from the search range, so the run still works; it just cannot find the target. It is allowed (a student can learn from it); only the equipment rule refuses.
- **N3.1: equipment change resets the search range** to the new full range, since the old numbers may lie outside it.
- **N3.1: plots after a run.** The plots keep showing the last run on its own range until the next run starts; before any run they follow the settings.
- **N3.2: reuse all tests inside the range, not a checkbox list.** The plan allows either; one checkbox that reuses every test of the last run inside the new range is simpler on a phone and matches the acceptance ("reuse 4 tests" in [7, 16]). The line says how many qualify.
- **N3.2: reused tests sit beside the history, not in it.** The Optimizer keeps them in `prior`; `history`, test numbers, vials and the budget count only new tests, as the plan asks. "Best so far" and the run's best are the best new test (so a run is judged on what it measured); EI's incumbent uses all data, which is what the model should improve on.
- **N3.2: one reused test.** A GP needs two points, so with one reused test the first new test is a random pick (the terminal says "random"). Not refused, because it still works.
- **N3.2: the [reuse] line carries the seed** ("... no starting design (seed 2)"), since the start-point line that used to carry it is skipped.
- **N3.2 acceptance numbers.** Default run (full range): best at test 5 is 1.62. Narrowed to [7, 16], reusing the first 4 of its 5 tests inside that range (9.89, 11.05, 12.11, 11.67 ml): the first model pick is test 1 (10.79 ml, 0.29), best at test 5 is 0.29.
- **N3.3: Run now reuses another slot's run.** "Reuse earlier tests" in a slot means the tests of a run in another slot (its own tests, not the ones it reused), filtered to the slot's range. Run now uses the default equipment (30 ml vial, 0.1 ml pipette); equipment is not a slot control.
- **N3.3: the progress chart's R column** shows the best reused value per run as a hollow marker; the line itself starts at test 1, so the x axis counts only new tests.
- **N4.1: the noise is drawn by the engine, not the Optimizer.** The camera line comes before the optimizer records the test, so the engine draws the noise at the camera action and hands the measured value to `opt.step({ y })`. The Optimizer's older `noise` option (used by the old workspace) is untouched. The stream is seeded by the run's seed, so Compare runs repeat exactly.
- **N4.1: "the true value only under Show the answer"** is read as: the terminal never prints the true value (a log line cannot change afterwards); "Show the answer" draws the true curve in the plot, and N4.3 shows the true value of the model's pick there.
- **N4.3: the pick rule also applies when the model is not told.** Then the model passes through every reading, so its lowest mean is close to the lowest reading; the rule is the same, the numbers show the difference.
- **N4.4: "the band widens with noise" holds at the tested points, not everywhere.** Measured (seed 2, after 10 tests): band width (4 sd) at the tested points 3.9 told against 0.9 with noise 0. Averaged over the whole axis it is the other way round (10.8 told against 30.2), because without noise the fitted length-scale is short and the band balloons between tests; with noise it is longer and smoother. The test checks the plan's claim (at a tested point) and this note records the rest.
- **N4.5: the told / not told preset has a third slot**, the same run without noise, so all three slots are filled (a preset replaces three) and students see what noise costs.
- **N4.5: a noise-free run's answer in a mixed comparison** is the water of its lowest reading (its readings are exact). Answers are scored by the true color distance at that water, which only the page knows (like "Show the answer").
- **N4.5: the progress chart still plots readings** (best seen). Under noise those can dip below what the model believes; the takeaway and the table use the picks.
- **N4 report (scripts/noise-report.mjs, tested).** Noise sd 1.5, seeds 1 to 20, GP RBF + EI, default equipment. Distance of the model's pick from 11 ml: median 0.40 ml told, 0.78 ml not told (worst 1.20 ml against 7.99 ml). True color distance at the pick: median 0.55 told, 0.98 not told. The lowest reading's water: median 0.40 ml told, 0.61 ml not told.
- **(Mostly resolved by S2 and S3, which removed range and reuse.) Run now cards are long**: with range, reuse, noise, seed and the toggle, Run now is 9 Tab stops below the surrogate select. A "More settings" disclosure could fold the N3/N4 fields.
- **N5.1: rounds include the starting tests.** The plan's "10 = 3+3+3+1" is read literally: the rounds split all ten tests, so with 3 per round the fixed start fills round 1 (tests 1 to 3) and the first slot of round 2 (test 4), whose other two tests are model picks made from three data points. The alternative (the four starting tests first, then rounds over six) would give 4, 3, 3.
- **N5.2: a minimum spacing in a round.** With a confident model the believer's EI collapses next to a believed point but still peaks right beside it (after six tests the three picks were 0.1 ml apart: 11.7, 11.8 and 11.6 ml). Besides the believer, a believed point now rules out candidates within 0.02 of the unit axis (about 0.3 ml near 11 ml), so a round makes three distinct vials. The believer also lowers EI's reference value to the believed means, as the method does.
- **N5.3: fits per round.** "Not refit between tests of a round" is tested by counting fits to real data: batch 3 makes 3 (rounds 2 to 4), batch 2 makes 4 (rounds 2 to 5), batch 1 refits after every test. Inside a round the plots ask the model again and get the frozen one.
- **N5 report: first test below 2, default settings** (GP RBF + EI, 30 ml vial, seed 1): batch 1 at test 5, batch 2 at test 5, batch 3 at test 7 (best 0.06, 0.06 and 0.48).

## Site pages (Checkpoint P, docs/site-pages-progress.md)

- **For you to decide: the step order differs from the lab.** The site path is 1 Define, 2 Initialize, 3 Choose your model, 4 Choose your acquisition function, 5 Design. The lab's control groups are 1 Define, 2 Model, 3 Strategy, 4 Initialize. The lab was not changed, as asked. Options: renumber the lab's groups to match (Initialize second), or keep the lab's order because Initialize settings depend on the range set in Define and the model choice.
- **P1: a placeholder main page in the move step.** `git mv index.html app.html` leaves the site root empty, which breaks every "Home" link and the GitHub Pages root. P1 therefore adds a short `index.html` with the shared header and footer; P2 fills it.
- **P1: the shared header is static HTML in each page, checked by a test.** Writing it into each page keeps the nav working without JavaScript. `tests/site.test.js` checks that every site page has the same brand, the nav entries of `NAV` in `src/site/site.js` whose page exists, in order, `aria-current="page"` on the current one only, and the lab footer.
- **P1: the old workspace keeps its own header.** `app.html` is the old workspace and keeps its old look (`css/style.css`); its brand link now reaches the new main page.
- **P2: step cards before their pages exist.** A card links only once its page exists; until then it reads "Page coming soon". P5 to P7 turn the cards into links.
- **P3: SITE_URL written once.** The URL under the QR code is filled in by `src/site/home.js`; the HTML fallback text is "Optimization Live". pngjs was added as a devDependency to read the PNG for jsQR. CI installs the devDependencies (`npm ci`).
- **P4: the robot loop runs at 3x as asked, so a test takes 5 to 10 s, not 5 s.** The 25 ml and 18 ml tests need five and four pipette trips. To make every test about 5 s the speed would have to be about 5x, or the loop could skip the trips.
- **P4: the main page loads gp.js (about 3 KB) through buildScript's constants.** Moving `JITTER` out of `src/lab/config.js`'s import would avoid it, but that is a lab change, so it was left.
- **P5: the problem list needs JavaScript.** It is drawn from `PROBLEMS` in `src/site/site.js` so both pages share one component; without JavaScript the pages say so.
- **P5: planned problems on the Design page are focusable** (`role="link" aria-disabled="true" tabindex="0"`) so the visual follows keyboard focus as well as hover.
- **CI has been red since N2.2 on Node 22 only** (before Checkpoint P): `lab-bounds`, `lab-batch` and `lab-noise` compare runs with the recorded baseline exactly, and Node 22 differs in the last digit (1.139255279005256 against 1.1392552790052586). Node 18 and 20 and the local Node 26 pass. A tolerance of 1e-9 in those three comparisons would fix it; it was left because it is lab test code outside Checkpoint P.
- **P7: the acquisition figure runs on 0 to 30 ml**, the problem's own range, not the lab's default 0.1 to 29 ml; the starting tests are written for 0 to 30 ml.
- **P7: score panels are stacked under the model panel**, sharing its x axis, so the dashed pick lines line up; "three small panels below it" was read as three rows.
- **P7: MathML rendering differs between browsers**; each formula also has a plain-text line.
- The Model page figures use src/site/water-axis.js (log axis, WATER_TICKS); done in the Model page job.
- Model page: the Python file and the flowchart now number the steps the same way (fixed in F1).
- **Water axes that do not say log** (docs/axis-audit.md): the lab Run and Compare plots are on the log1p scale but titled "Water added (ml)" (the lab was not to be changed in the Initialize job; a one-word title change in src/lab/dilution/plots.js would fix it). The older workspace (app.html, src/ui/plots.js) and the older lesson (lessons/surrogate-acquisition.html) draw water on a linear axis. For you to decide.

Problems found by the quality checks (`npm run check`) that are not fixed yet.

## Lesson page (`lessons/surrogate-acquisition.html`)

The lesson was not part of the dilution-page work, so it has not been restyled. `npm run check -- --page lesson` reports:

- The selects `#aModel` and `#bSel` are 37 px tall, and the "Show the true curve" checkbox labels are 24 px tall, at 400 px width. Tap targets should be about 44 px.
- The quiz and step buttons are 43 px tall, just under 44 px.
- The page has its own header and does not share the site header.

## Not built yet (from docs/build-plan.md)

- Home page, two-dye and ten-dye problems, Rosenbrock and ridge benchmarks, and their Ax pages.
- The header's "Take it to Ax" link goes straight to the dilution page, because there is only one Ax page.
