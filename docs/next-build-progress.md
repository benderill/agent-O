# Next build progress (N2 to N5)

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

## Status
- Last completed step: N5.4.
- Step in progress: none.
- Next action: Write docs/next-build-report.md: per feature (N2 to N5) what was built, the acceptance numbers (already in docs/open-issues.md: N2 default start 2.03/24.18/4.92/17.44, baseline reproduced; N3 best at test 5 1.62 vs 0.29; N4 0.40 vs 0.78 ml; N5 first below 2 at 5, 5, 7), screenshots (docs/screenshots lab-state-idle/midtest/finished/noise/reuse/round, compare-reuse/told/batch, 1280 and 400), decisions with reasons, and the one thing least sure about. Regenerate lab-state idle, midtest and finished screenshots first (node scripts/lab-shots.mjs idle midtest finished).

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
| Report | docs/next-build-report.md | next |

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
