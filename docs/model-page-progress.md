# Model page progress

To resume: "continue from docs/model-page-progress.md".

The task: replace the placeholder model.html with the real Model page (step 3), in steps M1 to M8, following
model-page-prompt.md. One commit per step ("model: M<n> <title>") after `npm test` and `npm run check` pass, then push.
Each step's hash is filled in by the next commit. To resume: "continue from docs/model-page-progress.md".

**Known failures:** the brief expects four tests to fail on main (three "reproduces the runs recorded before N2 exactly"
baselines and tests/site-qr.test.js). On this machine all of them pass (Node 26, pngjs installed); the baselines fail only
in CI on Node 22, by a last-digit difference (docs/open-issues.md). They are left alone.

## Steps

| Step | What | Commit | Left over |
| --- | --- | --- | --- |
| M1 | posterior-steps.js and tests | 242ba3b | None. |
| M2 | downloads/gp_posterior.py | 3b0b146 | The page links it in M5 (the link check then fetches it). |
| M3 | model-figure.js | 557fae3 | Styles come with the page (M4). |
| M4 | Shell and sandbox | e202d49 | Sections 2 to 4 come in M5 to M7. |
| M5 | Calculation panel | fa83230 | None. |
| M6 | Hyperparameters | 4cb452a | None. |
| M7 | Check yourself | fce3d19 | None. |
| M8 | Narrow screens, checks, report | a8e8622 | None (decision 13 was settled by F1). |

## Fixes (model-fixes-prompt.md)

| Step | What | Commit | Left over |
| --- | --- | --- | --- |
| F1 | One step numbering, and small text fixes | 24df906 | None. |
| F2 | Section 1: the plot on top, the controls below it | 5c64ef6 | None (screenshots in F6). |
| F3 | Section 2: arrows between the steps, and a loop back to step 2 | bff2064 | None. |
| F4 | Section 3: the k-against-distance plot replaces the prior samples | 6c64a49 | None. |
| F5 | Section 4: the quiz becomes a slider | 9b52ac4 | None. |
| F6 | Checks, screenshots and report | 1ef4046 | None. |
| F7 | (optional) "What to look at" line in section 1 | 6e3379a | None. |

## Second fixes (model-fixes-2-prompt.md)

| Step | What | Commit | Left over |
| --- | --- | --- | --- |
| G1 | "Doubt removed" becomes "Uncertainty minimization" | 524faa2 | None. |
| G2 | A compact dashboard under the section 1 plot | 714fb69 | Screenshots in G4. |
| G3 | The length scale slider goes under the similarity plot | cfe75b4 | None. |
| G4 | Checks, screenshots and report | (follow-up commit) | None. |

## Decisions

Decisions 1 to 10 are the brief's own (model-page-prompt.md, "Decisions"), kept as written:

1. All x positions go through water-axis.js. The ΔE axis is 0 to 80 (DE_TICKS); a value above 80 is held at the top edge, as on Initialize.
2. The band is mean ± 2σ everywhere, said once under the plot. The printed block and box 7 show μ and σ (one sd).
3. Sandbox fits use the slider's ℓ and noise (no grid search); only "Let the data choose" and section 3's middle plot use the engine's grid search.
4. posterior-steps.js is a second implementation for display, proven equal to createGP's predict to 1e-9.
5. The design buttons replace the current tests ("Start with …").
6. One test is not a model; the first model appears at two tests.
7. Sections are numbered 1, 2, 3, 4; the first heading is "More tests, less uncertainty".
8. The noise slider is both the world's noise and what the model is told; section 3 separates the two.
9. Seeds are fixed (noise draws, prior samples, noisy example readings).
10. Section 3's panels follow the sandbox's tests, falling back to the example tests (and saying so) with fewer than three.

Decisions made while building:

