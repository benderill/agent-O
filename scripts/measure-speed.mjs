// Measures the robot animation's real timing in a headless browser at 1x, 4x and Instant, on a full default run
// (GP RBF + EI, fixed start). Prints one pipette trip, tests by number of trips, and the full run.
//   node scripts/measure-speed.mjs            all three speeds (1x takes a few minutes)
//   node scripts/measure-speed.mjs 4x instant
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const PORT = 8770;
const speeds = process.argv.slice(2).length ? process.argv.slice(2) : ['1x', '4x', 'instant'];
const server = await serve({ port: PORT, base: '/agent-O/' });
const browser = await chromium.launch();
const s = (ms) => `${(ms / 1000).toFixed(1)} s`;

for (const speed of speeds) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`http://localhost:${PORT}/agent-O/lab/dilution.html?speed=${speed}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    const log = (window.__timing = { actions: [], tells: [] });
    window.__scene.onAction((e) => log.actions.push({ t: performance.now(), phase: e.phase, type: e.action.type, liquid: e.action.liquid, trip: e.action.trip }));
    window.__lab.on('started', () => (log.start = performance.now()));
    window.__lab.on('tell', (d) => log.tells.push({ t: performance.now(), test: d.test }));
    window.__lab.on('done', () => (log.done = performance.now()));
  });
  await page.click('[data-act="start"]');
  await page.waitForFunction(() => window.__lab.state === 'done', null, { timeout: 600000, polling: 500 });
  const r = await page.evaluate(() => {
    const L = window.__timing;
    const starts = L.actions.filter((a) => a.phase === 'start');
    const ends = L.actions.filter((a) => a.phase === 'end');
    // The first pipette trip: from its first move to the lift after its dispense (8 actions).
    const trip = ends[7].t - starts[0].t;
    // Each test: from the end of the previous test to its own tell, with its number of trips.
    const tests = L.tells.map((x, i) => {
      const t0 = i ? L.tells[i - 1].t : L.start;
      const asp = starts.filter((a) => a.type === 'aspirate' && a.t >= t0 && a.t <= x.t).length;
      return { test: x.test, trips: asp, ms: x.t - t0 };
    });
    return { trip, tests, total: L.done - L.start };
  });
  const byTrips = {};
  for (const t of r.tests) (byTrips[t.trips] ||= []).push(t.ms);
  console.log(`\n${speed}: full run ${s(r.total)}; first pipette trip ${s(r.trip)}`);
  for (const [n, ms] of Object.entries(byTrips).sort((a, b) => a[0] - b[0])) {
    console.log(`  tests with ${n} trips (${n - 1} water): ${ms.map(s).join(', ')}`);
  }
  await ctx.close();
}
await browser.close();
server.close();
