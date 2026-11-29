# Site pages report: Checkpoint P (P1 to P8)

Each step was committed as `site: P<n> <title>` and pushed only after `npm test` and the full browser check
(`npm run check`) passed. The last run had 193 of 193 tests passing and "All pages passed." The lab, the Compare page
and the Ax pages were not changed, except the Ax page's "Dilution workspace" link (P1). The step-by-step record is in
[site-pages-progress.md](site-pages-progress.md), and the open points are in [open-issues.md](open-issues.md).

Commits: P1 `28c5023`, P2 `01395f5`, P3 `9169e0a`, P4 `1629572`, P5 `9a9e143`, P6 `bec5e4d`, P7 `936cc98`, P8 `2f6e078`.

## What was built

| Step | Built |
| --- | --- |
| P1 Move and wire | `index.html` moved to `app.html` (the older workspace). The Ax page's "Dilution workspace" link now opens `lab/dilution.html`. The lab's Home links (`../`) reach the new main page. `src/site/site.js` holds `SITE_URL` (the only place the URL is written), the steps, the nav and the problem list. All new pages share one header and the lab's footer. |
| P2 Main page | Hero with the Wikipedia definition and its CC BY-SA credit. "How to use BO": five step cards, each one whole-card link with the title as the link text, then the sage band for steps 6 to 8 (text only). "BO in a lab" in two columns. The "Compare them yourself" band. |
| P3 QR code | `scripts/make-qr.mjs` writes `assets/qr-site.svg` (error correction M, 4-module quiet zone, navy on white, offline). The QR card has the alt text, caption and URL, at 200 px (160 px on a phone). Tests decode a PNG of the same code with jsQR and fail if the SVG is older than `SITE_URL`. |
| P4 Robot loop | `src/site/home-scene.js` reuses the lab's `createScene` and `buildScript`. It plays tests at 2, 25, 5, 18, 10.7 and 11.3 ml, holds 2 s, resets and repeats, at 3x. Play/Pause and Step. The Design / Make / Test / Analyze row and a status line. It pauses when the tab is hidden and starts paused under reduced motion. No engine, no optimizer, no storage. |
| P5 Problems and Design | One list component (`src/site/problem-list.js`). `problems.html`: step band from `?step=`, a list of buttons with `aria-current`, click, Enter, Space and arrow keys, `?problem=` in the URL, and a 16:10 visual placeholder. `design.html`: the built problem links to its lab; planned ones are aria-disabled; the visual follows hover and focus; "All problems". Both pages end with "Next" and "Back to the main page". |
| P6 Model | `model.html` with the outline and every placeholder tagged "Content to come". |
| P7 Acquisition | `acquisition.html`: lead, then EI, PI and UCB, each with a sentence, MathML (spoken aria-label plus a plain-text line), symbols, what it prefers and its setting, all taken from `src/acquisition/index.js`. A live figure built with the repo's GP and acquisition code: model panel, three score panels, ξ and κ sliders, "Run the next test with …", Reset, generated sentences and the "Next test at" table. |
| P8 Quality and docs | Every new page is in `npm run check` with its own checks. `scripts/site-shots.mjs` takes the screenshots below. README, `docs/architecture.md` (site map), `docs/quality-log.md` and `docs/open-issues.md` are updated. |

Acquisition figure, default settings (ξ = 0.01, κ = 2, four starting tests): next test at **EI 10.8 ml, PI 16.7 ml,
UCB 10.0 ml**. These equal `Optimizer.propose()` on the same data. The test checks four ξ/κ settings over three added
tests.

## Screenshots (docs/screenshots, 1280 px and 400 px)

| State | Files |
| --- | --- |
| Main page (robot loop mid-test) | `site-index-1280.png`, `site-index-400.png` |
| Problems, `?step=define` | `site-problems-define-1280.png`, `site-problems-define-400.png` |
| Problems, `?problem=mixing` selected | `site-problems-selected-1280.png`, `site-problems-selected-400.png` |
| Design | `site-design-1280.png`, `site-design-400.png` |
| Model | `site-model-1280.png`, `site-model-400.png` |
| Acquisition, initial | `site-acquisition-1280.png`, `site-acquisition-400.png` |
| Acquisition, after one "Run the next test with EI" | `site-acquisition-after-run-1280.png`, `site-acquisition-after-run-400.png` |

## Decisions and reasons

**For you to decide**
1. **The step order differs from the lab's control groups.** The site uses 1 Define, 2 Initialize, 3 Model, 4 Acquisition, 5 Design; the lab uses 1 Define, 2 Model, 3 Strategy, 4 Initialize. The lab was left unchanged, as asked.

