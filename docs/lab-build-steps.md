# Lab: dilution, build steps

## Starting point: the repo already exists
This is an existing repo, https://github.com/benderill/agent-O (live at https://benderill.github.io/agent-O/). Edit it in place. Do not start a new project and do not recreate what exists. When these docs were written the repo had:
- `index.html` + `src/ui/app.js`: the current dilution workspace (beaker, budget 8) and Ackley (`?problem=ackley`), with its own old teal/amber styling in `css/style.css`.
- The engine in `src/` (optimizer, surrogates, acquisition, core, problems) with 41 passing tests (`npm test`) and `npm run check` (headless browser checks, screenshots to `docs/screenshots/`).
- Phase 0 is done: `docs/honegumi-notes.md` records real findings (Ax 0.4.3 with the older `AxClient` service API, Honegumi 0.4.1, the `pandas<3` pin, the real Honegumi option rows, and that Honegumi has no guides on acquisition functions).
- Phase 2 for dilution is done: `ax/dilution.html`, `ax/dilution.py`, `ax/dilution.ipynb`, `ax/color_model.py`, `ax/generated/`, `scripts/build_ax.py`, golden fixtures in `tests/fixtures/`, Python tests, and CI in `.github/workflows/ci.yml`.
- Not built: the Home page, other lab problems, the concept pages, the new design, and the lab described here.
The new lab is added beside the existing workspace at `lab/dilution.html`, and the old workspace keeps working until the swap in L31. Anything below that says "build" for something that already exists means "adapt the existing one". Read `docs/open-issues.md` and `docs/quality-log.md` first.

Build `docs/lab-spec.md` in the small steps below, in order. One step is one small change, about 150 lines of code or less, with its own check. After each step: `npm test` is green, you commit with a message `lab: L<n> <title>`, and you move on. After the last step of each checkpoint group (A to F), stop and report to the owner with screenshots (when there is UI) and wait for approval before the next group.

Rules for every step
- Reuse what exists: `src/optimizer.js`, `src/surrogates/`, `src/acquisition/`, `src/core/`, `src/problems/dilution.js` and `color-model.js`. Do not rewrite or fork them.
- Keep the engine pure (no DOM) so it runs under `node --test`. UI code only reads engine state and sends it commands.
- No new runtime dependencies. Relative URLs only. Colors only from the Design spec custom properties, except inside the scene, which uses the physical colors in the reference prototype.
- If the spec is ambiguous or something it asks for is impossible, write the question in `docs/open-issues.md`, pick the simplest reasonable option, and say so in your report.
- Quality loop (see `docs/build-plan.md`) applies to every UI step: look at the screenshots yourself and fix what is wrong before reporting.

## Checkpoint A: the engine (no UI)
**L0 Read and confirm.** Read `docs/lab-spec.md`, `docs/design-spec.md`, `docs/architecture.md`, `docs/honegumi-notes.md`, `docs/open-issues.md`, `docs/quality-log.md` and the code listed above. Add a Phase 1b / 1c / 2 pointer to `docs/build-plan.md` that refers to these docs. Run `npm test` and `npm run check` and note the results (41 tests passed at handoff). Open the mockup canvas boards listed in the spec. Write a 10-line summary of the plan, anything in the spec that conflicts with the existing code, and your questions, to `docs/open-issues.md`. Done when: summary written, tests green, build-plan pointer added.

**L1 Fixed starting points in the optimizer.** In `src/optimizer.js` add an optional constructor option `initX` (array of points in real units; converted with `toUnit`). When given, it replaces the Latin hypercube design and sets `nInit` to its length. Done when: a test shows `new Optimizer({problem: dilution, initX: [[2],[25],[5],[18]], budget: 10})` evaluates exactly those four first, then proposes model-chosen points; existing tests unchanged.

**L2 Lab constants.** `src/lab/config.js` (problem-independent where possible) and `src/lab/dilution/config.js`: capacities (dye 6 ml, water 60 ml), vial count 11 (target + 10), budget 10, fixed start `[2, 25, 5, 18]`, dye per test 1 ml, low-supply threshold 25%, storage key. Done when: a test asserts these values and that the fixed start has no point within 3 ml of 11.

**L3 Supplies.** `src/lab/supplies.js`: `createSupplies({dye, water})` with `canRun({waterMl})` returning `{ok, short: 'dye'|'water'|null, have, need}`, `drawDye(ml)`, `drawWater(ml)`, `refill('dye'|'water')`, `level(kind)`, `fraction(kind)`, `status(kind)` returning `'ok' | 'low' | 'empty'`. Never goes negative. Done when: tests cover exact boundary (1.000 ml available, 1.000 needed is ok), refills, and the 25% low state.

