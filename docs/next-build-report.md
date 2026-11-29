# Next build report: N2 to N5

The plan is in [next-build.md](next-build.md). Each step was committed as `lab: N<k>.<n> <title>` and pushed only
after `npm test` and the full browser check (`npm run check`) passed. The last run had 171 of 171 tests passing and
"All pages passed." The details of each decision are in [open-issues.md](open-issues.md) and
[next-build-progress.md](next-build-progress.md). What every control does is in [lab-spec.md](lab-spec.md).

Commits: N2.0 `dd471e2`, N2.1 `4e7ab75`, N2.2 `54d61a9`, N2.3 `cf743cd`; N3.1 `f441245`, N3.2 `dd7c0e1`,
N3.3 `dcec082`; N4.1 `94b8122`, N4.2 `f765e7c`, N4.3 `04539e0`, N4.4 `ac0f8a7`, N4.5 `37c9ef8`; N5.1 `ebe405c`,
N5.2 `3bb7637`, N5.3 `bd342f1`, N5.4 `eaf1ccc`.

## Screenshots (docs/screenshots, 1280 px and 400 px each)

| State | Files |
| --- | --- |
| Idle | `lab-state-idle-1280.png`, `lab-state-idle-400.png` |
| Mid-run (paused during test 5's pour) | `lab-state-midtest-1280.png`, `lab-state-midtest-400.png` |
| Finished | `lab-state-finished-1280.png`, `lab-state-finished-400.png` |
| N3: narrowed to 7 to 16 ml, reusing 5 tests, after test 3 | `lab-state-reuse-1280.png`, `lab-state-reuse-400.png` |
| N4: finished with noise sd 1.5, answer shown | `lab-state-noise-1280.png`, `lab-state-noise-400.png` |
| N5: 3 tests per round, paused in round 3 | `lab-state-round-1280.png`, `lab-state-round-400.png` |
| Compare: range and reuse | `compare-reuse-1280.png`, `compare-reuse-400.png` |
| Compare: model told / not told preset | `compare-told-1280.png`, `compare-told-400.png` |
| Compare: tests per round preset | `compare-batch-1280.png`, `compare-batch-400.png` |

## N2. Hardware bounds

**Built.**
- **Equipment controls** in group 1 Define: vial size 5, 10, 20 or 30 ml, and smallest pipette volume 0.1, 0.5 or 1 ml. They show the line "Water range: 0.1 to 29 ml" and a hint. They lock during a run, and until the vials are emptied, and say why.
- **Engine.** The problem is rebuilt from the settings. A `validate` hook refuses equipment that cannot reach the target. The fixed start is scaled into the range.
- **Plots and terminal.** The plots, the strips and the refit all use the run's range, with ticks chosen inside it. "Show the answer" draws the true curve. The terminal prints a setup line with the range and the equipment.
- **Compare record.** It stores the equipment and the range.

**Acceptance.**
- **Vial 5 ml:** the range is [0.1, 4]. It is refused with "The target needs 11 ml of water, but a 5 ml vial holds at most 4 ml with the dye. Choose a 20 or 30 ml vial."
- **The default is no longer exactly today's run.** The plan makes the default range [0.1, 29], while today's range is [0, 30]. A run set to today's range (`bounds: [[0, 30]]`) reproduces all five runs recorded before N2 exactly: same waters, same values, tested against `tests/fixtures/baseline-runs.json`. The default run starts at 2.03, 24.18, 4.92 and 17.44 ml, first gets below 2 at test 5, and ends with a best of 0.06.
- **"A 10 ml vial run completes" was not possible.** A 10 ml vial holds at most 9 ml of water, so it is refused like the 5 ml vial (your rule). The 20 ml vial with a 1 ml pipette completes inside [1, 19].
- **Starting design:** inside the range for all 12 combinations, rounded to 0.01 ml (tested).

**Decisions.**
- Two conflicts in the plan were settled as described under Acceptance: the default range versus "exactly as today", and the 10 ml vial.
- Older engine tests are pinned to today's range through `tests/helpers/today.js`, so they still check the same numbers.

## N3. Narrowing and reuse of earlier tests

**Built.**
- **Search range** in 1 Define: Lowest and Highest water, with validation. "Suggest from my tests" takes the tests below 10, pads their span by 20% on each side (at least 1 ml) and clamps it to the hardware range. "Use this range" applies the suggestion and "Full range" undoes it.
- **Start from earlier tests** in 4 Initialize: a checkbox that reuses the last run's tests inside the range.
- **Engine.** Reused tests go to the Optimizer as `initData`. They are model data but not history, so they cost no budget, vials or supplies. With reused tests the starting design is skipped. The terminal shows `[reuse] 4 tests from run 1, ...`, and the plots draw reused tests hollow and marked R.
- **Compare.** It shows the range and the reused tests in the table, an R column in the chart, and hollow dots in the strips. Run now takes a range and the tests of another slot's run.

**Acceptance.**
- **Narrowed to [7, 16]:** all 10 proposals are inside the range.
- **Reusing 4 tests:** the terminal shows `[reuse]`, the first model pick is test 1, and vials 1 to 10 hold 10 new tests (tested).
- **Best value at test 5:** the default full-range run reaches **1.62**. The run narrowed to [7, 16] and reusing 4 of its tests reaches **0.29**. Its first pick, at 10.79 ml, already reads 0.29.
- **Invalid ranges are refused with messages:** low above high, less than 2 ml apart, outside the hardware range, or not a number.
- **Tests** cover validation, the suggestion, and `initData` with the engine.

**Decisions.**
- One checkbox reuses every test inside the range; there is no per-test list.
- "Best so far" counts new tests only, but EI's reference value uses all the data.
- With one reused test there is no model yet, so the first pick is random.
- Changing the equipment resets the search range.
- A narrowed range may leave out 11 ml.

## N4. Noise

**Built.**
- **Measurement noise** in 1 Define: 0 to 3 in steps of 0.25. The engine adds seeded Gaussian noise at each camera reading, from its own stream seeded by the run's seed, and never below 0. The optimizer records the measured value.
- **"Tell the model about the noise"** in 2 Model: on by default, shown only when there is noise. When on, the GP gets `noiseSd`. The fit line shows `noise=1.5` or `jitter=1e-4`.
- **"Best seen" and "Model's pick"** readouts, with the pick marked on the plot. Under noise, EI's best_f is the lowest model mean at the tested points. The finished-run line names the rule.
- **Compare.** Run now takes noise, a seed and the toggle. There are presets for noise none / small / large and for model told / not told. Under noise, the table and the takeaway compare each run's pick by its true distance.

**Acceptance.**
- **Noise 0** reproduces the pre-N2 runs exactly, with no random draws.
- **Noise 1.5 with the same seed** gives identical readings on a rerun.
- **Band width at the tested points** (seed 2, after 10 tests): 0.99 sd told, 0.22 with noise 0, and narrower when not told. All tested.
- **Best seen and Model's pick** differ in some of the 10 seeds checked, and both are shown.
- **20 seeds at noise 1.5,** distance of the model's pick from 11 ml (`scripts/noise-report.mjs`):

| | Median distance of the pick from 11 ml | Worst | Median true color distance at the pick |
| --- | --- | --- | --- |
| Model told | **0.40 ml** | 1.20 ml | 0.55 |
| Not told | **0.78 ml** | 7.99 ml | 0.98 |

**Decisions.**
- The engine, not the Optimizer, draws the noise, because the camera line is printed before the optimizer records the test.
- The terminal never prints the true value. "Show the answer" shows it in the plot instead.
- The told / not told preset has a third slot: the same run without noise.
- The band claim holds at the tested points only. Averaged over the whole axis, the noise-free band is wider, because its fitted length-scale is short.

## N5. Batches

**Built.**
- **Tests per round** in 3 Strategy: 1, 2 or 3, with the plan line "rounds: 3, 3, 3, 1".
- **Proposals.** `Optimizer.proposeBatch(k)` uses the kriging believer. It fits once to the real data, then refits with each pick believed at its predicted mean, keeping the same length scale and noise. The terminal shows `[bo] round 3 of 4: proposing 3 tests` and tags the later picks `(believer)`.
- **Supplies.** The whole round is checked for supplies before its first test. A round that no full reservoir can cover is cut, with a notice.
- **Deferred refit.** The model is frozen until the round ends. The plot says "Waiting for the round to finish (test 2 of 3)." Cancel mid-round drops the rest and does not refit.
- **Compare.** Run now takes the tests per round, and there is a 1 / 2 / 3 preset. The table gets a row, the chart marks where rounds begin, and the takeaway counts rounds.

**Acceptance.**
- **Batch 1** reproduces the pre-N2 runs exactly.
- **Batch 3** plans 3, 3, 3, 1.
- **The picks of a round are different points.** Round 3 picks 10.65, 0.10 and 9.89 ml.
- **No refit inside a round,** counted as fits to real data: batch 3 makes 3 fits, batch 2 makes 4, and batch 1 refits after every test.
- **Round supply check:** "Round 3 (3 tests) needs 3.0 ml and the reservoir has 2.0 ml", and nothing starts.
- **Cancel mid-round** and the **cap** are both tested, and the Compare preset fills three slots.
- **First test below 2,** default settings:

| Tests per round | First test below 2 | Best | Water used |
| --- | --- | --- | --- |
| 1 | 5 | 0.06 | 103.0 ml |
| 2 | 5 | 0.06 | 121.0 ml |
| 3 | 7 | 0.48 | 128.7 ml |

**Decisions.**
- **Rounds cover all 10 tests, starting tests included.** This follows the plan's 10 = 3+3+3+1: round 2 is starting test 4 plus two model picks.
- **The believer also lowers EI's reference value** to the believed means.
- **Minimum spacing in a round.** A believed point rules out candidates within 0.02 of the axis. Without this, a confident model put three picks 0.1 ml apart.
- **Batch 1 keeps the old code path,** so it is exactly as before.

## The thing I am least sure about

**Whether rounds should include the starting tests.** I read "10 = 3+3+3+1" literally. With 3 per round, round 2 is the last starting test plus two picks from a model that has seen only three tests. Those two picks (27.5 and 20.6 ml) are mostly exploration, which is a large part of why batch 3 first gets below 2 at test 7 rather than 5. The other reading runs the four starting tests first, then rounds over the six model tests (4, 3, 3). It would likely narrow the gap and match how labs usually run a starting design. Switching is a change to `buildRound` and `planRounds` plus their tests.

## Still open (from open-issues.md)

- **Run now cards are long** with all the new fields: Run now is 9 Tab stops below the surrogate select. A "More settings" disclosure would help.
- **The Compare progress chart under noise** still plots raw readings (best seen). The table and the takeaway use the picks.
- **The model's pick diamond** can sit under test points near the target.

## Lab simplified (S1 to S7, 2026-11-29)

The brief is lab-simplify-prompt.md. Steps and commits are in [next-build-progress.md](next-build-progress.md) ("Simplify (S1 to S7)"), and every decision is listed there. What the lab now does is in [lab-spec.md](lab-spec.md), "Run tab controls".

**Removed.**
- Equipment (vial size, smallest pipette volume).
- Search range and "Suggest from my tests".
- Start from earlier tests (warm start).
- Batches (tests per round, kriging believer).
- Their settings, engine options, record fields, Compare rows (Equipment, Search range, Reused tests, Tests per round), the R column and hollow reused marks, Run now fields, presets, terminal lines, tests and the screenshot states reuse and round.

S1 was a revert of the four N5 commits. S2 and S3 were done by hand, because the N2 and N3 commits overlap the noise work.

**Kept.**
- The robot scene.
- Measurement noise and "Tell the model about the noise".
- The Compare tab with its saved runs, Save to Compare, the terminal and the Code tab.
- The Optimizer's `initData` option, which the site pages use.

**Fixed instead.**
- Water from 0 to 30 ml, searched in full.
- Reservoirs of 20 ml of dye and 120 ml of water.
- The starting design [2, 25, 5, 18] ml.
- 10 tests, with 1 ml of dye per test.

With these values the lab again reproduces the runs recorded before N2 exactly.

**New.**
- Model and Acquisition function tabs (ARIA tabs).
- The neutral names "Margin ξ" and "Uncertainty weight κ", with no exploration wording in the lab. The preset is now "Compare margin ξ".
- The length scale ℓ, Auto | Manual. It goes through the Optimizer to the GP, and into the record and a Compare row. The surrogate plot has a caption, and the terminal's fit line prints the ℓ used.
- A Bench controls block with Add dye, Add water, Empty vials, Start run, Pause and Cancel run, and the note "Fixed by the bench".
- Larger readouts.
- The saved-runs key is now `optlive.dilution.runs.v2`; v1 runs are ignored, not deleted.
- The Code tab maps the tabs, ξ, κ and ℓ to Ax and BoTorch.

**Checks.**
- `npm test` passes.
- The full browser check (`npm run check`) passes at 1280, 1024, 768 and 390 px: no sideways scroll, targets of 44 px, and the tabs, length scale, bench buttons and cancel confirmation exercised.
- A keyboard-only pass was done at 1280 and 390 px.

**Screenshots (docs/screenshots).** Each state is saved as `lab-state-<state>-{1280,1024,768,390}.png`. The states are:
- idle, random, midtest, midrun, step, confirm, waiting
- after4, after7, finished, saved, noise

Compare screenshots are `compare-{empty,one,two,three,preset-surrogates,preset-acquisitions,preset-margin}-{1280,400}.png`. The board images the layout follows are `docs/design/lab-run-board.png` and `docs/design/lab-tabs-board.png`.

**Open items.**
- Old v1 runs are not migrated.
- Manual ℓ is not in the Ax notebook.
- The fixed note repeats in every state.
- CI on Node 22 still fails the baselines by the last digit.

See [open-issues.md](open-issues.md), "Lab simplified".