**Structure**

2. **P1 adds a placeholder `index.html`.** Moving the old file would otherwise break every Home link and the Pages root until P2.
3. **The header is static HTML in each page.** The nav then works without JavaScript. A test checks the brand, the nav (only pages that exist, in order), `aria-current` and the footer.
4. **`app.html` keeps its old header and look.** It is the old workspace, and only its name changed.
5. **Step cards and "Next" lines link only to pages that exist.** P2 came before the pages it links to. Until then a card read "Page coming soon", and each later step turned its card into a link. `STEPS[].ready` in `site.js` records this, and a test keeps it equal to the files.
6. **Whole-card links use a stretched link.** The title is the only link text, its `::after` covers the card, and the card shows the focus ring. The browser check clicks the corner of each card.

**QR code**

7. **The URL under the QR code is written from `SITE_URL` by `src/site/home.js`.** This keeps the URL in one place. Without JavaScript the link reads "Optimization Live" and still works, because it is relative (`./`).
8. **pngjs was added as a third devDependency.** jsQR needs the pixels of the PNG.
9. **CI now runs `npm ci` before `npm test`.** The QR tests import the new devDependencies.

**Robot loop**

10. **The speed is 3x, as asked.** Tests with one water trip take about 5 s. The 25 ml test needs five trips and takes about 10 s, and the six tests average about 7 s.
11. **The waits run on the loop's own clock,** apart from the scene's clock. Pause, Step and a hidden tab therefore stop both. Analyze starts when the robot heads home after the camera.
12. **Step is always visible and works while paused.** Under reduced motion the loop starts on the finished rack. The first Step empties the rack, and each Step after that is one wait or one robot action.
13. **The page also loads `gp.js` (about 3 KB).** buildScript's constants import the lab's shared config, which reads the GP's jitter. The test forbids the engine, optimizer, runs, supplies, campaign and lab UI modules and any storage, and it caps the lab code at 40 KB.
14. **The scene is `aria-hidden`.** The heading and the Play/Pause and Step buttons are the accessible parts; the status line has `aria-live="off"`.

**Problems and Design**

15. **The Problems page without `?step=`** shows no band and "Next: 2 Initialize", as on step 1.
16. **The Design page's "Next" is step 6, text only.**
17. **Planned problems on the Design page are focusable** (`role="link" aria-disabled="true" tabindex="0"`). The visual can then follow keyboard focus as well as hover.
18. **The arrow keys** (Up/Left, Down/Right, wrapping), Home and End move the selection, and focus follows it.
19. **The list is drawn by JavaScript from `PROBLEMS`.** This gives one component for both pages. Without JavaScript the page says the list needs it.
20. **Placeholders carry a visible "Content to come" tag,** and each says what will go there.

**Acquisition**

21. **The figure uses the problem's own 0 to 30 ml** rather than the lab's default 0.1 to 29 ml, because the starting tests (2, 25, 5, 18) are written for 0 to 30 ml.
22. **The figure calls `getSurrogate('gp-matern').fit` and `getAcquisition(id).score` directly** on the optimizer's 401-point grid, and it skips tested points as the optimizer does.
23. **The sentences do not recompute any part of a formula.** EI's gives the mean's distance to the best in model sd, PI's quotes the PI score, and UCB's quotes −score (= μ − κσ). A test rejects `normalCdf`, `Math.exp`, `y* − μ − ξ` and `κσ` in the figure's code.
24. **The score panels sit under the model panel on the same x axis.** Each pick's dashed line therefore continues into the model panel, labelled EI, PI or UCB. Controls and sentences are in a right-hand column, and everything stacks at 400 px.
25. **A run adds the true value at that function's pick to shared data,** so all three panels refit together.
26. **The MathML is hand-written:** five formulas, each with a spoken aria-label and a plain-text `<code>` line.
27. **"Expected direction" for ξ and κ** is tested as follows. A larger ξ never lowers the model's σ at the EI and PI picks, and a larger κ never lowers it at the UCB pick.

**Also found**

28. **CI has failed on Node 22 since N2.2, before this checkpoint.** Three lab tests compare runs with the baseline exactly, and Node 22 differs in the last digit. It was left alone because it is lab test code; a 1e-9 tolerance would fix it (open-issues.md). The local gate (Node 26) and Node 18 and 20 pass.

## The thing I am least sure about

**The layout of the acquisition figure's three panels.** "Below it three small panels, one per function, each … with a dashed line up to the top panel at that x" and "panels stack at 400 px" can mean three panels side by side under the model panel. I stacked them as full-width rows on the model's x axis, so the dashed lines really line up with the top panel's x. On a wide screen the figure is taller than a side-by-side row would be. If you meant side by side, the change is in the CSS grid and the panel SVG widths in `src/site/acq-figure.js`. The dashed lines would then only mark each panel's own axis.

