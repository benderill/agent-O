# Site pages progress (Checkpoint P)

The task: build the site's main page and the pages it links to, in steps P1 to P8. One commit per step
(`site: P<n> <title>`), `npm test` and `npm run check` green before each push. The lab, the Compare page and the Ax
pages are not changed, except for the link fixes in P1. Decisions are also in [open-issues.md](open-issues.md).

## Status

- Last completed step: P7.
- Step in progress: none.
- Next action: P8, the quality loop and docs: screenshots at 1280 and 400 px of index, problems (define and with a selected problem), design, model, acquisition (initial and after one "Run the next test") into docs/screenshots; update README (page list and SITE_URL), docs/architecture.md (site map), open-issues.md and quality-log.md; write docs/site-pages-report.md.

## Steps

| Step | Title | State |
| --- | --- | --- |
| P1 | Move and wire | done |
| P2 | Main page | done |
| P3 | QR code | done |
| P4 | Robot loop visual | done |
| P5 | Problems and Design pages | done |
| P6 | Model page | done |
| P7 | Acquisition page | done |
| P8 | Quality loop and docs | next |

## How to continue in a fresh session

- Node is at `$LOCALAPPDATA/Programs/node-v26.13.1-win-x64` (add it to PATH); `gh` at `$LOCALAPPDATA/Programs/gh/bin/gh.exe`.
- After each step: `npm test`, then `npm run check` (add `-- --no-shots` to skip screenshots), then commit and `git push origin main`.
- Shared data: `src/site/site.js` (SITE_URL, STEPS, NAV, SITE_PAGES, PROBLEMS). New page styles: `css/pages.css`.
- The header test in `tests/site.test.js` expects every page in `SITE_PAGES` that exists to have the same header nav: the `NAV` entries whose page exists. When a new page is added, add its nav link to every site page.

- Each step in `STEPS` (src/site/site.js) has `ready`; a test keeps it equal to "the page exists". The "Next" lines (src/site/step-nav.js) link only to ready steps.

## Decisions

1. **The step order differs from the lab's control groups** (left for you to decide; the lab is unchanged). See open-issues.md.
2. **P1 adds a placeholder `index.html`**, because moving the old one leaves every "Home" link broken until P2.
3. **The header is static HTML in each page**, checked by a test, so the nav works without JavaScript.
4. **`app.html` keeps the old header and look**; only its file name changed.
5. **Step cards link only to pages that exist.** P2 comes before the pages it links to (P5 to P7). Until a page exists its card shows the title and "Page coming soon" with no link, as the nav does; each later step turns its card into a link. `tests/site.test.js` checks this, and `npm run check` clicks the corner of every linked card.
6. **"BO in a lab" holds two marked placeholders in P2**, filled by P3 (QR code) and P4 (robot scene).
7. **The card links use the stretched-link pattern**: the title is the only link text; its `::after` covers the card, so the whole card is one target, and the card shows the focus ring.
8. **The visible URL under the QR code is written by `src/site/home.js` from SITE_URL**, so the URL appears only in `src/site/site.js`. Without JavaScript the link reads "Optimization Live". The link is relative (`./`), following the relative-URLs rule.
9. **The decode test renders the PNG with the same qrcode options** (`qrPng` in `scripts/make-qr.mjs`) and decodes it with jsQR (PNG read by pngjs, a third devDependency). The freshness test regenerates the SVG and compares it byte for byte with `assets/qr-site.svg`.
10. **CI now runs `npm ci` before `npm test`**, because the QR tests import the new devDependencies.
11. **Robot loop speed: 3x as asked.** A test with one water trip (2 or 5 ml) takes about 5 s including the 0.8 s Design and Analyze waits; the 25 ml test needs five pipette trips and takes about 10 s; the six tests average about 7 s.
12. **The loop controller has its own clock for the waits** (Design 0.8 s, Analyze 0.8 s, hold 2 s), separate from the scene's robot clock, so Pause, Step and a hidden tab stop both. Analyze starts when the robot heads home after the camera.
13. **Step is always shown and is enabled while paused**, also without reduced motion. Under reduced motion the loop starts paused on the finished rack; Step first empties the rack, then runs the next wait or one robot action.
14. **The import check allows what buildScript brings along**: its constants import the lab's shared config, which reads the GP's jitter, so gp.js and two core helpers load too (about 5 KB). The test forbids the engine, optimizer, runs, supplies, campaign and lab UI modules and any storage use, and caps the lab code at 40 KB (about 30 KB today).
15. **The scene is aria-hidden**; the section heading, the Pause/Play and Step buttons are the accessible parts. The stage row is aria-hidden and the status line has aria-live="off".
16. **`ready` flags on the steps.** The "Next: <step>" lines are written by JavaScript, so the static link test cannot see them; `STEPS[].ready` says whether a page exists (tested against the files), and a step that is not ready is named with "(page coming soon)" and no link.
17. **Problems page without ?step=** shows no band and "Next: 2 Initialize", as if on step 1.
18. **Design page "Next"** is step 6, text only: "Next: 6 Make, in the lab: the robot runs the tests."
19. **Planned problems on the Design page** are `<span role="link" aria-disabled="true" tabindex="0">`: focusable, so the visual can follow keyboard focus, announced as a disabled link, and not a link.
20. **Arrow keys on the Problems list**: Up/Left and Down/Right move and select (wrapping), Home and End go to the ends; focus follows. Enter and Space work because the items are buttons.
21. **The placeholder sentences on the Problems band** are marked with a "Content to come" tag, like the Model page will be.
22. **The list is drawn by JavaScript** from `PROBLEMS`, so there is one list component for both pages; without JavaScript the pages say the list needs it.
23. **Model page "Next" is static HTML** (no script on the page); a test keeps it equal to `nextStepHtml(3)`, so P7 must turn it into a link.
24. **Every placeholder on the Model page carries the "Content to come" tag**, the lead, both paragraphs and both figures; each says what the real content will be.
25. **The figure uses the problem's own 0 to 30 ml** (`src/problems/dilution.js`, the log1p axis the lab uses) rather than the lab's default 0.1 to 29 ml equipment range, because the starting tests 2, 25, 5 and 18 ml are written for 0 to 30 ml and the figure should not load the lab engine.
26. **The figure calls the GP and the scores directly** (`getSurrogate('gp-matern').fit`, `getAcquisition(id).score`) on the optimizer's 401-point grid and skips tested points as the optimizer does. A test checks its three picks against `Optimizer.propose()` with the same data for four ξ/κ settings over three added tests.
27. **The sentences do not recompute any formula**: EI's says how many model sd the mean is below or above the best (without ξ), PI's quotes the PI score as a percentage, UCB's quotes −score (= μ − κσ).
28. **"The maximum marked, and a dashed line up to the top panel"**: the three score panels sit under the model panel on the same x axis (full width, not side by side), so each pick's dashed line continues in the model panel, labelled EI, PI or UCB. The controls and sentences are in a column on the right; at 400 px everything stacks.
29. **One run adds the true value at that function's pick for everyone**: the data are shared, so after "Run the next test with PI" all three panels show the refit model.
30. **MathML is hand-written**, five formulas, each with an aria-label in words and a plain-text `<code>` line under it.
