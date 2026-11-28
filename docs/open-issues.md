# Open issues

## Lab: dilution (L0 summary, 2026-11-28)

Baseline at L0: `npm test` 41 of 41 passed; `npm run check` passed (the lesson's known layout issues only, below).

Plan in ten lines:
1. A: pure engine under `src/lab/`: fixed starts (`initX` in the optimizer), constants, supplies, robot script, run engine with the state machine and events, log formatter. All tested with `node --test`, no DOM.
2. B: `lab/dilution.html` in the new design (`css/site.css`), controls, gauges, SVG plots, terminal, readouts, no animation yet.
3. C: port `docs/reference/robot-scene.html` to `src/lab/dilution/scene.js` and drive it from the engine's scripts.
4. D: saved runs (localStorage), the Compare tab, Code tab link, phone layout and accessibility, quality loop.
5. E: three concept pages after checking every Honegumi/BoTorch statement in the installed packages.
6. F: Ax script and notebook moved to 10 trials (and the same starts, if Ax 0.4.3 allows), Code page restyle, then the old workspace sends dilution visitors to the lab.
7. Reused unchanged: optimizer loop, GP surrogates, EI/PI/UCB, `dilution.js` and `color-model.js`.
8. Old pages keep `css/style.css` until a later restyle.
9. Every step is committed as `lab: L<n> <title>` with `npm test` green.
10. Work stops for approval after each checkpoint (A to F).

Spec versus existing code (nothing changed yet):
- **Small additions to existing engine files.** L1 adds the `initX` option to `src/optimizer.js`, as the steps say. The `fit` log line needs the GP's jitter; `gp.js` keeps it in a private constant `JITTER = 1e-4`. Until the owner agrees to export it from `gp.js` (one word, no behavior change), the lab keeps a copy in `src/lab/config.js` with a comment pointing at `gp.js`. The length scale is already exposed as `model.lengthscale`. It is measured on the optimizer's internal 0-to-1 scale (log1p of water), not in ml, so the log shows it as is.
- **Mockup versus spec text.** The board's log says `noise=1e-4` and `[cam]`; the spec says `jitter=1e-4` and `[camera]`. I follow the spec. The GP adds 1e-4 as jitter, and the measurement noise is 0.

Questions, with the simplest option chosen for now:
1. **Starting a new run after a finished run.** The legal transitions in the spec have no way out of `done`, but the page offers "Start a new run". Chosen: `finish()` moves `done` to `idle`, and `start()` is legal only from `idle`.
2. **Vials when a new run starts.** A run needs 10 free vials, and only "Empty vials" frees them. Chosen: `start()` refuses with "Empty the vials first: a run needs 10 free vials." when fewer than 10 are free. A cancelled run empties them itself, per the spec.
3. **Seeds when "same starting points" is off.** Chosen: each new run uses the next seed (1, 2, 3, ...) from a counter held by the engine, for a seeded Latin-hypercube start. The proposals after the start also use that seed.
4. **Decimals in the bench lines.** The examples mix `dye 3.000 ml` with `water 41.0 ml`, `now 6.0 ml` and `has 0.6 ml`. Chosen: volumes moved and x values with 3 decimals, as the spec says ("3 decimals for ml"); reservoir levels with 1 decimal, as in three of the four examples.
5. **Bench lines per test.** The examples show one `aspirate` and one `dispense`, but a test moves dye and water. Chosen: four lines per test (aspirate dye, dispense dye, aspirate water, dispense water), each in the example's form `op(liquid, ml) -> vial k | liquid level ml`.
6. **Nav links to pages not built yet.** The board's nav lists the three concept pages, which come in checkpoint E. Chosen: until they exist, the nav shows only pages that exist, so no link is broken.
7. **"Home" in the board footer.** There is no new Home page. Chosen: it links to the old workspace (`index.html`), the current home.

Problems found by the quality checks (`npm run check`) that are not fixed yet.

## Lesson page (`lessons/surrogate-acquisition.html`)

The lesson was not part of the dilution-page work, so it has not been restyled. `npm run check -- --page lesson` reports:

- The selects `#aModel` and `#bSel` are 37 px tall, and the "Show the true curve" checkbox labels are 24 px tall, at 400 px width. Tap targets should be about 44 px.
- The quiz and step buttons are 43 px tall, just under 44 px.
- The page has its own header and does not share the site header.

## Not built yet (from docs/build-plan.md)

- Home page, two-dye and ten-dye problems, Rosenbrock and ridge benchmarks, and their Ax pages.
- The header's "Take it to Ax" link goes straight to the dilution page, because there is only one Ax page.
