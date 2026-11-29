// The robot loop on the main page: a decorative replay of the dilution lab's robot, not the lab itself.
// It uses the lab's scene and robot scripts only (no engine, no optimizer, no storage) and loops forever:
// the four starting tests (2, 25, 5, 18 ml), two more at 10.7 and 11.3 ml, a 2 s hold on the finished rack, reset.
// Under the scene, Design / Make / Test / Analyze light in turn:
//   Design  0.8 s while the next amount is announced
//   Make    while the pipette works (move, dip, aspirate, lift, dispense, mix)
//   Test    during the camera action
//   Analyze 0.8 s after the robot is home, before the next Design
import { createScene } from '../lab/dilution/scene.js';
import { buildScript } from '../lab/dilution/script.js';

export const LOOP_WATERS = [2, 25, 5, 18, 10.7, 11.3];
export const LOOP_TIMING = { design: 800, analyze: 800, hold: 2000, speed: 3 };
export const STAGES = ['design', 'make', 'test', 'analyze'];
const CAPACITY = { dye: 20, water: 120 };
const TARGET_WATER = 11;

const ml = (v) => `${Number(v.toFixed(1))} ml`;
const emptyRack = () => [{ dye: 1, water: TARGET_WATER }, ...LOOP_WATERS.map(() => ({})), ...Array(10 - LOOP_WATERS.length).fill(0).map(() => ({}))];
const fullRack = () => emptyRack().map((v, i) => (i >= 1 && i <= LOOP_WATERS.length ? { dye: 1, water: LOOP_WATERS[i - 1] } : v));

/**
 * The loop's clock and stages, with no DOM. `scene` needs play(script) -> Promise, pause(), resume(), step(), reset(),
 * setVials(v), setSupplies(l), onAction(cb). Waits run on tick(ms), which the page calls from requestAnimationFrame.
 * reduced: start paused on the finished rack.
 */
export function createLoop({ scene, onStage = () => {}, onStatus = () => {}, reduced = false }) {
  const S = { i: 0, phase: 'design', left: LOOP_TIMING.design, playing: !reduced, stage: 'design', status: '', cycles: 0 };
  const set = (stage, status) => {
    if (stage !== S.stage) onStage((S.stage = stage));
    if (status !== undefined && status !== S.status) onStatus((S.status = status));
  };
  const label = () => `Test ${S.i + 1}: ${ml(LOOP_WATERS[S.i])} of water`;

  scene.onAction(({ phase, action }) => {
    if (S.phase !== 'run' || phase !== 'start') return;
    if (action.type === 'camera') set('test', `Test ${S.i + 1}: the camera compares the vial with the target`);
    else if (action.type === 'move' && action.to === 'home') set('analyze', `Test ${S.i + 1}: the model learns from the result`);
    else if (S.stage !== 'make') set('make', `Test ${S.i + 1}: the robot pours 1 ml of dye and ${ml(LOOP_WATERS[S.i])} of water`);
  });

  function design() {
    S.phase = 'design';
    S.left = LOOP_TIMING.design;
    set('design', label());
  }
  function run() {
    S.phase = 'run';
    const i = S.i;
    const done = scene.play(buildScript({ vialIndex: i + 1, waterMl: LOOP_WATERS[i] }));
    done.then((r) => {
      if (!r || !r.completed || S.phase !== 'run' || S.i !== i) return;
      S.phase = 'analyze';
      S.left = LOOP_TIMING.analyze;
      set('analyze', `Test ${i + 1}: the model learns from the result`);
    });
  }
  function hold() {
    S.phase = 'hold';
    S.left = LOOP_TIMING.hold;
    set('analyze', `${LOOP_WATERS.length} tests done. Starting again.`);
  }
  function restart() {
    scene.reset();
    if (!S.playing) scene.pause();
    scene.setVials(emptyRack());
    scene.setSupplies({ ...CAPACITY });
    S.i = 0;
    S.cycles++;
    design();
  }
  /** Ends the current wait and starts what comes next. */
  function next() {
    if (S.phase === 'design') run();
    else if (S.phase === 'analyze') {
      S.i++;
      if (S.i < LOOP_WATERS.length) design();
      else hold();
    } else if (S.phase === 'hold') restart();
  }

  if (reduced) {
    scene.pause();
    scene.setVials(fullRack());
    scene.setSupplies({ dye: CAPACITY.dye - LOOP_WATERS.length, water: CAPACITY.water - LOOP_WATERS.reduce((a, b) => a + b, 0) });
    S.i = LOOP_WATERS.length;
    S.phase = 'hold';
    S.left = LOOP_TIMING.hold;
    set('analyze', `${LOOP_WATERS.length} tests done. Press Play to watch the loop, or Step to go one action at a time.`);
  } else design();

  return {
    state: S,
    /** Moves the waits by ms while playing (the robot keeps its own clock). */
    tick(ms) {
      if (!S.playing || S.phase === 'run') return;
      S.left -= ms;
      if (S.left <= 0) next();
    },
    play() {
      if (S.playing) return;
      S.playing = true;
      scene.resume();
    },
    pause() {
      if (!S.playing) return;
      S.playing = false;
      scene.pause();
    },
    /** While paused: one robot action, or the end of the current wait. */
    step() {
      if (S.playing) return;
      if (S.phase === 'run') scene.step();
      else next();
    },
  };
}