## Problems page (steps 1 and 2), rebuilt from the mockup

`problems.html` now follows the board "Page: Problems (steps 1 and 2)". Steps S1 to S6 and every decision are in
[problems-page-progress.md](problems-page-progress.md).

- **Hero:** "Steps 1 and 2", "Problems", "Define your problem".
- **Tab strip:** a white strip with a tablist of the three problems. Arrow keys, Home and End work, and `?problem=` keeps the choice. On narrow screens the strip scrolls sideways.
- **Selected problem:** title, one line, and the vial strip (1, 3, 7, 15 and 30 ml and the target), drawn with the lab's color model. Planned problems keep the placeholder.
- **Tile rows:** seven read-only "1 Define" tiles and three "2 Initialize" tiles, with values from the lab configuration. On narrow screens each row scrolls sideways.
- **Method:** the prior drawn by `methodFigure(state)`: a flat mean, the band, and three fixed-seed Matérn 5/2 samples from the engine's kernel, above a flat EI. It comes with chips, the note, and a spoiler checkbox that adds the true curve. Until the box is ticked, nothing about the true curve is in the page.
- **Bottom links:** "Open the lab" and the next step. A planned problem shows the sage band with "To come" tiles instead.
- **`?step=`:** `?step=define` and `?step=initialize` highlight and scroll to their row.
- **design.html** still uses the shared list ("open" mode) and links the dilution problem to the lab. This is checked in the browser and in a unit test.

Screenshots: `site-problems-{1280,390}.png`, `site-problems-spoiler-*`, `site-problems-initialize-*` and
`site-problems-planned-*` (`node scripts/site-shots.mjs --only problems`).

**Update (Initialize job, A2):** the tile now reads "Fixed" and the caption "…so the first tests can go anywhere.", so the
two agree. What was written at the time:

**What I am least sure about: the Initialize "Prior" tile and the figure's caption disagree.** The brief asked for
"Prior: Random" and the caption "the first tests are picked at random". But the lab starts every run from the same
fixed spread (2, 25, 5 and 18 ml) unless "same starting points" is turned off, which gives a seeded Latin hypercube.
The tile shows the lab's real default, "Fixed spread". The caption is kept word for word, as asked, so the two now
disagree. One of them should change: either the caption becomes "so the first tests come from a fixed spread", or
the lab's default changes.

## Initialize page (step 2)

`initialize.html` is the second step of the path. The main page's step card and the Problems page's "Next" now open
it; `problems.html?step=initialize` still highlights the row there. Steps and decisions are in
[initialize-page-progress.md](initialize-page-progress.md).

- **Your choices:** the same read-only tiles as the Problems page (Prior "Fixed", 4 first tests, no earlier tests), taken from the lab config.
- **Your turn:** click the water axis (or type up to N amounts) to place first tests, from 0.1 to 29 ml. Markers are removed by click or Delete, a live region announces each change, and Reset clears them. "See your model" refits the engine's GP (Matérn 5/2, fixed length scale 0.25) to the true ΔE after every change. With fewer than two tests it shows the prior, as the engine does.
- **The four strategies:** Fixed (the lab's 2, 25, 5, 18 ml), Random (seeded), Latin hypercube (the optimizer's `latinHypercube`) and an illustrative Sobol pattern. Each card shows its own model in blue and the student's in orange. "Draw new first tests" redraws Random and Latin hypercube, and the First tests slider sets N from 2 to 6 for everyone. The first view uses the first seed where Random leaves a large gap and Latin hypercube does not (seed 1).
- **Best practice:** four tiles. "How many?" is computed from the lab's budget and N.
- **Shared parts:** every water axis on the page comes from `src/site/water-axis.js`, and `LOG_AXIS_NOTE` is shown once. ΔE runs from 0 to 80, as on the Problems page.

Screenshots: `site-initialize-{1280,390}.png`, `site-initialize-picked-*` (four typed picks) and `site-initialize-six-*`
(slider at 6), from `node scripts/site-shots.mjs --only initialize`.

**What I am least sure about: one pick shows no model.** The engine fits no model until it has two tests, and a GP
fitted to one test scales its band by the spread of the data, which is zero. It would draw a band only about ±2 ΔE
wide everywhere, the opposite of "wide where you did not test". So after the first click, card 2 still shows the
prior with that test as a dot. Students may expect the model to react to the first click. If it should, the page
needs a fixed prior scale (for example the illustrative sd of 15) instead of the engine's data-scaled one, and that
would no longer be the engine's model.

