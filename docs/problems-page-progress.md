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
| S3 | Define and Initialize tiles from DILUTION_LAB | (next commit) | None. |
| S4 | Method figure (src/site/method-figure.js), chips, spoiler | | |
| S5 | Planned-problem band, bottom links, ?step=, narrow screens | | |
| S6 | design.html check, screenshots, report | | |

## Decisions

1. **The tabs are buttons with automatic activation**: arrow keys move and select at once, so the panel follows the keyboard; only the selected tab is in the Tab order (roving tabindex).
2. **One-line descriptions live in `PROBLEMS`** (`description` in src/site/site.js); the planned problems got short ones of their own.
3. **The panel is drawn by JavaScript** into one `role="tabpanel"`, labelled by the selected tab. Without JavaScript the page points to the Design page.
4. **The old step band and the list of buttons are gone from problems.html.** `src/site/problem-list.js` stays: design.html uses it ("open" mode) and the Problems page reuses its `problemFromQuery` and `visualHtml`.
5. **Vial colors and liquid heights come from the lab**: `dilutionRGB` (the color model the scene paints with) and the scene's `volH`, so the strip matches the lab rack. The target is `DILUTION_LAB.targetVial.water` (11 ml). The page therefore loads scene.js (about 22 KB, cached from the main page).
6. **The Prior tile reads "Fixed spread", not "Random".** The lab starts every run from the same spread of tests (2, 25, 5 and 18 ml) unless "same starting points" is turned off, which gives a seeded Latin hypercube. "Random" would describe neither default, so the tile shows the lab default. For you to confirm.
7. **Tile values come from the lab configuration**: the bounds from `hardwareRange(DEFAULT_EQUIPMENT, DILUTION_LAB.dyePerTest)` (DILUTION_LAB has no bounds of its own), the budget and the number of first tests from DILUTION_LAB, the noise range from the lab's noise slider (`NOISE_MAX`). The engine's default noise (0) is not exported, so the page uses 0 and a test checks it against `createDilutionLab().settings.noise`.
8. **The three Initialize tiles sit in the first three of the seven Define columns**, as in the mockup. On narrow screens both rows scroll sideways inside a focusable region (tiles at least 150 px).
