// P4: the robot loop on the main page (src/site/home-scene.js), driven with a fake scene that finishes scripts
// on demand. The browser checks (scripts/check-site.mjs, page "home") run it with the real scene.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createLoop, LOOP_WATERS, LOOP_TIMING } from '../src/site/home-scene.js';

function fakeScene() {
  const listeners = [];
  const s = {
    plays: [], paused: false, resets: 0, vials: null, steps: 0, current: null,
    play(script) { return new Promise((resolve) => { s.plays.push(script); s.current = { script, resolve }; }); },
    pause() { s.paused = true; }, resume() { s.paused = false; }, step() { s.steps++; },
    reset() { s.resets++; s.paused = false; if (s.current) s.current.resolve({ cancelled: true }); s.current = null; },
    setVials(v) { s.vials = v; }, setSupplies() {}, onAction(cb) { listeners.push(cb); },
    /** Plays the current script's actions (start events) and resolves it. */
    async finish() {
      for (const action of s.current.script) listeners.forEach((cb) => cb({ phase: 'start', action }));
      const c = s.current; s.current = null; c.resolve({ completed: true });
      await Promise.resolve(); await Promise.resolve();
    },
  };
  return s;
}

const waterOf = (script) => script.filter((a) => a.type === 'dispense' && a.liquid === 'water').reduce((t, a) => t + a.ml, 0);

test('the loop plays 2, 25, 5, 18, 10.7 and 11.3 ml, holds 2 s, resets and repeats', async () => {
  const scene = fakeScene();
  const stages = [];
  const loop = createLoop({ scene, onStage: (s) => stages.push(s) });
  assert.equal(loop.state.status, 'Test 1: 2 ml of water');
  for (let cycle = 0; cycle < 2; cycle++) {
    for (const w of LOOP_WATERS) {
      loop.tick(LOOP_TIMING.design - 1);
      assert.equal(loop.state.phase, 'design');
      loop.tick(1);
      assert.equal(loop.state.phase, 'run');
      assert.ok(Math.abs(waterOf(scene.plays.at(-1)) - w) < 1e-9, `water ${w}`);
      await scene.finish();
      assert.equal(loop.state.stage, 'analyze');
      loop.tick(LOOP_TIMING.analyze);
    }
    assert.equal(loop.state.phase, 'hold');
    loop.tick(LOOP_TIMING.hold);
    assert.equal(loop.state.phase, 'design');
    assert.equal(loop.state.i, 0);
  }
  assert.equal(scene.plays.length, 12);
  assert.equal(scene.resets, 2);
  assert.deepEqual(stages.slice(0, 4), ['make', 'test', 'analyze', 'design'], 'Design, Make, Test, Analyze in turn');
});

test('Pause stops the waits; Step advances one action or ends a wait', async () => {
  const scene = fakeScene();
  const loop = createLoop({ scene });
  loop.pause();
  assert.ok(scene.paused);
  loop.tick(10000);
  assert.equal(loop.state.phase, 'design', 'no time passes while paused');
  loop.step();
  assert.equal(loop.state.phase, 'run');
  loop.step();
  loop.step();
  assert.equal(scene.steps, 2, 'Step hands one action to the scene');
  loop.play();
  assert.ok(!scene.paused);
});

test('reduced motion: starts paused on the finished rack; Step starts the loop over', () => {
  const scene = fakeScene();
  const loop = createLoop({ scene, reduced: true });
  assert.equal(loop.state.playing, false);
  assert.ok(scene.paused);
  assert.deepEqual(scene.vials.slice(1, 7).map((v) => v.water), LOOP_WATERS);
  loop.step();
  assert.equal(loop.state.phase, 'design');
  assert.equal(scene.vials[1].water, undefined, 'the rack is emptied');
  assert.ok(scene.paused, 'still paused after Step');
});

test('the main page imports the scene and nothing else of the lab (no engine, optimizer or storage)', async () => {
  const seen = new Set();
  const walk = (url) => {
    if (seen.has(url.href)) return;
    seen.add(url.href);
    const src = readFileSync(url, 'utf8');
    for (const m of src.matchAll(/^import [^'"]*['"]([^'"]+)['"]/gm)) walk(new URL(m[1], url));
  };
  walk(new URL('../src/site/home.js', import.meta.url));
  const files = [...seen].map((h) => h.split('/src/')[1]).sort();
  // The scene and buildScript are allowed; buildScript's constants (lab/dilution/config.js) bring the lab's shared
  // config, which reads the GP's jitter, so gp.js and its two core helpers come along (about 5 KB).
  for (const f of ['lab/dilution/scene.js', 'lab/dilution/script.js', 'problems/color-model.js']) assert.ok(files.includes(f), f);
  for (const f of files) assert.ok(!/engine|optimizer|runs|supplies|campaign|run-page|acquisition|lab\/ui\//.test(f), `the main page must not load ${f}`);
  for (const f of seen) assert.ok(!/localStorage|sessionStorage/.test(readFileSync(new URL(f), 'utf8')), `${f} uses storage`);
  const bytes = [...seen].filter((h) => !h.includes('/src/site/')).reduce((t, h) => t + readFileSync(new URL(h)).length, 0);
  assert.ok(bytes < 40000, `lab code loaded by the main page: ${bytes} bytes`);
});