## Model page (step 3)

model.html is now the real page, built in steps M1 to M8; steps, commits and decisions are in
[model-page-progress.md](model-page-progress.md).

- **1 More tests, less uncertainty:** a sandbox on the log water axis. Start from 4 Sobol, Latin hypercube or random tests, or click or type your own (diamonds, numbered; design tests are numbered circles), up to 12. x* can be dragged, moved with the keys or typed. Controls for ℓ, the kernel, noise and the spoiler. An uncertainty minimization meter (the share of the starting uncertainty the tests have removed) with a 90% goal. One test shows the prior and a hint; the model starts at two.
- **2 The mechanics of a Gaussian process:** the seven steps as a flowchart (box 7 shows μ and σ at x*), the code of downloads/gp_posterior.py with numbered badges and the live ℓ and noise, the printed w, μ̂ and (μ, σ) before -> after the last test, Undo last test, and the full script to download. src/site/posterior-steps.js is the displayed maths; a test holds it to createGP to 1e-9, and another to the Python to 1e-6.
- **3 The hyperparameters:** both kernels in MathML next to a live similarity plot (k against distance, with the ℓ marker), too short / chosen / too long panels on the sandbox's tests (the middle one is the engine's own choice), noise ignored against noise told, Let the data choose, and links to Compare.
- **4 Check yourself:** five questions, with explanations and review links, a score and Try again.

Checked in the browser at 1280, 1024, 768 and 390 px (no sideways scroll; blocks stack under 800 px; no text under
11 px at 390 px), with the keyboard only (adding, moving and removing tests, x*, the quiz) and with reduced motion.
Screenshots: `site-model-{1280,390}.png`, `site-model-picked-*` (Sobol and a test at 12 ml) and `site-model-90-*` (90% reached).

**Settled by the review fixes (F1):** the Python file now follows the flowchart's order, so the badges and the comments agree. What was written before:

**What I am least sure about: the step numbers in the code window.** The Python file, kept verbatim as asked, numbers
its blocks 1, 2, 3 (k*), 4 (Cholesky), 6/7 and 8; the flowchart numbers them 1, 2, 3 (Cholesky), 4 (k*), 5, 6, 7. The
code window puts the flowchart's number in a badge on each block, so the block commented "Step 3" carries badge 4.
That is accurate but may confuse a student; renumbering the Python comments (or the flowchart) would remove it.

### Model page, review fixes (F1 to F7)

- **Step numbers:** downloads/gp_posterior.py now runs its blocks in the flowchart's order, Step 1 to Step 7. Each code-window badge is the number in its block's own comment. Every printed number is unchanged.
- **Section 1:** the plot spans the full width. From 601 px it is drawn 900 units wide so its text keeps its size. The controls sit under it in one card with three columns: Your tests, the uncertainty meter, The model (later made compact, see below).
- **Section 2:** each flowchart box is level with its code block. Arrows join each step to the next, and a return arrow from step 7 into step 2 carries "A new test is added" and reads "add a test". The figure's text says "Seven steps in order. After step 7, a new test sends you back to step 2."
- **Section 3:** the prior-samples card is gone. The similarity-against-distance plot now has its own card next to "The rule". The visible plain-text copies of the formulas are now for screen readers only. The too-long caption reads "It is stiff".
- **Section 1, F7:** once there is a model, a line under the plot says "The band is narrow near your tests and wide between them."
- **Section 4:** the quiz is a carousel showing one question at a time, with dots, Back and Next, and a score slide with result dots and Try again.

Screenshots: `site-model-{1280,390}.png`, `site-model-picked-*` (the flowchart with its arrows), `site-model-90-*`,
`site-model-quiz-*` (mid-way) and `site-model-quiz-end-*` (4 of 5).

### Model page, second review fixes (G1 to G4)

- **The meter is called "Uncertainty minimization".** This covers its label, ARIA text, announcements and code names. The number and the 90% goal are unchanged.
- **The card under the sandbox is a compact dashboard.** It has three rows, 174 px tall at 1280 instead of about 425:
  - Start with Sobol | Latin hypercube | Random, then Clear and Add.
  - The meter, with "goal 90% · tests used n" beside it.
  - Kernel, Noise sd, x*, Show true curve, and a live link "ℓ = 0.25, change in section 3".
- **One length scale slider for the whole page.** It sits under the similarity plot, with Let the data choose, and drives the plot, the sandbox, the code window and the length scale panels.

Screenshots: `site-model-picked-{1280,1024,768,390}.png` (the dashboard at each width), `site-model-{1280,390}.png`,
`site-model-90-*` and the quiz states.
