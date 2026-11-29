# Next build progress (N2 to N5, then Simplify S1 to S7)

To resume: "continue from docs/next-build-progress.md". The current work is the **Simplify (S1 to S7)** section below
(brief: lab-simplify-prompt.md).

The plan is `docs/next-build.md` (the owner's message, saved verbatim). This file says where the work stands, so a
fresh session can continue from it alone. Working mode, in short: one commit per step (`lab: N<k>.<n> <title>`);
after every commit run `npm test` and `npm run check` and push only if both pass; update this file with every step;
decide instead of asking (record it below and in `docs/open-issues.md`); stop only when N2 to N5 and
`docs/next-build-report.md` are pushed, or after two failed attempts at an acceptance check.

## How to run things (Windows, this machine)
- Node: `export PATH="$LOCALAPPDATA/Programs/node-v26.13.1-win-x64:$PATH"` in Git Bash, then `npm test`,
  `node scripts/check-site.mjs --no-shots` (the full browser check, about 5 minutes), `git push`.
- GitHub CLI: `$LOCALAPPDATA/Programs/gh/bin/gh.exe` (logged in as benderill).
- Screenshots: `node scripts/lab-shots.mjs`, `node scripts/compare-shots.mjs`, `node scripts/scene-shots.mjs`.
- Commit only after `npm test` and the browser check both exit 0 (do not pipe the check through `tail` before `&&`).

## Simplify (S1 to S7)

Brief: take back equipment, search range, warm start and batch; tabs for the model and the acquisition function; a
length scale setting (Auto or Manual); a new Run tab layout. Design: `docs/design/lab-run-board.png` and
`docs/design/lab-tabs-board.png`. One commit per step ("lab: S<n> <title>"), wip commits ("lab: S<n> wip") when a
step is half done; push when `npm test` and `npm run check` pass.

**Now:** all of S1 to S7 are done. Half-finished work: none.

| Step | What | State | Commit |
| --- | --- | --- | --- |
| S0 | Design images and this table | done | b02a057 |
| S1 | Remove batch (tests per round) | done | 56b6d7c |
| S2 | Remove start from earlier tests (warm start) | done | 68b0fe3 |
| S3 | Remove the search range and the equipment | done | 83063f2 |
| S4 | Tabs for the model and the acquisition function | done | 639a32d |
| S5 | The length scale ℓ as a hyperparameter | done | ff96086 |
| S6 | Layout of the Run tab | done | 9c0b3b1 |
| S7 | Saved runs, Code tab, docs, report | done | (next commit) |

### Simplify decisions

1. **The two board images were not attached to the brief**, so they were rendered from the mockup canvas: the boards "Lab: dilution" (Dilution.dc.html) and "Lab: optimizer controls, every tab" (DilutionTabs.dc.html) were opened in headless Chromium at 1280 px (their styles are all inline) and saved full-page as `docs/design/lab-run-board.png` and `docs/design/lab-tabs-board.png`.
2. **Text and image agree** on the structure and wording checked so far (column titles and subtitles, tab labels, Margin ξ and Uncertainty weight κ, Auto | Manual, the bench buttons in the order Add dye, Add water, Empty vials, Start run, Pause, Cancel run, the readout cards, and "Fixed by the bench. 1 ml of dye per test, 0 to 30 ml of water, searched in full automatically."). The tabs board's random-search panel words the bench note differently ("1 ml of dye per test, and 0 to 30 ml of water. The whole water range is searched, automatically."); the Run board and the brief agree on the shorter wording, which is used.
3. **S1 by revert**: git revert --no-commit of eaf1ccc, bd342f1, 3bb7637 and ebe405c (newest first). Code conflicts: none. The docs that conflicted (this file, quality-log, open-issues) were kept as they are and are updated by hand in S7. Kept from HEAD on purpose: `src/surrogates/gp.js` (N5.2 added the `lengthscale` option to fit, which the Model and Initialize pages use and S5 needs) and the noise screenshots compare-told-*.png, which N5.4 had added but belong to the noise preset. Gone: src/lab/rounds.js, src/lab/ui/batch-controls.js, Optimizer.proposeBatch, BATCH_SPACING, fits and modelLimit, the engine's round planning and deferred refit, the batch preset, row and chart marks in Compare, tests lab-batch, lab-believer and lab-rounds. Nothing outside the lab used them (grep).
4. **Docs and the grep rule**: the names of the removed features stay in history documents (next-build.md, next-build-report.md, this file's history, quality-log, open-issues entries that say they were taken back), as the brief itself asks for a note in next-build.md; they are removed from every document that describes the current lab (lab-spec, README, the Ax page) in S7.
5. **S2 by hand.** Reverting dcec082 conflicted in five code files with the noise work (N4), so warm start was removed by hand: the engine's reuse path and [reuse] terminal line, reuse-controls.js and its fieldset, the reused field of records and summaries, the R column, hollow dots and reused rows in Compare, Run now's "Start from earlier tests", the checks and the lab-reuse tests. The range parts of N3.3 stay until S3.
6. **initData stays in the Optimizer** because the Acquisition, Problems and Model pages use it; its points are now tagged source "prior" (was "reused"), and its test moved to tests/optimizer-initx.test.js.
7. **The Problems and Initialize tile "Earlier tests: None"** now reads "each run starts fresh" instead of "reuse after a run", since the lab no longer reuses tests.
8. **S3 by hand**, for the same reason as S2 (the N2 and N3.1 commits overlap the noise work). Gone: equipment.js, equipment-controls.js, range.js, range-controls.js, the validate and setup-line hooks of the dilution lab, startBase and scaleStart (the start is [2, 25, 5, 18] as written), the `bounds` setting that pinned "today's" range, Run now's Lowest/Highest water, the Compare "Search range" row and the "Range … ml" note, and the tests lab-bounds, lab-equipment and lab-range. The run's range is the problem's own, 0 to 30 ml on the log1p axis; DILUTION_LAB.capacity stays { dye: 20, water: 120 }.
9. **Saved-run fields after S1 to S3**: `settings.batch` (S1), `reused` (S2), `settings.equipment` and `settings.range` (S3) are no longer written; the rest of the record is unchanged. Older records that carry them are dealt with in S7 (a new storage key).
10. **Baselines**: with the range back at 0 to 30 ml and the start unscaled, the lab again reproduces the runs recorded before N2 exactly: the remaining baseline test (lab-noise, "noise 0 reproduces the runs recorded before N2 exactly") passes without pinning any range. The N4 noise report moved with the range (median distance of the pick from 11 ml: told 0.31 ml, not told 0.74 ml, was 0.40 and 0.78 on 0.1 to 29 ml); its test now pins the new values, and the told model is still clearly better.
11. **The site pages keep their own sandbox range** (BOUNDS = 0.1 to 29 ml in src/site/init-designs.js, used by the Initialize and Model pages), so those pages' numbers do not change; they no longer import the lab's equipment. The Problems page's Define tiles now show the lab's range from the problem itself: Lower bound "0 ml, no water at all", Upper bound "30 ml, searched in full".
12. **S4: the tabs** (src/lab/ui/model-tabs.js) are built from the registries: model tabs read "Gaussian process / RBF", "Gaussian process / Matérn 5/2", "No model / random search" (split from the registry labels); acquisition tabs read the name over EI, PI or UCB. Automatic activation: selecting a tab (click, Left/Right, Home, End) changes the setting at once. Locked during a run with aria-disabled and grey; the acquisition tabs are also aria-disabled with random search, and its panel says "Random search has no acquisition function: it picks any spot." The model panel holds "Tell the model about the noise" (shown only with noise above 0 and a GP; its explanatory line was removed, as the brief asks); for random search, or a GP without noise, the panel is an empty strip under the tabs. The S4 page already uses the three-column grid of S6 (Model, Acquisition function, Run with the noise slider); the run line stays below it until S6 moves it to the bench.
13. **S4: neutral names**: "Margin ξ" and "Uncertainty weight κ" in the registry (and so everywhere it is read), in the old lesson page and in the docs example (a made-up parameter, now "Weight β"). In the lab the Compare preset "Compare exploration settings" became "Compare margin ξ: 0.01, 0.1, 0.5" (id margin), and the terminal's line at a range edge now says "is highest at the edge of the range" instead of "in the unexplored region". The registry's one-line descriptions (shown only in the older workspace, app.html) were left as they are.
14. **S5: `lengthscale` is an engine setting**, 'auto' (default) or a positive number; anything else is refused. The Optimizer takes `lengthscale` and, when set, passes it to the GP's fit (which then skips its grid search); 'auto' is exactly the old behavior, so every recorded run reproduces (tested against the baselines). Random search never fits, so it ignores the setting. `runCampaign` passes it through, so Run now could use it later; Run now itself has no ℓ field (the brief adds none).
15. **S5: the control** sits in the Run column under the noise slider: "Hyperparameter: length scale ℓ", Auto | Manual as two pressed/unpressed buttons, the hint line, and in Manual a slider (0.05 to 1, step 0.05, default 0.25) with its value. With random search the buttons and slider are disabled and the hint says why ("Random search has no model, so it has no length scale."); during a run they are locked. The surrogate plot gets a caption after each fit ("ℓ = 0.31, chosen by the data" or "ℓ = 0.25, set by you"), cleared when a run starts or is cancelled.
16. **S5: record and Compare**: a saved run stores `settings.lengthscale` ('auto' or the number) and, for a GP, `fittedLengthscale` (the last fit's ℓ). Compare's table has a "Length scale ℓ" row after Acquisition: "auto (0.31)", the value set ("0.25"), or "none (no model)" for random search. Records without the field read as auto. Also fixed: a duplicate id (the S4 column heading and the acquisition plot both used hAcq; the column's is now hAcqCol).
17. **S6: page order** follows the board: Optimizer controls (full width, three columns 1.15 : 1.15 : 0.9, one column under 800 px), Bench controls (full width), then the stage, the terminal and the band. The bench row has the gauges (flex 1 1 340 px) and the buttons (flex 2 1 640 px) in the order Add dye, Add water, Empty vials, Start run (primary), Pause, Cancel run (danger outline). Under it: the run line ("Budget 10 tests. The first 4 are the starting design.", "Run in progress. Budget 10 tests.", "Run finished: n of 10 tests." with Save to Compare and Start a new run, and Cancel run's inline confirmation), then the note "Fixed by the bench. 1 ml of dye per test, 0 to 30 ml of water, searched in full automatically." in every state. The old run line, the lock note and the save note under the optimizer are gone; locking shows only on the greyed, aria-disabled tabs and controls.
18. **S6: Start run after a finished run** first clears the finished run (as Start a new run does) and then starts; with full vials it shows the existing "Press Empty vials first" message.
19. **S6: Step and Speed stay** (they belong to the robot scene, which is kept): Step appears in the bench row only while paused; the Speed select moved to the Lab heading, next to "Test n of 10", so the bench row matches the board.
20. **S6: readouts** are larger: the status line at 17 px with 14 px progress dots and "Test n of 10" at its end, then cards for Mixed and Target (76 px swatches, role=img as before), Color distance and Best so far (44 px serif numbers with "lower is better" and "lowest color distance"; "lowest reading" under noise). Under noise a fifth card shows the model's pick (a 2 by 2 grid under 600 px). The noise slider's explanatory paragraph was removed (the Run column holds only the slider and the length scale control). Screenshots: `node scripts/lab-shots.mjs` now writes every state at 1280, 1024, 768 and 390 px (lab-state-<state>-<width>.png); the old 400 px files are gone.

21. **S7: saved runs** use the key `optlive.dilution.runs.v2`. Runs under v1 stay in localStorage but are not read. No migration: a v1 record may carry a range or reused tests that the page no longer draws.
22. **S7: "src/lab/dilution/script.js"** in the brief is the robot's action script for one test (move, dip, aspirate...). It never held equipment, range, batch or reuse text once S3 was done (the pipette's 5 ml limit is the bench's and stays), so nothing changed there or in tests/lab-script.test.js. The Code tab's text is ax/dilution.html. Its mapping had no rows for the removed features; it now names the tabs, margin ξ and uncertainty weight κ (with BoTorch's β), and the length scale (Auto: nothing to add; Manual: fix the kernel's length scale, for example 0.25).
23. **S7: stale screenshots** removed: lab-state-reuse-1280.png, compare-reuse-*, compare-preset-exploration-* (now compare-preset-margin-*). compare-told-* stays (that preset is kept).

## Status (N2 to N5, finished)
- Last completed step: Report.
- Step in progress: none.
- Next action: None. N2 to N5 and docs/next-build-report.md are done and pushed; the working mode says to stop here. Open items for a later build are listed at the end of the report.

## Steps
| Step | Title | State |
| --- | --- | --- |
| N2.0 | Save the plan, capture a baseline | done |
| N2.1 | Equipment controls | done |
| N2.2 | Engine and config (bounds, target-reachable rule, scaled start) | done |
| N2.3 | Plots and terminal follow the range | done |
| N3.1 | Narrowing controls and the suggestion | done |
| N3.2 | Reuse earlier tests (initData) | done |
| N3.3 | Compare: range and reused tests | done |
| N4.1 | Noise control (seeded, never below 0) | done |
| N4.2 | Tell the model about the noise (noiseSd) | done |
| N4.3 | Best seen and the model's pick | done |
| N4.4 | Plots under noise (band, true curve) | done |
| N4.5 | Compare and presets for noise | done |
| N5.1 | Tests per round control and plan | done |
| N5.2 | Kriging-believer proposals | done |
| N5.3 | Running a round (supplies, deferred refit, cancel) | done |
| N5.4 | Compare and plots for batches | done |
| Report | docs/next-build-report.md | done |

## Decisions (and why)
1. **Baseline fixture.** Before any change, `scripts/export-baseline.mjs` wrote `tests/fixtures/baseline-runs.json`
   (five full default-start runs, range 0 to 30 ml). "Behaves exactly as today" checks compare against it.
2. **Vial 30 default is not identical to today.** The plan makes the default range [pipetteMin, vialSize - 1] =
   [0.1, 29], but today's range is [0, 30], so the default run must change. Most reasonable reading: the engine is
   unchanged, so a run configured with today's bounds [0, 30] must reproduce the baseline exactly (tested); the
   default run's numbers are reported next to it.
3. **"A 10 ml vial run completes" conflicts with the target rule.** A 10 ml vial holds at most 9 ml of water, so the
   11 ml target is out of reach, and the plan and the owner's decision say such a combination is refused. So vial 10
   (and 5) are refused with a message (tested), and the "smaller vial run completes" check uses the 20 ml vial.
4. **Older tests pinned to today's range.** Tests of engine mechanics that hard-code [2, 25, 5, 18] or 50 ml now build the lab through tests/helpers/today.js (bounds [0, 30]); new behavior has its own tests (tests/lab-bounds.test.js). Why: they test mechanics, not the range, and this keeps them comparing the same numbers.
5. **N3.1 suggestion and range rules.** Suggestion padding is 20% of the good tests' span per side, at least 1 ml, rounded outward to 0.1 ml, always at least 2 ml wide; a narrowed range may exclude 11 ml (allowed); changing the equipment resets the search range; after a run the plots keep the last run's range until the next starts. Why: the most reasonable readings, recorded in docs/open-issues.md.
6. **N3.2 reuse.** One checkbox reuses every last-run test inside the range; reused tests are Optimizer prior data outside history (budget, vials, test numbers count new tests; best = best new test; EI incumbent = all data); one reused test gives a random first pick; the [reuse] line carries the seed. Acceptance: best at test 5 is 1.62 (full) vs 0.29 (narrowed [7, 16] + 4 reused). Why: see docs/open-issues.md.
7. **N3.3 Compare.** Run now reuses the tests of another slot's run inside the slot's range on the default equipment; the progress chart adds a column R (best reused value, hollow) and counts only new tests. Why: see docs/open-issues.md.
8. **N4.1 noise in the engine.** The engine draws the noise at the camera action from a stream seeded by the run's seed and records the measured value through opt.step({ y }); the terminal never prints the true value. Why: the camera line precedes the record; see docs/open-issues.md.
9. **N4.4 band.** Wider with noise at the tested points (3.9 vs 0.9), but over the whole axis the noise-free band is wider (short length-scale). Why recorded: the plan's check is at a tested point.
10. **N4.5 Compare under noise.** The told preset adds a no-noise reference slot; a noise-free run's answer is its best test's water; answers are scored by true distance; the chart still plots readings. Report: median |pick - 11| 0.40 ml told vs 0.78 ml not told (20 seeds, sd 1.5).
11. **N5.1 rounds include the starting tests** (10 = 3+3+3+1 literally: round 2 is starting test 4 plus two model picks). Why: the plan's own numbers; see docs/open-issues.md. In this commit the setting is shown and stored; the engine runs rounds from N5.3.
12. **N5.2 believer spacing.** A believed point rules out candidates within 0.02 of the unit axis, and the believer lowers EI's reference to the believed means. Why: with a confident model the picks were 0.1 ml apart.
13. **N5.3 fits and report numbers.** Fits to real data: batch 3 makes 3, batch 2 makes 4, batch 1 refits every test. First test below 2: batch 1 at 5, batch 2 at 5, batch 3 at 7.

## Open questions
- None yet that block the work.
