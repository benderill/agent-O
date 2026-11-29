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
| S2 | Vial strip (src/site/vial-strip.js) | (next commit) | None. |
| S3 | Define and Initialize tiles from DILUTION_LAB | | |
| S4 | Method figure (src/site/method-figure.js), chips, spoiler | | |
| S5 | Planned-problem band, bottom links, ?step=, narrow screens | | |
| S6 | design.html check, screenshots, report | | |

## Decisions

1. **The tabs are buttons with automatic activation**: arrow keys move and select at once, so the panel follows the keyboard; only the selected tab is in the Tab order (roving tabindex).
2. **One-line descriptions live in `PROBLEMS`** (`description` in src/site/site.js); the planned problems got short ones of their own.
3. **The panel is drawn by JavaScript** into one `role="tabpanel"`, labelled by the selected tab. Without JavaScript the page points to the Design page.
4. **The old step band and the list of buttons are gone from problems.html.** `src/site/problem-list.js` stays: design.html uses it ("open" mode) and the Problems page reuses its `problemFromQuery` and `visualHtml`.
5. **Vial colors and liquid heights come from the lab**: `dilutionRGB` (the color model the scene paints with) and the scene's `volH`, so the strip matches the lab rack. The target is `DILUTION_LAB.targetVial.water` (11 ml). The page therefore loads scene.js (about 22 KB, cached from the main page).
