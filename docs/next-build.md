> **Note (2026-11-29).** N2.1 to N3.3 (equipment, search range, start from earlier tests) and N5 (batches) were taken back by the lab simplification, steps S1 to S3 (lab-simplify-prompt.md, recorded in docs/next-build-progress.md). Why: together they made the Run tab long and hard to read on a phone for little teaching gain. The vial and pipette choice and the narrowed range taught the bench, not the optimizer. Warm start and batches were each one more concept on top of the model and the acquisition function. The lab now fixes them (water 0 to 30 ml searched in full, the fixed start, one test at a time) and adds the length scale ℓ instead. N4 (noise) stays. The text below is the original plan, kept as history.

Next build: four features on the dilution lab, N2 to N5, in this order. Save this whole message as docs/next-build.md first and commit it. Do not start anything else (starting-design choices, multi-objective, categorical, Ax).

WORKING MODE
1. Run N2, N3, N4 and N5 in order without waiting for approval. One commit per step ("lab: N<k>.<n> <title>"). After EVERY commit run npm test and npm run check, and if both pass, git push to origin main. If either fails, fix it before pushing; never push a red test run. I will read the pushed commits from GitHub, so each push is the review point.
2. Keep docs/next-build-progress.md up to date and push it with every step. It must say: the last completed step, the step in progress, decisions made and why, open questions, and the exact next action. Write it so that a fresh session with no memory can continue from it alone.
3. Where you would have asked me a question, decide using the most reasonable reading, record the decision and the reason in docs/open-issues.md and in the progress file, and carry on. Decisions already made: reused tests do not count against the 10-test budget; a vial/pipette combination where the 11 ml target is not reachable is refused with a message; the kriging-believer batch method; noise uses the existing noiseSd option.
4. Stop only when (a) all of N2 to N5 are done and the final report is pushed as docs/next-build-report.md, with per feature: what was built, the numbers listed under Acceptance, screenshots in docs/screenshots, decisions, and the thing you are least sure about, or (b) an acceptance check fails and you cannot fix it after two attempts. In case (b) write what failed, what you tried and the current state in the progress file, push it, and stop.
5. If your session is interrupted (for example by a usage limit), nothing is lost: the work is committed and pushed after every step. When I start a new session I will say "continue from docs/next-build-progress.md". On that message, read the progress file and the last commits, check the working tree is clean (finish or discard unfinished work, noting it in the progress file), and continue from the next action. Do not redo finished steps.

GENERAL RULES
Update docs/lab-spec.md, docs/quality-log.md and docs/open-issues.md as you go. Reuse the existing engine, GP, acquisition and Compare code; keep shared lab code generic (points are arrays, supplies keyed by liquid). Every new control gets a short plain-language label and a one-line hint, belongs to a numbered group (1 Define, 2 Model, 3 Strategy, 4 Initialize), and reaches the Compare page's saved-run record so a run remembers its settings.

=== N2. Hardware bounds ===
Idea: the search range starts as what the hardware allows, then the student can narrow it (N3).

N2.1 Equipment controls (group 1 Define, "Equipment"):
- Vial size select: 5, 10, 20, 30 ml (default 30).
- Smallest pipette volume select: 0.1, 0.5, 1 ml (default 0.1). pipetteMax stays 5 ml.
- The water range is then [pipetteMin, vialSize - 1] ml (the vial also holds 1 ml of dye). Show it as "Water range: 0.1 to 29 ml" under the controls, with the reason in the hint ("the vial must hold the dye and the water; the pipette cannot measure less than its smallest volume").
- Changing either control is only allowed when idle and the vials are empty; otherwise it is disabled with the reason shown.

N2.2 Engine and config. config gets vialSize, pipetteMin and a derived bounds [lo, hi] used by the space, the GP grid, the acquisition grid and the plots. The target is still made with 11 ml water, so if the range excludes 11 ml (vial 10 gives 9 ml max), the target must still be reachable: refuse any combination where it is not, with a message. The fixed starting design [2, 25, 5, 18] is scaled into the range with the same relative positions (lo + frac*(hi-lo), rounded to pipette resolution, 2 decimals) so the four tests are inside it; state the scaled values in the terminal. Supply check, trips and the 5 ml pipette limit work unchanged. A proposal on a bound gets the existing [bo] note.

N2.3 Plots follow the range: the x axis, the grid scoring, the true curve and "Show the answer" use the current bounds. The terminal's setup lines print the range and the equipment.

Acceptance (N2): vial 5 ml gives range [0.1, 4] (check the target-reachable rule and show the message); vial 30 default behaves exactly as today (run a full default campaign before and after and compare the result: identical); a 10 ml vial run completes; the starting design is inside the range for every combination; tests cover bounds derivation and the scaled starting design.

=== N3. Narrowing and reuse of earlier tests ===
Idea: a scientist who learned that the real optimum is in a smaller region narrows the range, and reuses tests already made.

N3.1 Narrowing controls (group 1 Define, "Search range"): two number fields, Lowest water and Highest water, within the hardware range of N2, default the full range. A "Suggest from my tests" button, active after a run, proposes a range around the tests with color distance below 10 (min and max of their water volume, padded by 20%, clamped to the hardware range) and says how it got it. Applying it is the student's choice. Validation: lowest < highest, at least 2 ml apart, inside the hardware range, with a clear message otherwise.

