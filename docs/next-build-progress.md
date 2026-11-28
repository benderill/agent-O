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
- Last completed step: N2.0 (plan saved, baseline captured).
- Step in progress: none.
- Next action: N2.1 Equipment controls (vial size select 5/10/20/30, smallest pipette 0.1/0.5/1, the water range line
  and hint, disabled with a reason unless idle with empty vials), in a numbered group "1 Define" on the Run tab.

## Steps
| Step | Title | State |
| --- | --- | --- |
| N2.0 | Save the plan, capture a baseline | done |
| N2.1 | Equipment controls | next |
| N2.2 | Engine and config (bounds, target-reachable rule, scaled start) | |
| N2.3 | Plots and terminal follow the range | |
| N3.1 | Narrowing controls and the suggestion | |
| N3.2 | Reuse earlier tests (initData) | |
| N3.3 | Compare: range and reused tests | |
| N4.1 | Noise control (seeded, never below 0) | |
| N4.2 | Tell the model about the noise (noiseSd) | |
| N4.3 | Best seen and the model's pick | |
| N4.4 | Plots under noise (band, true curve) | |
| N4.5 | Compare and presets for noise | |
| N5.1 | Tests per round control and plan | |
| N5.2 | Kriging-believer proposals | |
| N5.3 | Running a round (supplies, deferred refit, cancel) | |
| N5.4 | Compare and plots for batches | |
| Report | docs/next-build-report.md | |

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

## Open questions
- None yet that block the work.
