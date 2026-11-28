// Screenshots of the lab's Run page in named states, for the quality loop and checkpoint reports.
//   node scripts/lab-shots.mjs                 all states, 1280 px and 400 px
//   node scripts/lab-shots.mjs confirm waiting  only these states
// Writes docs/screenshots/lab-state-<state>-<width>.png. Needs Playwright (dev only).
// The page plays the real robot scene at Instant speed; the mid-test states run briefly at 1x and pause.
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const PORT = 8767;
const PAGE = `http://localhost:${PORT}/agent-O/lab/dilution.html`;
const out = fileURLToPath(new URL('../docs/screenshots/', import.meta.url));

/** Starts a run that pauses itself right after test n (refilling whenever the bench runs short).
 *  With n = null it runs to the end. */
async function startAndPauseAfter(page, n) {
  await page.evaluate((n) => {
    const l = window.__lab;
    // Pause once the proposal for test n + 1 is known, so the plots show the next-test line.
    let after = false;
    if (n != null) l.on('tell', (d) => (after = d.test === n));
    for (const ev of ['start-point', 'acq', 'random']) l.on(ev, () => after && l.state === 'running' && (after = false, l.pause()));
    if (n != null) l.on('done', () => after = false);
    l.on('short', (d) => setTimeout(() => l.state === 'waiting' && d.short.forEach((k) => l.addSupply(k)), 0));
  }, n);
  await page.click('[data-act="start"]');
  if (n == null) await page.waitForFunction(() => window.__lab.state === 'done', null, { timeout: 30000 });
  else await page.waitForFunction((n) => window.__lab.optimizer && window.__lab.optimizer.history.length >= n, n, { timeout: 30000 });
}

/** Pauses in the middle of the first water pour of test n (the scene runs at 1x for a moment, then pauses). */
async function pauseMidPour(page, n) {
  await page.evaluate((n) => {
    const l = window.__lab;
    const s = window.__scene;
    let armed = true;
    s.onAction((e) => {
      // Speed changes apply from the next action: switch to 1x at the first water aspirate of test n, then pause
      // about 350 ms into the pour that follows (lift 380 + move 600 + dip 380 + 350 ms).
      if (armed && e.phase === 'start' && e.action.type === 'aspirate' && e.action.liquid === 'water' && l.optimizer.history.length === n - 1) {
        armed = false;
        s.setSpeed(1);
        setTimeout(() => l.pause(), 1710);
      }
    });
    l.on('short', (d) => setTimeout(() => l.state === 'waiting' && d.short.forEach((k) => l.addSupply(k)), 0));
  }, n);
  await page.click('[data-act="start"]');
  await page.waitForFunction(() => window.__lab.state === 'paused', null, { timeout: 30000 });
}

const STATES = {
  idle: async () => {},
  midtest: async (page) => pauseMidPour(page, 5),
  step: async (page) => {
    await pauseMidPour(page, 5);
    await page.click('[data-act="step"]');
    await page.click('[data-act="step"]');
  },
  confirm: async (page) => {
    await startAndPauseAfter(page, 4);
    await page.click('[data-act="cancel"]');
  },
  midrun: async (page) => startAndPauseAfter(page, 5),
  after4: async (page) => startAndPauseAfter(page, 4),
  after7: async (page) => startAndPauseAfter(page, 7),
  random: async (page) => {
    await page.selectOption('#surrogate', 'random');
    await startAndPauseAfter(page, 7);
  },
  waiting: async (page) => {
    // Drawn down to 6 ml of dye and 60 ml of water, so the run stops before test 7 (full reservoirs last a typical run).
    await page.evaluate(() => { const s = window.__lab.supplies; s.draw('dye', 14); s.draw('water', 60); });
    await page.click('[data-act="start"]');
    await page.waitForFunction(() => window.__lab.state === 'waiting', null, { timeout: 30000 });
  },
  finished: async (page) => {
    await startAndPauseAfter(page, null);
  },
  // N5: three tests per round, paused while round 3 waits for its second test.
  round: async (page) => {
    await page.selectOption('#batch', '3');
    await page.evaluate(() => {
      const l = window.__lab;
      l.on('round-test', (d) => d.round === 3 && d.index === 2 && l.pause());
      l.on('short', (d) => setTimeout(() => l.state === 'waiting' && d.short.forEach((k) => l.addSupply(k)), 0));
    });
    await page.click('[data-act="start"]');
    await page.waitForFunction(() => window.__lab.state === 'paused', null, { timeout: 30000 });
  },
  // N4: a finished run with noise sd 1.5, the model told, and the answer shown (true curve, the model's pick).
  noise: async (page) => {
    await page.locator('#noise').fill('1.5');
    await page.locator('#noise').dispatchEvent('change');
    await startAndPauseAfter(page, null);
    await page.check('#showAnswer');
  },
  // N3: a narrowed run (7 to 16 ml) that reuses the tests of a finished default run, paused after test 3.
  reuse: async (page) => {
    await startAndPauseAfter(page, null);
    await page.click('[data-act="new"]');
    await page.click('[data-act="empty"]');
    await page.fill('#rangeLo', '7');
    await page.fill('#rangeHi', '16');
    await page.locator('#rangeHi').press('Enter');
    await page.check('#reuseOn');
    await startAndPauseAfter(page, 3);
  },
  saved: async (page) => {
    await page.evaluate(() => localStorage.removeItem('optlive.dilution.runs.v1'));
    await startAndPauseAfter(page, null);
    await page.click('[data-act="save"]');
  },
};

const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(STATES);
const server = await serve({ port: PORT, base: '/agent-O/' });
const browser = await chromium.launch();
await mkdir(out, { recursive: true });
for (const name of wanted) {
  for (const width of [1280, 400]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${PAGE}?speed=instant`, { waitUntil: 'networkidle' });
    await STATES[name](page);
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${out}lab-state-${name}-${width}.png`, fullPage: true });
    console.log(`lab-state-${name}-${width}.png${errors.length ? `  ERRORS: ${errors.join('; ')}` : ''}`);
    await ctx.close();
  }
}
await browser.close();
server.close();
