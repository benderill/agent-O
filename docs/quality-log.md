# Quality log

One line per page: rounds of the quality loop (docs/build-plan.md), what changed, what remains.
Checks: `npm test`, `npm run check` (headless Chromium under /agent-O/), screenshots in `docs/screenshots/`
at 1280 px light, 1280 px dark and 400 px mobile, and the page's controls exercised by the check script.

| Page | Rounds | What changed between rounds | Remaining |
| --- | --- | --- | --- |
| Dilution workspace (`index.html`) | 3 | 1: Run showed "Pause" after the last mix (fixed in the run loop); first log row scrolled out of view (taller log); progress chart unreadable because the first ΔE (~88) flattened the rest (automatic log scale, with a note that the best possible 0 is off the axis); beaker caught mid-animation (shorter transition). 2: log-scale title overlapped the top tick (more top padding). 3: passes. | Beaker shows the mixed color rather than the board's two layers (deliberate: a mixed liquid has one color). |
| Ackley in the workspace (`?problem=ackley`, 1, 2 and 6 inputs) | 2 | Same layout; "Result" card instead of the lab; log columns adapt to the inputs. | None found. |
| Take it to Ax: dilution (`ax/dilution.html`) | 4 | 1: code double-spaced (line spans joined with newlines); 2: wrapped "Keep learning" links pushed the ↗ to the right edge, settings chips one per row at 400 px; 3: those links 1 px under 44 px; 4: code block had no visible edge in dark mode (border). | None found. |
| Lesson (`lessons/surrogate-acquisition.html`) | 0 | Not in scope; checked only. | Small tap targets, see docs/open-issues.md. |

## Measured behavior

- Dilution, budget 8, seeds 1 to 10 (`node scripts/benchmark.mjs`): GP Matérn 5/2 + EI median best ΔE 0.206, better than random search (median 1.899) on 10 of 10 seeds.
- The Ax notebook (`ax/dilution.ipynb`) ran end to end with Python 3.12.10, ax-platform 0.4.3 and Honegumi 0.4.1: best ΔE 0.991 with seed 1, median 0.283 over seeds 1 to 10 (`ax/run-status.json`).

## Lab: dilution, Checkpoint B (Run page without the animation)

| Page | Rounds | What changed between rounds | Remaining |
| --- | --- | --- | --- |
| Lab Run (`lab/dilution.html`) | 4 | L7: selects truncated at 400 px (stack them). L10: the runner stopped for good when Pause landed between tests (fixed, with a test); `next()` overrode a pause made from its own events (fixed, with a test); y-axis title overlapped the top tick; clamping drew a flat line along the top (curves now clipped); the target label and clustered point numbers overlapped (label moved, collision-avoiding numbers with hover titles); the acquisition plot still showed a curve after the run (note instead). L11: the phone terminal cut long lines (wrapped per line with a hanging indent). | The scene is a placeholder until checkpoint C. Point numbers in a tight cluster are skipped (their hover titles remain). |
| Lab Compare (`lab/dilution-compare.html`) | 1 | Stub only. | Built in checkpoint D. |

## Lab: dilution, Part 4 (Compare tab, D1 to D9)

| Page | Rounds | What changed between rounds | Remaining |
| --- | --- | --- | --- |
| Lab Compare (`lab/dilution-compare.html`) | 5 | D4: a section heading doubled the slots' top rules (heading kept for screen readers only). D5: a fixed-width chart shrank labels to about 6 px on a phone (now drawn at the container's real width); the "Below 2" label crossed lines (moved left, shortened on phones) and a caption now explains the line styles in words. D7: test strips scaled to 2.4x on desktop (width capped) and were tiny on a phone (label above the strip). D9: the summary table showed one run at a time on a phone (labels wrap, all three runs fit); the final plots of a preset all had the same title (they now name the full settings). | The exploration preset ties on "first below 2" (all at test 5) though the runs differ a lot afterwards; the takeaway sentence follows the agreed rule, the table's best row shows the difference. |
| Lab Run (`lab/dilution.html`) | 1 | D2: Save to Compare next to Start a new run; the note under the buttons is back. | None found. |

Checks: `npm test`; `npm run check` (Compare: empty slots, Run now, replace, clear, reload, moving a lab run in, chart lines and labels, takeaway and table, strips and final plots, the three presets with and without a confirmation, keyboard-only fill and Run now, keyboard preset, no sideways page scroll at 400 px with three runs); screenshots from `node scripts/compare-shots.mjs` (1, 2 and 3 runs and each preset, 1280 and 400 px).