11. **Checked before building:** every number in the brief matches the engine. The worked example: ȳ 30.72, s 27.52, k* [0.089, 0.371, 0.935, 0.697], w [0.031, −0.132, 0.862, 0.265], μ̂ −0.914, μ 5.58, σ 6.47 (createGP: 5.579, 6.467); after 12 ml μ 3.23, σ 2.94. Python block: 6.743 / 2.673, then 3.172 / 1.241. Doubt removed: 0.831, 0.783, 0.699, 0.746, 0.585.
12. **gp.js now exports `BASE_LENGTHSCALES`** (one word, as the brief allows; no behavior change), so `logLikelihoods` scores exactly the engine's grid.
13. **Step numbers (settled by F1).** The Python file used to number its blocks 1, 2, 3 (k*), 4 (Cholesky), "6/7", 8, unlike the flowchart. F1 reordered the file to the flowchart's order (1 standardize, 2 K, 3 Cholesky, 4 k*, 5 weights, 6 mean and variance, 7 back to units); the code window's badge on each block is now the number in its own comment.
14. **posterior-steps.js also exports `posteriorGrid`** (one factorization for all 121 grid points, for the plot and the doubt meter) and `logLikelihoodAt` (for the "too short" and "too long" captions). Like gp.js, a data spread of zero is treated as 1.
15. **M2: the run tests look for Python** as python3, python, then the repo's .venv, and need numpy; without one they are skipped with "python3 with numpy not found" (CI has python3 but no numpy, so there they skip). The file is plain static content in downloads/, served by GitHub Pages like ax/dilution.py; README names it.
16. **M3: init-figure.js now exports `GEOM`** (its viewBox geometry) so the Model plots share it; the Initialize page is unchanged. The figure builders return the SVG followed by a visually hidden paragraph (the text equivalent), and reuse the Initialize CSS classes (if-tick, if-band, ...) so both pages look alike.
17. **M3: markers and x* carry their keyboard roles in the SVG** (tests: role=button with a label naming the test, its kind, ml and ΔE; x*: role=slider with aria-valuenow and aria-valuetext); the page wires the keys in M4. x* has a handle labelled "x*" on the axis and a readout "x* = 9.0 ml: μ 5.6, σ 6.5" in the plot.
18. **M3: the axis source scan now also rejects `Math.log(31`**, after a first draft of the true curve had its own log mapping.
19. **M4: measured values never go below 0** (`max(0, trueDeltaE + sd · draw)`), as the lab's camera (noise floor 0). The draws are one fixed standard normal per test position (seed 2026), so the noise slider rescales the same draws.
20. **M4: clicking a marker removes it**, as on the Initialize page; the keyboard does the same with Delete or Backspace, and the arrow keys move a test by 0.1 ml (focus stays on it). After a removal, focus moves to the next marker, or to the "Add a test at" field when none is left. A click on x* never adds a test; x* can be dragged, moved with the arrow keys (0.5 ml), Home and End, or typed.
21. **M4: the design buttons use firstSeed(4)** (seed 1) for random and Latin hypercube, so "Start with 4 random" always gives the same four, like the Initialize page's first view.
22. **M4: the doubt meter is a role=meter bar** with a dashed goal mark at 90% and its value in words; reaching 90% is announced once, and "Tests used: n" becomes "Reached 90% with n tests" while it stays at or above 90%. The announcement after an added test reads "Added test 5 at 12.0 ml, doubt removed 83%".
23. **M4: model.html drops the old placeholder outline**; the P6 test of it in tests/site-problems.test.js is replaced by the Model page tests.
24. **M5: the four Sobol tests are the worked example's tests** (u = 0.1, 0.35, 0.6, 0.85 give 0.4, 2.3, 6.8 and 17.5 ml), so "Start with 4 Sobol" then adding 12 ml shows exactly the brief's printed numbers.
25. **M5: the code window shows the Python as written** (`POSTERIOR_CODE`, tested equal to the file's posterior()); only the signature shows the live ℓ and noise. The Python file has no kernel switch in the signature, so choosing Gaussian in the sandbox does not change the code window (the file's KERNEL setting is "m52").
26. **M5: equations in the flowchart use a math font** (Cambria Math, STIX Two Math or Latin Modern Math, else the sans font) because the serif font drew the hats of μ̂ and σ̂ apart from the letters; boxes 6 and 7 join their two equations with "and" because SVG collapses spaces.
27. **M5: under 480 px the flowchart keeps its 440 px width and scrolls sideways** in a focusable region (scaled down, its captions fell to 10.6 px); the code and printed blocks scroll sideways and never wrap.
28. **M5: "Undo last test"** is enabled only right after a test was added (click or typed) and restores the list before it; a removal, a design or Clear ends the undo.
29. **M6: the length scale panels use the sandbox's noise and kernel** with its tests (or the example tests), so "chosen by the data" is what the engine would pick for that data. With the example tests the engine picks ℓ = 0.35; too short (0.05) scores −2.4 and too long (0.9) −12.3 relative to it.
30. **M6: "Let the data choose" sets the sandbox's ℓ to the engine's choice**, which is on gp.js's grid (0.04, 0.07, 0.1, 0.15, 0.22, 0.35, 0.6, 1.0) and so not always on the slider's 0.05 steps: the read-outs show the exact value (for example 0.35) while the slider thumb sits at the nearest step. Section 3 has its own "Length scale ℓ" slider, kept in step with the sandbox's.
31. **M6: the noisy example readings** come from seed 44 (sd 4, never below 0): 75.44, 37.48, 4.44, 2.58 and 1.46 ΔE at 0.4, 2.3, 6.8, 17.5 and 12 ml; both noise panels use ℓ 0.25. The test pins the readings at 6.8 and 12 ml and checks the told model's band at 6.8 ml is more than three times wider.
32. **M6: the kernel and prior-sample plots carry small legends** (line sample and name) instead of labels on the curves, which overlapped.
33. **M7: each question can be checked again** after changing the answer; the score counts each question's latest check and appears once all five have been checked. A checked card also gets a colored left edge (pine right, orange wrong), always together with the words "Right." or "Not quite.". The review links jump to the section headings (ids hSandbox, hNoise, hMechanics, hLength), which a test checks exist.
34. **M8: checks** run in npm run check (page "model"): 1280, 1024, 768 and 390 px with no sideways scroll and every two-column block stacked under 800 px (the flowchart and code stack under 1000 px), the 11 px rule at 390 px, keyboard-only use of the sandbox and the quiz, and prefers-reduced-motion (the doubt bar's only animation is off).
35. **M8: the x* readout sits at the top right of the plot**: at the top left it covered the high-ΔE tests at low water.
36. **M8: screenshots** come from `node scripts/site-shots.mjs --only model` (site-model, site-model-picked, site-model-90, each at 1280 and 390 px); the old site-model-400.png of the placeholder page was removed. docs/axis-audit.md lists the page's figures; the old open issue about them is closed.
37. **F1: the Python file's posterior() is in the flowchart's order**: Cholesky before k*, k* before the two solves, mean and variance as one step 6 (both print as "Step 6"), back to units as step 7. The returned values are the same (the Python-vs-engine test to 1e-6 and the printed 6.743 / 2.673 and 3.172 / 1.241 still hold). The code window's badges come from the comment's own number (`stepOfLine`), so the badge mapping table is gone.
38. **F1: the "New test" pill** reads "A new test is added: u and y each grow by one"; after a test the student added it reads "A new test is added: 12.0 ml gives ΔE 1.24, so u and y each grow by one". The "too long" caption reads "It is stiff: it misses the bends." The plain-text copies of the two kernel formulas in section 3 are visually hidden (screen readers still get them); the Acquisition page keeps its visible copies.
39. **F2: the sandbox gets a wide drawing.** At full content width the 520-unit plot would scale its text to about 26 px, so from 601 px the sandbox is drawn 900 units wide (same height, ΔE axis and water mapping; `SANDBOX_WIDE` in model-figure.js) and under 601 px with the shared 520-unit geometry. The page redraws when the media query changes, and clicks map through the geometry in use. The other plots on the page keep the shared geometry.
40. **F2: the controls card has three columns** (Your tests, Doubt removed, The model) separated by hairlines, one column under 800 px. "Doubt removed 78%" is now the middle column's heading (the percentage keeps its id). Every id, label, role, key and announcement is unchanged; the "Tests used" line has a fixed minimum height, so "Reached 90% with n tests" does not move anything.
41. **F3: the boxes line up with the code.** Side by side (over 1000 px), the page measures where each "# Step n" comment starts in the code window and puts box n level with it; the flowchart is as tall as the code column minus its two notes. If the blocks were ever closer than a box plus 18 px, or the column too short, it falls back to boxes spread evenly. Stacked (and in the 440 px scroll box under 480 px) the boxes are spread evenly. The layout is recomputed after every change and on resize.
42. **F3: the return arrow carries a shorter pill.** Turned along the arrow, the pill reads "A new test is added: u and y each grow by one" (the one with the ml and ΔE of the last test was too long to fit); those numbers are in the figure's text equivalent ("The last test added: 12.0 ml gives ΔE 1.24 ...") and in the lead sentence. "add a test" labels the arrow where it leaves box 7. Box outlines, arrows and arrowheads are navy, 2 px arrows with heads drawn in the SVG; the SVG's label and desc say "Seven steps in order. After step 7, a new test sends you back to step 2." and "Step 1 leads to step 2" and so on. Box 7's live μ and σ moved to its caption line so they do not touch the longer equation.
43. **F4: the prior-samples card is gone** (its plot builder, `SAMPLE_LENGTHSCALES` and their tests too). `priorSamples` itself stays in method-figure.js because the Problems and Initialize figures use it. "Similarity against distance" is now its own card (h3, id hSimilarity) to the right of "The rule", still redrawn with the sandbox's ℓ; the two cards stack under 800 px, and the length scale part follows with the normal section gap.
44. **F5: the quiz is a carousel of six slides**: the five questions and a score slide. Only the visible slide is in the page (the others have the hidden attribute, so they take no focus). Next is always available on a question (to look ahead); on the fifth it leads to the score slide, which shows "You got n of 5." (or, if some are unanswered, how many are answered so far), five result dots with ✓, ✗ or – and their meaning in words, and Try again. Back from the score returns to question 5 with its answer and result as they were.
45. **F5: dots** above the slide: the current one filled, answered ones with a ✓ (not their correctness, which the result text gives); each dot has its state in words for screen readers. A slide enters with a 250 ms sideways move and fade, only when the reader has not asked for reduced motion. After Back or Next, focus moves to the question's text and the page's live region says "Question n of 5"; Try again clears every answer, returns to question 1 and focuses its first option. model-quiz.js (data and scoring) is unchanged.
46. **F6: screenshots** add the quiz mid-way (site-model-quiz, two answered, at question 3) and at the end (site-model-quiz-end, 4 of 5); site-model-picked shows the flowchart with its arrows next to the code. All at 1280 and 390 px.
47. **F7: one line under the sandbox**, "The band is narrow near your tests and wide between them.", shown only while there is a model (two tests or more) and hidden otherwise; a text change and a visibility toggle, no new logic. The Model screenshots were retaken with it.
48. **G1: the meter is "Uncertainty minimization"** everywhere on the Model page: the label, the meter's aria-label (with a hidden sentence, "The share of the starting uncertainty that the tests have removed.", tied by aria-describedby), the announcements ("Added test 5 at 12.0 ml, uncertainty minimization 83%") and the code names (`uncertaintyMinimization`, `uncertaintyState`, ids umPct, umBar, umFill, hUncertainty, classes um-*). The number and the 90% goal are unchanged. The quiz's first explanation keeps its word "doubt" ("so the doubt falls near 12 ml"): it is the first brief's Appendix B wording, not the meter's label. Earlier decisions below still say "doubt" because they record what was done then.
49. **G2: the dashboard is three rows, 174 px tall at 1280** (was about 425): tests (Start with Sobol | Latin hypercube | Random, Clear, and Add a test at the right), the meter (label, bar with the 90% mark, "goal 90% · tests used n" at the right, which becomes "Reached 90% with n tests" at the goal), and the model (Kernel, Noise sd with a 120 px slider, x*, Show true curve, and the link "ℓ = 0.25, change in section 3" to the section 3 slider, updated live). The joined buttons keep their ids and data attributes; as their visible text is short, each has an aria-label ("Start with 4 Sobol tests", "Clear tests"). The "Your tests" and "The model" headings stay for screen readers only. The challenge sentence is gone everywhere.
50. **G2: "Or click the plot to add a test of your own." moved into the note under the plot**, because the brief's row 1 has no place for it and it is the only visible hint that the plot takes clicks. The sandbox's own ℓ slider was removed here (the link replaces it), so section 3's slider is the page's only ℓ control from this step on; G3 moves it under the similarity plot.
51. **G2: narrow screens**: the rows wrap; each joined group stays on one line; under 560 px the meter row is the label, the bar, then "goal 90% · tests used n" under it. No sideways scroll at 1280, 1024, 768 or 390 px (checked).
52. **G3: one ℓ slider for the page**, `lengthscale2`, directly under the similarity plot in its card: "Length scale ℓ 0.25", the range filling the width, and Let the data choose at the right (under 420 px the range goes on its own line). It drives the ℓ marker above it, the sandbox, the mechanics section (the code window's l= and the printed numbers) and the length scale panels; the dashboard link "ℓ = …, change in section 3" jumps to it and follows it. The old row under the length scale panels is gone; "Try your own ℓ in Compare" stays there. model-state.js had no ℓ of its own, so it did not change; the removed sandbox slider (`lengthscale`, `lengthscaleVal`) is gone from the page, the script and the checks.
53. **G4: screenshots** retaken at 1280 and 390 px, and the dashboard state (site-model-picked) also at 1024 and 768 px; scripts/site-shots.mjs now knows those two widths for states that list them. The report gets a "second review fixes" paragraph; it no longer mentions the removed challenge sentence.
