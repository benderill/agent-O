# Water axis audit

The rule: every figure with water on the x axis uses the lab's log1p scale. The site's figures get the mapping, the
ticks (`WATER_TICKS` = 0, 1, 3, 10, 30), the title ("water (ml, log scale)") and the note (`LOG_AXIS_NOTE`) from
`src/site/water-axis.js`, which re-uses the lab's own functions in `src/lab/dilution/plots.js`. The ΔE y axes are a
separate matter and are not covered here.

`tests/site-water-axis.test.js` fails if a file under `src/site` places water on an axis without importing
`src/site/water-axis.js`, or writes its own log mapping.

| Figure | Page | File | Scale | Ticks | Says log |
| --- | --- | --- | --- | --- | --- |
| Model panel and three score panels | acquisition.html | src/site/acq-figure.js | log1p (water-axis.js) | WATER_TICKS | Yes: "Water (ml, log scale)", note once under the figure |
| Method figure, model and acquisition panels | problems.html | src/site/method-figure.js | log1p (water-axis.js) | WATER_TICKS | Yes: both axes, note once under the figure |
| "Pick your tests" and "See your model" | initialize.html | src/site/init-figure.js | log1p (water-axis.js) | WATER_TICKS | Yes, note once under the first figure |
| Four strategy plots | initialize.html | src/site/init-figure.js | log1p (water-axis.js) | WATER_TICKS | Yes |
| Surrogate and acquisition plots | lab/dilution.html | src/lab/dilution/plots.js (plot-view.js) | log1p | `ticksFor(range)`: 0, 1, 3, 10, 30 for the default 0 to 30 ml | **No**: titled "Water added (ml)". The lab was not to be changed (open issue). |
| Test strips and refit plots | lab/dilution-compare.html | src/lab/dilution/plots.js (compare-page.js) | log1p | `ticksFor(range)` | **No**, same titles (open issue) |
| Progress chart | lab/dilution-compare.html | src/lab/compare-chart.js | x is the test number | 1 to 10 | Not a water axis |
| Model and acquisition plots | app.html (older workspace) | src/ui/plots.js `frame()` | **Linear** in ml | `niceTicks` | **No** (open issue) |
| Surrogate and acquisition canvases | lessons/surrogate-acquisition.html | inline script, `sx = x / WMAX` | **Linear** in ml (the model uses log1p inside) | own | **No** (open issue; the lesson is self-contained) |
| Mapping table | ax/dilution.html | — | — | — | Text "Water (ml), 0 to 30", no figure |
| Robot scene, vial strip | index.html, problems.html | src/site/home-scene.js, src/site/vial-strip.js | Vials, no axis | — | Not an axis |
| Sandbox (model, band, tests, x*) | model.html | src/site/model-figure.js | log1p (water-axis.js) | WATER_TICKS | Yes, note once under the plot |
| Prior samples, length scale panels, noise panels | model.html | src/site/model-figure.js | log1p (water-axis.js) | WATER_TICKS | Yes |
| Similarity against distance | model.html | src/site/model-figure.js | distance on the u axis, 0 to 1 (not water) | 0, 0.25, 0.5, 0.75, 1 | Not a water axis |
