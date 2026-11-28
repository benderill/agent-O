// Entry point of lab/dilution.html: the dilution experiment wired to the shared lab UI and the robot scene.
// The scene plays each test. ?speed=<ms per robot action> (a number) uses the old stand-in player instead, with no
// motion (0 runs instantly); the browser checks use it.
import { createDilutionLab } from './lab.js';
import { createRunner, timedPlayer, scenePlayer } from '../ui/runner.js';
import { mountOptimizerControls } from '../ui/optimizer-controls.js';
import { createRunStore } from '../runs.js';
import { toRecord } from './record.js';
import { DILUTION_LAB } from './config.js';
import { mountBenchControls } from '../ui/bench-controls.js';
import { mountPlots } from './plot-view.js';
import { createScene, describeAction } from './scene.js';
import { mountTerminal } from '../ui/terminal.js';
import { mountReadouts } from '../ui/readouts.js';
import { mountEquipment } from './equipment-controls.js';
import { mountSearchRange } from './range-controls.js';
import { mountReuse } from './reuse-controls.js';
import { mountNoise, mountNoiseTold } from './noise-controls.js';
import { mountBatch } from '../ui/batch-controls.js';

const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search);
const standIn = q.has('speed') && /^\d+(\.\d+)?$/.test(q.get('speed'));
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Animation speed: 1x, 4x or Instant. Remembered; ?speed=1x|4x|instant sets it (for the checks).
const SPEED_KEY = 'optlive.lab.speed';
const SPEEDS = { '1x': 1, '4x': 4, instant: Infinity };
const storedSpeed = (() => {
  try {
    return window.localStorage.getItem(SPEED_KEY);
  } catch {
    return null;
  }
})();
let speedName = [q.get('speed'), storedSpeed].find((v) => v && v in SPEEDS) || (reducedMotion ? 'instant' : '1x');

const lab = createDilutionLab();

// The robot scene, drawn from the engine's state.
const scene = createScene($('scene'), {
  reducedMotion,
  capacity: DILUTION_LAB.capacity, pipetteMax: DILUTION_LAB.pipetteMax, testVials: DILUTION_LAB.testVials, targetWater: DILUTION_LAB.targetVial.water,
  speed: SPEEDS[speedName],
});
const benchLabel = () => {
  const s = lab.supplies.snapshot();
  const used = DILUTION_LAB.testVials - lab.freeVials();
  return `The lab bench: ${used} of ${DILUTION_LAB.testVials} test vials filled, ${s.dye.toFixed(1)} ml of dye and ${s.water.toFixed(1)} ml of water in the reservoirs.`;
};
const syncScene = () => {
  scene.setSupplies(lab.supplies.snapshot());
  scene.setVials(lab.vials());
  if (!scene.playing) scene.setLabel(benchLabel());
};
lab.on('cancelled', () => scene.reset()); // stop the robot first; syncScene below redraws from the engine
for (const ev of ['aspirate', 'dispense', 'added', 'emptied', 'cancelled', 'started', 'done']) lab.on(ev, syncScene);
lab.on('paused', () => scene.pause());
lab.on('resumed', () => scene.resume());
lab.on('short', () => scene.setWaiting(true));
for (const ev of ['supplied', 'started', 'cancelled', 'done']) lab.on(ev, () => scene.setWaiting(false));
syncScene();

const runner = createRunner(lab, standIn ? timedPlayer(lab, Math.max(0, Number(q.get('speed')))) : scenePlayer(scene));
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

// Changing the equipment resets the search range to the new full range; both redraw the plots' axis.
// Both also change which earlier tests can be reused.
const reuse = mountReuse(lab, $('reuse'));
const searchRange = mountSearchRange(lab, $('searchRange'), { onChange: () => { reuse.sync(); plots.draw(); } });
mountBatch(lab, $('batchField'));
const told = mountNoiseTold(lab, $('toldField'));
mountNoise(lab, $('noiseSet'), { onChange: () => told.render() });
$('surrogate').addEventListener('change', () => told.render());
mountEquipment(lab, $('equipment'), { onChange: () => { searchRange.reset(); reuse.sync(); plots.draw(); } });

mountBenchControls(lab, { gauges: $('gauges'), buttons: $('benchButtons'), banner: $('supplyBanner') }, {
  onStep: standIn ? null : () => scene.step(),
  speed: standIn ? null : {
    options: [{ value: '1x', label: '1x' }, { value: '4x', label: '4x' }, { value: 'instant', label: 'Instant' }],
    value: speedName,
    onChange(v) {
      speedName = v;
      scene.setSpeed(SPEEDS[v]);
      try {
        window.localStorage.setItem(SPEED_KEY, v);
      } catch {
        /* not remembered, still applied */
      }
    },
  },
});

const plots = mountPlots(lab, { surPlot: $('surPlot'), acqPlot: $('acqPlot'), acqSection: $('acqSection'), showAnswer: $('showAnswer') });
plots.draw();
$('surrogate').addEventListener('change', plots.draw);

mountTerminal(lab, $('term'));
mountReadouts(lab, { status: $('statusLine'), live: $('liveNews'), dots: $('dots'), testOf: $('testOf'), mixSw: $('mixSw'), targetSw: $('targetSw'), dE: $('dE'), best: $('best'), bestLabel: $('bestLabel'), pick: $('pick'), pickWrap: $('pickWrap') }, {
  actionStatus: standIn, // with the scene, the scene says what the robot is doing
});
// The visible status line follows the robot action by action (not announced; test-level news is, in liveNews).
let lastAction = '';
if (!standIn) {
  scene.onAction((e) => {
    if (e.phase !== 'start') return;
    lastAction = describeAction(e.action);
    $('statusLine').textContent = lab.state === 'paused' ? `Paused: ${lastAction}` : lastAction;
  });
  // When paused, keep saying what the robot was doing (the readouts' own "Paused." is the test-level news).
  lab.on('paused', () => lastAction && ($('statusLine').textContent = `Paused: ${lastAction}`));
}

// For the browser checks and for debugging from the console.
window.__lab = lab;
window.__scene = scene;
