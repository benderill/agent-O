// Drives a lab run test by test: next() -> play the robot script -> complete(). Generic (no DOM, no problem).
// `play(script, ctx)` returns a promise; it must call ctx.perform(action) as each action ends and stop early when
// ctx.stopped() is true. While the lab waits for supplies the runner stops, and it continues when supplies are added.
// Until the scene exists (checkpoint C), timedPlayer stands in for it.

/** A stand-in for the animation: `ms` per action, holding still while the lab is paused. */
export function timedPlayer(lab, ms = 60) {
  const wait = (t) => new Promise((ok) => setTimeout(ok, t));
  return async (script, ctx) => {
    for (const action of script) {
      if (ctx.stopped()) return;
      if (ms > 0) await wait(ms);
      while (lab.state === 'paused' && !ctx.stopped()) await wait(30);
      if (ctx.stopped()) return;
      ctx.perform(action);
    }
  };
}

/**
 * The scene as a player: it plays the script and reports each action's end to the engine. The scene handles Pause
 * itself (it freezes its clock), so the runner does not wait while paused.
 */
export function scenePlayer(scene) {
  const play = async (script, ctx) => {
    const off = scene.onAction((e) => {
      if (e.phase === 'end' && !ctx.stopped()) ctx.perform(e.action);
    });
    try {
      await scene.play(script);
    } finally {
      off();
    }
  };
  play.handlesPause = true;
  return play;
}

export function createRunner(lab, play) {
  let token = 0;
  let busy = false;

  const sleep = (t) => new Promise((ok) => setTimeout(ok, t));

  async function loop(my) {
    if (busy) return;
    busy = true;
    try {
      while (my === token) {
        const st = lab.state;
        if (st === 'paused' && !play.handlesPause) {
          await sleep(30); // a pause can come between tests too; wait, then carry on
          continue;
        }
        if (st !== 'running' && st !== 'waiting' && st !== 'paused') return;
        const r = lab.next();
        if (r.status === 'waiting') return; // resumes on 'added'
        await play(r.script, { perform: (a) => my === token && lab.perform(a), stopped: () => my !== token });
        if (my !== token) return;
        while (lab.state === 'paused' && my === token && !play.handlesPause) await sleep(30);
        if (my !== token || !(lab.state === 'running' || lab.state === 'paused')) return;
        lab.complete();
      }
    } finally {
      busy = false;
    }
  }

  // Continue when a wait for supplies is over, and when a paused run or wait is resumed.
  for (const ev of ['added', 'supplied', 'resumed']) lab.on(ev, () => {
    if (lab.state === 'waiting' || lab.state === 'running') loop(token);
  });
  lab.on('cancelled', () => {
    token++;
  });

  return {
    /** Starts a run with the current settings and plays it to the end. */
    start() {
      lab.start();
      token++;
      loop(token);
    },
    get busy() {
      return busy;
    },
  };
}