/** Mounts the loop into `root` (the left column of "BO in a lab"). Returns the loop, for the browser checks. */
export function mountHomeScene(root, { reduced = matchMedia('(prefers-reduced-motion: reduce)').matches } = {}) {
  root.innerHTML = `
    <div class="home-scene"><svg id="homeScene" class="scene" aria-hidden="true" focusable="false"></svg></div>
    <div class="home-scene-bar">
      <button type="button" class="btn" id="homePlay"></button>
      <button type="button" class="btn" id="homeStep">Step</button>
      <ol class="loop-stages" aria-hidden="true">${STAGES.map((s) => `<li data-stage="${s}">${s[0].toUpperCase() + s.slice(1)}</li>`).join('')}</ol>
    </div>
    <p class="loop-status" id="homeStatus" aria-live="off"></p>`;
  const svg = root.querySelector('#homeScene');
  const scene = createScene(svg, { reducedMotion: reduced, capacity: CAPACITY, pipetteMax: 5, testVials: 10, targetWater: TARGET_WATER, speed: LOOP_TIMING.speed });
  const playBtn = root.querySelector('#homePlay');
  const stepBtn = root.querySelector('#homeStep');
  const status = root.querySelector('#homeStatus');
  const stages = [...root.querySelectorAll('.loop-stages li')];
  const loop = createLoop({
    scene,
    reduced,
    onStage: (s) => stages.forEach((li) => li.classList.toggle('on', li.dataset.stage === s)),
    onStatus: (t) => (status.textContent = t),
  });
  stages.forEach((li) => li.classList.toggle('on', li.dataset.stage === loop.state.stage));
  status.textContent = loop.state.status;

  const sync = () => {
    playBtn.textContent = loop.state.playing ? 'Pause' : 'Play';
    playBtn.setAttribute('aria-label', loop.state.playing ? 'Pause the robot loop' : 'Play the robot loop');
    stepBtn.disabled = loop.state.playing;
  };
  playBtn.addEventListener('click', () => {
    if (loop.state.playing) loop.pause();
    else loop.play();
    sync();
    kick();
  });
  stepBtn.addEventListener('click', () => loop.step());

  let raf = 0;
  let last = 0;
  const frame = (now) => {
    raf = 0;
    loop.tick(last ? Math.min(now - last, 100) : 0);
    last = now;
    if (loop.state.playing) raf = requestAnimationFrame(frame);
    else last = 0;
  };
  const kick = () => {
    if (!raf && loop.state.playing) raf = requestAnimationFrame(frame);
  };
  // A hidden tab pauses the loop; it plays again when the tab returns only if it was playing before.
  let resumeOnShow = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      resumeOnShow = loop.state.playing;
      loop.pause();
    } else if (resumeOnShow) {
      resumeOnShow = false;
      loop.play();
      kick();
    }
    sync();
  });
  sync();
  kick();
  return loop;
}
