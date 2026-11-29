# Problems page progress

The task: rebuild `problems.html` to match the mockup board "Page: Problems (steps 1 and 2)", in steps S1 to S6.
Each step is one commit, made after `npm test` and `npm run check` pass, then pushed. To resume: "continue from
docs/problems-page-progress.md".

A commit cannot contain its own hash, so each step's hash is filled in by the next commit (the last one by a short
follow-up commit).

## Steps

| Step | What | Commit | Left over |
| --- | --- | --- | --- |
| S1 | Page shell: hero, tablist with keyboard and ?problem=, selected problem header | 02d79d5 | None. |
| S2 | Vial strip (src/site/vial-strip.js) | 00b1642 | None. |
| S3 | Define and Initialize tiles from DILUTION_LAB | 3429df0 | None. |
| S4 | Method figure (src/site/method-figure.js), chips, spoiler | 141a9d5 | Only the prior is wired on the page; the posterior path is tested but not shown. |
| S5 | Planned-problem band, bottom links, ?step=, narrow screens | 0282d93 | None. |
| S6 | design.html check, screenshots, report | c2a4b88 | Decisions 6 and 13 are for you to confirm. |

## Decisions

1. **The tabs are buttons with automatic activation**: arrow keys move and select at once, so the panel follows the keyboard; only the selected tab is in the Tab order (roving tabindex).
2. **One-line descriptions live in `PROBLEMS`** (`description` in src/site/site.js); the planned problems got short ones of their own.
3. **The panel is drawn by JavaScript** into one `role="tabpanel"`, labelled by the selected tab. Without JavaScript the page points to the Design page.
4. **The old step band and the list of buttons are gone from problems.html.** `src/site/problem-list.js` stays: design.html uses it ("open" mode) and the Problems page reuses its `problemFromQuery` and `visualHtml`.
5. **Vial colors and liquid heights come from the lab**: `dilutionRGB` (the color model the scene paints with) and the scene's `volH`, so the strip matches the lab rack. The target is `DILUTION_LAB.targetVial.water` (11 ml). The page therefore loads scene.js (about 22 KB, cached from the main page).
6. **The Prior tile reads "Fixed spread", not "Random".** The lab starts every run from the same spread of tests (2, 25, 5 and 18 ml) unless "same starting points" is turned off, which gives a seeded Latin hypercube. "Random" would describe neither default, so the tile shows the lab default. For you to confirm.
7. **Tile values come from the lab configuration**: the bounds from `hardwareRange(DEFAULT_EQUIPMENT, DILUTION_LAB.dyePerTest)` (DILUTION_LAB has no bounds of its own), the budget and the number of first tests from DILUTION_LAB, the noise range from the lab's noise slider (`NOISE_MAX`). The engine's default noise (0) is not exported, so the page uses 0 and a test checks it against `createDilutionLab().settings.noise`.
8. **The three Initialize tiles sit in the first three of the seven Define columns**, as in the mockup. On narrow screens both rows scroll sideways inside a focusable region (tiles at least 150 px).
9. **`KERNELS` in src/surrogates/gp.js is now exported** (one word, no change in behavior), so the prior samples use the engine's own Matérn 5/2 kernel rather than a copy. Samples: Cholesky (src/core/linalg.js) of the kernel matrix on a 121-point log1p grid with the GP's jitter (1e-4), times seeded normals (mulberry32 and randn, seeds 11, 23 and 37), scaled to mean 20 and sd 9 on the ΔE axis (band 2 to 38), so the picture is identical on every load.
10. **The later step is prepared, not wired**: `methodFigure({ tests, model })` takes the engine's `{ mean, sd, score }` at `GRID_U` (for example `Optimizer.analyze(GRID_U)`) and draws the posterior, the tests and the real EI with a next-test line. A test runs that path once; the page passes no tests.
11. **The true curve is the lab camera's ΔE** (the color model against the target vial; a test checks it equals `readCamera`). It is drawn only while the spoiler is ticked; unticked, the figure is redrawn without it.
12. **Sample curves differ by dash pattern** (solid, dashed, dotted) as well as color, and the mean is thicker and labelled directly.
13. (Resolved later by A2 of the Initialize job: the tile reads "Fixed" and the caption "…so the first tests can go anywhere.") **The figure caption "the first tests are picked at random"** is kept word for word as asked, although the lab's default start is a fixed spread (see decision 6). For you to confirm.
14. **A planned problem shows no lab button.** Item 7 of the brief says a disabled "Planned" button, item 8 says no lab button for a planned problem; the more specific item 8 was followed. The tab and the band already say "Planned".
15. **The panel is no longer inside `.inner`**, so the planned band can run the full width like the mockup; each part wraps itself in `.inner`.
16. **?step=** highlights the row heading (pale blue behind the heading plus a "You are here" tag, so not by color alone) and scrolls to it on the first load only. It stays when you change tabs; a planned problem has no rows, so nothing is highlighted there. Without ?step= nothing is highlighted and "Next" is step 2.
17. **On screens under 700 px the Method figure keeps a 600 px width and scrolls inside its card** (a focusable region), because at 390 px its labels were about 6 px tall.
18. **The spoiler curve is clipped to the plot**, not clamped: below 2 ml the true ΔE is above 40, so the dashed line leaves the panel at the top instead of running along its edge.
19. **Screenshots** come from `node scripts/site-shots.mjs --only problems` (1280 and 390 px: default, spoiler on, ?step=initialize, a planned problem).