**L4 Robot script.** `src/lab/dilution/script.js`: `buildScript({vialIndex, waterMl})` returns the action list in the spec (dye pickup, dispense into vial, water pickup, dispense, mix, camera over vial 0 then the test vial, home). Done when: tests check the order of actions, that dye ml is exactly 1, that water ml equals the input, and that every `dip` is followed by a `lift`.

**L5 Run engine.** `src/lab/engine.js`: `createLab({ makeProblem, config })` holding settings, supplies, vial contents, the `Optimizer`, and the run state machine from the spec. API: `setSettings`, `start()`, `next()` (prepare the next test: ask the optimizer for the proposal, check supplies, return `{status:'ready', script, proposal}` or `{status:'waiting', short, message}`), `complete(result)` (called after the script finished: records the observation, updates vials and supplies), `pause/resume`, `cancel()`, `addSupply(kind)`, `emptyVials()`, `finish()`. Emits events through `on(event, cb)`: `fit`, `acq`, `start-point`, `random`, `aspirate`, `dispense`, `camera`, `tell`, `short`, `paused`, `added`, `cancelled`, `done`. Done when: headless tests simulate a full 10-test run for each surrogate, a run that stops for dye and resumes with the same proposal, cancel mid-run (vials emptied, settings unlock, supplies unchanged), illegal transitions rejected, and the same four starts for every run when `sameStart` is on.

**L6 Terminal formatter.** `src/lab/log.js`: turns engine events into the exact line formats in the spec (with the real numbers and 3 decimals for ml). Done when: snapshot tests for every event type.

Checkpoint A report: list of test names, one example 10-test log printed from a headless run (paste it in the report), and anything surprising.

## Checkpoint B: the Run page without the animation
**L7 Design tokens and page skeleton.** Add the new palette and type from `docs/design-spec.md` as CSS custom properties in a new `css/site.css` used by the new pages only (leave `css/style.css` and the old pages alone; a later restyle will move them). Then build `lab/dilution.html` with the shared header, nav and the Run/Compare/Code tab bar, matching the "Lab: dilution" board, static content only. Compare is a stub page. The Code tab links to the existing `ax/dilution.html`. Add the new pages to the page list in `scripts/check-site.mjs` and `tests/site.test.js`. Done when: screenshots at 1280 and 400 px look like the board, `npm run check` passes for the new pages, links resolve under the `/agent-O/` subpath.

**L8 Optimizer controls.** Selects and the ξ/κ slider from the registries, Start run, Cancel run with inline confirmation, locking rules. Done when: you can start and cancel a run headlessly through the UI, controls lock and unlock, and the confirmation text shows the real number of finished tests.

**L9 Bench controls.** Gauges (number plus bar), the red-outline cue and the banner when short, Add dye, Add water, Empty vials, Pause. Done when: with the engine stubbed to run instantly, running 10 tests triggers a dye shortage near test 7 and a water shortage, adding supplies resumes, and the gauges and banner match.

**L10 Plots.** Surrogate and Acquisition SVG plots from `engine` analysis: log1p x axis with the tick labels in the spec, band, numbered points, next-test dashed line shared by both plots, marker and label on the acquisition plot, target hidden until the run ends or "Show the answer" is ticked. Done when: tests for the water-to-x coordinate mapping, screenshots after tests 4, 7 and 10 look right, and the random surrogate shows only points.

**L11 Terminal and readouts.** The log panel using L6, auto-scroll rule, status line (aria-live), ten progress dots, swatches, color distance, best so far. Done when: a full headless run produces a log whose numbers equal the engine's history.

Checkpoint B report: screenshots of: idle, mid-run, waiting for dye, finished. Wait for approval.

## Checkpoint C: the animation
Build the scene from the working prototype `docs/reference/robot-scene.html` and the "Animation" section of the spec. Read the prototype first. Port it, do not redesign it. The scene is `src/lab/dilution/scene.js` with the contract in the spec.

**L12 Static scene.** Draw rig, reservoirs, the 11-vial rack and the camera from state (`setVials`, `setSupplies`), no motion. Done when: screenshots match the prototype's look, and changing supplies or vial contents in a test page redraws correctly.

**L13 Motion primitives.** One at a time, each with a tiny demo page or test: `move` (carriage x), telescoping guide rail with `dip` and `lift` to the travel height, plunger with `aspirate` and `dispense`, liquid levels in tip, reservoirs and vials, `mix`, `camera` (slides under vial 0, then the test vial). Done when: for each primitive a screenshot sequence shows it working, and the checks below pass.

