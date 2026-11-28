// Entry point of lab/dilution.html: the dilution experiment wired to the shared lab UI.
// ?speed=<ms per robot action> sets the stand-in player's pace (0 runs instantly; used by the browser checks).
import { createDilutionLab } from './lab.js';
import { createRunner, timedPlayer } from '../ui/runner.js';
import { mountOptimizerControls } from '../ui/optimizer-controls.js';
import { createRunStore } from '../runs.js';
import { toRecord } from './record.js';
import { DILUTION_LAB } from './config.js';
import { mountBenchControls } from '../ui/bench-controls.js';
import { mountPlots } from './plot-view.js';
import { createScene } from './scene.js';
import { mountTerminal } from '../ui/terminal.js';
import { mountReadouts } from '../ui/readouts.js';

const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search);
const speed = q.has('speed') ? Math.max(0, Number(q.get('speed')) || 0) : 60;

const lab = createDilutionLab();
const runner = createRunner(lab, timedPlayer(lab, speed));
const store = createRunStore(window.localStorage, DILUTION_LAB.storageKey);
const tabLabel = () => {
  const n = store.list().length;
  $('compareTab').textContent = n ? `Compare (${n} saved run${n === 1 ? '' : 's'})` : 'Compare';
};
tabLabel();
mountOptimizerControls(lab, runner, {
  surrogate: $('surrogate'), acquisition: $('acquisition'), acqField: $('acqField'), paramField: $('paramField'),
  param: $('param'), paramLabel: $('paramLabel'), paramVal: $('paramVal'), runLine: $('runLine'), lockNote: $('lockNote'), optFields: $('optFields'),
}, {
  save: () => {
    const r = store.save(toRecord(lab.summary(), 'lab'));
    tabLabel();
    return r;
  },
  compareHref: 'dilution-compare.html',
});

mountBenchControls(lab, { gauges: $('gauges'), buttons: $('benchButtons'), banner: $('supplyBanner') });

const plots = mountPlots(lab, { surPlot: $('surPlot'), acqPlot: $('acqPlot'), acqSection: $('acqSection'), showAnswer: $('showAnswer') });
plots.draw();
$('surrogate').addEventListener('change', plots.draw);

mountTerminal(lab, $('term'));
mountReadouts(lab, { status: $('statusLine'), live: $('liveNews'), dots: $('dots'), testOf: $('testOf'), mixSw: $('mixSw'), targetSw: $('targetSw'), dE: $('dE'), best: $('best') });

// The robot scene, drawn from the engine's state.
const scene = createScene($('scene'), {
  reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  capacity: DILUTION_LAB.capacity, pipetteMax: DILUTION_LAB.pipetteMax, testVials: DILUTION_LAB.testVials, targetWater: DILUTION_LAB.targetVial.water,
});
const benchLabel = () => {
  const s = lab.supplies.snapshot();
  const used = DILUTION_LAB.testVials - lab.freeVials();
  return `The lab bench: ${used} of ${DILUTION_LAB.testVials} test vials filled, ${s.dye.toFixed(1)} ml of dye and ${s.water.toFixed(1)} ml of water in the reservoirs.`;
};
const syncScene = () => {
  scene.setSupplies(lab.supplies.snapshot());
  scene.setVials(lab.vials());
  scene.setLabel(benchLabel());
};
for (const ev of ['aspirate', 'dispense', 'added', 'emptied', 'cancelled', 'started', 'done']) lab.on(ev, syncScene);
syncScene();

// For the browser checks and for debugging from the console.
window.__lab = lab;
window.__scene = scene;
