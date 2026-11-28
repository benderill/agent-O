# Prompts for Claude Code: Lab (dilution)

Paste these into Claude Code, in the repo root. Claude Code is the engineer. The vision is in `docs/lab-spec.md`, the steps are in `docs/lab-build-steps.md`, the visual references are the mockup canvas and `docs/reference/robot-scene.html`.

## 1. Kickoff (paste once)
```
You are the engineer for Optimization Live. This repo (benderill/agent-O) already exists and is live on GitHub Pages. Your job is to add the "Lab: dilution" feature to it, exactly as specified, in small steps. Edit the repo in place: do not start a new project, and do not rebuild what already exists (the engine, the old dilution workspace, Phase 0 notes, and the dilution Ax page, script and notebook).

Read, in this order: docs/lab-build-steps.md (the first section says what already exists), docs/lab-spec.md, docs/design-spec.md, docs/architecture.md, docs/honegumi-notes.md, docs/open-issues.md, docs/quality-log.md and docs/build-plan.md (Quality loop), then open docs/reference/robot-scene.html in a browser to see the animation prototype. The mockup canvas is at https://claude.ai/artifact/MBadMBmqUg2e7BAbhShLMz if you can open it; if not, work from the spec text.

Work through the steps in docs/lab-build-steps.md in order, starting with L0. For each step: make the change, run `npm test`, commit with the message "lab: L<n> <title>", and continue. Stop at the end of each checkpoint group (A to F) and report to me with what you built, the test results, and screenshots for any UI. Wait for my approval before the next group.

Rules: reuse the existing optimizer, surrogates, acquisition functions and the dilution color model, do not rewrite them. Keep the engine free of DOM code so it is tested with node --test. No new runtime dependencies. If the spec is unclear, record the question in docs/open-issues.md, choose the simplest option, and tell me. Do not skip the quality loop for UI steps: look at your screenshots yourself and fix problems before you report.

Start with L0 and report back when Checkpoint A is done. If a spec statement conflicts with the existing code, tell me before changing the existing code.
```

## 2. Continue after a checkpoint (paste after you approve)
```
Checkpoint <A|B|C|D|E> approved. <Optional: changes I want first.> Continue with the next group in docs/lab-build-steps.md, same rules. Stop and report at the end of that group.
```

## 3. Review notes template (paste when something looks wrong)
```
Review of <step>. Compare against docs/lab-spec.md and the mockup.
What is wrong: <one item per line>.
What is right and must not change: <list>.
Fix only these items, run the quality loop again on the affected page, and report with new screenshots.
```

## What to look at at each checkpoint
- A (engine): the pasted 10-test log reads like the format in the spec; supplies run out and resume; cancel empties vials; same four starts every run.
- B (Run page, no animation): layout matches the board; controls lock during a run; confirmation text; gauges and banner; plots update; phone order.
- C (animation): the seven acceptance checks in `docs/lab-build-steps.md`. Watch one full test, pause in the middle, and step.
- D (Compare and polish): save two runs with different settings and check the takeaway sentence, chart and table; try three saves, then a fourth; keyboard-only run.
- E (concept pages): every Honegumi and BoTorch statement is backed by `docs/honegumi-notes.md`; the loop animation matches a headless engine run; the Surrogate and Acquisition interactives respond correctly; phone layout.
- F (Ax): the existing Ax page, script and notebook now match the lab (10 trials, same starts if Ax allows); the Python script runs and matches the JavaScript objective; the page shows exactly the script in `ax/dilution.py`; the Python vs browser comparison is explained; the old workspace now sends dilution visitors to the lab and Ackley still works; anything unrun is labeled "untested".