**L14 Playback and engine hookup.** `play(script)` as a promise, `onAction` start/end callbacks, `pause`, `resume`, `step`, reduced motion. Connect: engine `next()` gives a script, the scene plays it, supplies and log update at action times, `complete()` runs when the promise resolves. Done when: a headless browser run completes 10 tests with the scene, with Pause mid-test and Step working, and the animation clock is the only thing Pause changes.

Animation acceptance checks (all must pass, verify with screenshots at several moments):
- The pipette is never detached; the guide rail is shorter when the pipette is up.
- Between moves the tip is only a little above the reservoir walls and vial rims, never at the top rail.
- The tip goes below the liquid surface in the reservoirs (even as the level drops) and into the vial.
- Dye and water levels visibly drop over a run. Vial colors match `dilutionRGB` at each moment.
- The camera is visible, moves under the target vial then the test vial, and lights up at each.
- Nothing overlaps labels or text; vial numbers readable at 400 px wide.
- With `prefers-reduced-motion` the run still completes and Step shows each action.

Checkpoint C report: a short screen recording or a frame sequence of one full test, and the checks above ticked. Wait for approval.

## Checkpoint D: Compare, Code, polish
**L15 Saved runs.** `src/lab/runs.js`: `save(run)`, `list()`, `remove(id)`, `clear()`, max 3 slots, corrupt-storage safe. Save to Compare appears when a run finishes. Done when: unit tests with a fake storage, including corrupt JSON and a fourth save being refused with a clear message.

**L16 Compare page.** Slots, the same-starts checkbox, takeaway sentence, progress chart, summary table, test strips, final surrogate plots, all from saved data per the spec. Done when: tests for the takeaway sentence (including "never"), refits give the same plots every time, and screenshots with 1, 2 and 3 saved runs look right.

**L17 Code tab link.** The Code tab links to `ax/dilution.html`, which is reworked in Checkpoint F to carry the same header and tab bar. Until then it keeps its current look. Done when: the tab link works from all three lab pages and back.

**L18 Phone layout and accessibility.** Phone order from the spec, no horizontal scroll at 400 px, tab and button focus order, labels on every control, 44 px targets, all information available without color, scene `aria-label` updates. Done when: screenshots at 400 px and a keyboard-only run through start, pause, add dye, cancel.

**L19 Quality loop for the lab.** Run the full Quality loop on the three lab pages, update `docs/quality-log.md`.

Checkpoint D report: screenshots of the Run, Compare and Code tabs, a 3-run Compare page, the 10-test terminal log. Wait for approval.

## Checkpoint E: the concept pages
Three pages from the mockup boards "Page: Bayesian optimization", "Page: Surrogate models", "Page: Acquisition functions". Copy and layout are in the boards. Use the shared header, nav and footer. The nav becomes: Lab, Bayesian optimization, Surrogate models, Acquisition functions, Take it to Ax.

**L20 Reconcile the mockup with the Phase 0 notes.** Phase 0 is already done in `docs/honegumi-notes.md`. Do not redo it, except to re-check anything older than a few weeks. Go through every "[Confirm]" or uncertain statement in the concept-page boards (Honegumi rows, "In code" lines, BoTorch class names) and mark each confirmed, corrected, or removed, writing the result to `docs/honegumi-notes.md`. Facts already known: the real Honegumi option rows are in that file; Honegumi has no row for the acquisition function; it has no guides on acquisition functions or high-dimensional problems; generated scripts use `AxClient` from Ax 0.4.3. BoTorch class names and Ax defaults must be checked in the installed packages. Done when: every uncertain statement is resolved and the concept pages will only state confirmed things.

**L21 Lab presets from the URL.** The lab reads `?surrogate=gp-rbf&acq=ei` (ids from the registries) and preselects them; unknown values are ignored. Done when: tests for the parser and a screenshot of the lab opened with a preset.

**L22 Loop animation component.** `src/lab/loop-animation.js`: the "whole process" animation for the Bayesian optimization page, driven by the real engine on the dilution problem (no robot): top panel surrogate with band and points, bottom panel acquisition curve, shared next-test line, four steps (5 Design, 6 Build, 7 Test, 8 Ask) highlighted in turn. Controls: Play, Pause, Step. It uses the fixed starting points and a seeded run so it is the same every time. With reduced motion it starts paused. Done when: screenshots at each of the four steps in two consecutive rounds, and a test that its data equals a headless engine run.