N3.2 Reuse earlier tests (group 4 Initialize, "Start from earlier tests"): after a finished run, a checkbox list or "Reuse all tests from the last run that lie inside the new range" button. Reused tests become initial data (initData): they are already in the model's data, cost no vials, supplies or time, appear in the terminal as "[reuse] n tests from run k", appear in plots and tables marked "reused", and do NOT count against the 10-test budget; say so in the hint. If at least one reused test exists the fixed starting design is skipped (the model already has data); say so. The vials of the old run are emptied as before.

N3.3 Compare: the saved-run record stores the range and the number of reused tests; the summary table shows both; the progress chart counts only new tests on its x axis and marks reused ones. A headless "Run now" accepts a range and reuse option too.

Acceptance (N3): narrow to [7, 16], run: every proposal is inside; reuse 4 tests: the terminal shows [reuse], the first model pick comes at test 1, vials 1 to 10 are all new tests; the result of "narrowed + reuse" beats or equals the full-range run in best value at test 5 for the default settings (report the numbers); invalid ranges are refused with messages; tests for range validation, the suggestion and initData with the engine.

=== N4. Noise ===
Idea: real measurements are noisy; students feel what that does to the model and to "best so far".

N4.1 Noise control (group 1 Define, "Measurement noise"): a slider from 0 to 3 in steps of 0.25 (units: color distance, shown as "noise sd 0.75"), default 0. Each camera reading gets Gaussian noise with that standard deviation on the color distance, drawn from a seeded stream (same seed, same noise, so Compare runs are reproducible), never below 0. The terminal shows the noise level in the setup lines and each [tell] shows the measured value (the true value only under "Show the answer").

N4.2 Tell the model about the noise (group 2 Model, toggle, default on when noise > 0): when on, the GP is built with noiseSd equal to the noise level (use the existing noiseSd option in src/surrogates/gp.js, do not add a second mechanism); when off, the model treats readings as exact (jitter only), and the hint says what goes wrong ("the model trusts every reading, so it bends its curve through noise"). The terminal's fit line shows noise=<sd> or jitter=1e-4 accordingly.

N4.3 Best value under noise. With noise the lowest measured value is not the best answer. Show two readings: "Best seen" (lowest measured test) and "Model's pick" (the water volume where the model mean is lowest, with its predicted value and uncertainty). The finished-run summary and the Compare table use the model's pick when noise > 0 and say which rule is used. Under noise the best-so-far for EI is the lowest model mean at the tested points (not the lowest raw reading); document this.

N4.4 Plots: the surrogate plot's band must widen with noise (check it numerically: with noise 1.5 and the toggle on the band at a tested point is wider than with noise 0). "Show the answer" draws the true noise-free curve so students can compare the model with the truth.

N4.5 Compare: the slot's saved record includes noise level, the toggle and the seed; "Run now" accepts them; add a noise preset to the presets ("No noise / small / large", same settings, three slots, toggle on) and one for the toggle ("model told / not told", noise 1.5). The takeaway sentence for noise runs compares the model's picks, not raw bests.

Acceptance (N4): noise 0 reproduces today's runs exactly (compare a full run before and after: identical); noise 1.5 with the same seed gives identical readings on a rerun; with the toggle on the GP band is wider than with it off; "Best seen" and "Model's pick" can differ and both are displayed; tests for noise draws, the noiseSd link and the best-value rule; report 20 seeds at noise 1.5 comparing told vs not told (median distance of the model's pick to the true best volume).

=== N5. Batches ===
Idea: labs run several experiments before they get to learn from them. The robot runs the batch one by one and the model retrains only when the whole batch is done.

N5.1 Batch size control (group 3 Strategy, "Tests per round"): 1, 2 or 3 (default 1; 1 behaves exactly as today). The budget stays 10 tests; a last round may be smaller (10 = 3+3+3+1) and the plan is shown ("rounds: 3, 3, 3, 1").

N5.2 Proposing a round. For a round of k > 1, propose the tests one at a time with the "kriging believer": after choosing the first point, add it to the GP data with its predicted mean as a fake measurement (no noise change), choose the next, and so on; remove the fake points afterwards. Fit the kernel length-scale only once per round on real data. The terminal shows "[bo] round 3: proposing 3 tests" and then each proposal with a "(believer)" tag on the 2nd and 3rd.

N5.3 Running a round. The whole round is checked for supplies at once (water and dye for all k tests). If short, nothing starts, the banner names the round, and the existing supply wait works. A round needing more than a full reservoir can never run: cap k so it can (this is the G6 note in docs/open-issues.md) or refuse the setting with a message. The robot makes the k tests one by one with the animation. Measurements become visible one at a time (each [tell] appears when its test finishes) but the model, plots and next proposal update only when the round ends; the plot panel says "waiting for the round to finish (test 2 of 3)". Pause, Step, Cancel work as today; Cancel in the middle of a round drops the unfinished tests and does not refit.

N5.4 Compare and plots: the saved-run record stores the batch size; the progress chart marks round boundaries (light vertical lines); a preset "Batch size 1 / 2 / 3" (same other settings, three slots) is added. The takeaway sentence mentions the round count.

Acceptance (N5): batch 1 reproduces today's runs exactly; batch 3 plans 3, 3, 3, 1; the three proposals of one round are different points (kriging believer spreads them); the model is not refit between tests of a round (test it by counting fits); supply check for the whole round; Cancel mid-round; Compare preset runs with three slots; tests for round planning, believer proposals, no refit in a round and the supply cap; report the first-below-2 test for batch 1, 2 and 3 on the default settings.

Final report (docs/next-build-report.md, pushed): per feature, what was built, the numbers asked for under Acceptance, screenshots (idle, mid-run, finished, 400 px), decisions with reasons, and the one thing you are least sure about.