**L23 Page: Bayesian optimization.** The page from the board: Wikipedia definition with credit and the CC BY-SA note, steps 1 to 4 and 5 to 8, the loop animation, the table "Choosing these in Honegumi or Ax" (rows verified in L20), links to Surrogate models, Acquisition functions, the Lab, and the Ax page. Done when: screenshots at 1280 and 400 px, links resolve.

**L24 Page: Surrogate models.** Facts, the four model kinds each with a small drawing and an "In code" line (verified in L20), a "See the surrogate change" block that is a real small interactive (kernel selector and a "remove a test" button over five fixed points, computed with `src/surrogates/`), and the Honegumi/Ax links. Done when: the interactive changes the curve and band correctly, and a test checks the five-point fit.

**L25 Page: Acquisition functions.** Same structure for expected improvement, probability of improvement, upper confidence bound, Thompson sampling, and batch variants, with a working "adventurousness" slider block over a fixed surrogate. Done when: moving the slider moves the acquisition peak as expected (test: UCB peak position is monotonic in kappa for the fixed case).

Checkpoint E report: screenshots of the three pages (desktop and phone), the Phase 0 notes summary with what was confirmed or corrected. Wait for approval.

## Checkpoint F: the real code (Ax), adapting what exists
The dilution Ax page, script and notebook already exist (Phase 2). This checkpoint brings them in line with the new lab and gives the page the lab's header and tab bar. Do not invent Honegumi or Ax code or API names; use what Honegumi generates and the installed Ax version (0.4.3, `AxClient`). If something cannot run in the environment, label it "untested".

**L26 Check the Python port against the lab.** `ax/color_model.py` and the golden fixtures already exist. Add golden values for the water volumes used in the lab's fixed starting design and in the lab's test run, and extend the tests in `tests/python/` and `tests/fixtures.test.js`. Done when: Python and JavaScript agree on ΔE at all those points to the existing tolerance.

**L27 Honegumi script for the lab settings.** Update `scripts/build_ax.py` so the generated script uses the lab's budget (10 trials) and, if Honegumi's "existing data" option or `AxClient.attach_trial` supports it, the same four starting points `[2, 25, 5, 18]`. Check that in the installed version first. If it cannot match, keep Ax's default start and say so on the page. Record the exact options in `docs/honegumi-notes.md`. Keep the unedited Honegumi output in `ax/generated/`. Done when: the generated script runs.

**L28 Script, notebook and comparison.** Rebuild `ax/dilution.py` and `ax/dilution.ipynb` with `scripts/build_ax.py`, run end to end, run over 10 seeds, and update `ax/run-status.json` and the "Dilution: browser versus Ax" table in `docs/honegumi-notes.md` with the new budget. State plainly any reason the medians differ (for example Ax's Sobol start). Done when: the notebook runs top to bottom with saved output, and CI still passes.

**L29 Code page restyle.** Rework `ax/dilution.html` (and `src/ui/ax-page.js` if needed) to the "Take it to Ax" board in the new design: shared header and the Run/Compare/Code tab bar (Code selected), mapping table, script with Copy button, Open in Colab, Honegumi settings, keep-learning links using the real pages in the notes, credits and licenses. Keep the existing test that the page shows the real script and make it still pass. Done when: screenshots at 1280 and 400 px match the board and `npm run check` passes.

**L30 Terminal to code.** A short section on the Code page that maps each kind of terminal line in the lab (`fit`, `acq`, `tell`) to the Ax calls that do the same, using names that appear in the generated script (`AxClient`, `get_next_trial`, `complete_trial`, and so on, as the script actually has them). Every name shown must appear in the generated script or the Ax 0.4.3 documentation; remove any that cannot be confirmed. Done when: a test checks that each shown name occurs in `ax/dilution.py`.

**L31 Swap the old workspace.** When the lab is approved: in `index.html` and `src/ui/app.js`, make the dilution entry point to `lab/dilution.html` (a link or a redirect that keeps `?problem=dilution` working) while Ackley stays in the old workspace. Update the header links, `README.md` (new "Lab: dilution" section, "Where Honegumi fits"), `docs/architecture.md`, `scripts/check-site.mjs`, and the CI workflow's page list. Done when: every old link still lands somewhere sensible and `npm test` and `npm run check` pass.

**L32 Final quality loop and docs.** Full Quality loop on every new or changed page (lab Run, Compare, Code, three concept pages), update `docs/quality-log.md` and `docs/open-issues.md` (list the old pages that still use the old design as the follow-up restyle).

Final report: what was built or changed, test counts (JavaScript and Python), screenshots of every page at desktop and phone width, the 10-test terminal log, the Python versus browser comparison, open issues.
