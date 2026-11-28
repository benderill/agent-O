// Screenshots of the Compare tab with 1, 2 and 3 runs (and, once they exist, after each preset).
//   node scripts/compare-shots.mjs              all states, 1280 px and 400 px
//   node scripts/compare-shots.mjs two three    only these states
// Writes docs/screenshots/compare-<state>-<width>.png. Needs Playwright (dev only).
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const PORT = 8768;
const PAGE = `http://localhost:${PORT}/agent-O/lab/dilution-compare.html`;
const out = fileURLToPath(new URL('../docs/screenshots/', import.meta.url));

/** Fills a slot through the page's controls and presses Run now. */
async function fill(page, slot, { surrogate, acquisition }) {
  const s = page.locator(`[data-slot="${slot}"]`);
  await s.locator('select[data-k="surrogate"]').selectOption(surrogate);
  if (acquisition && surrogate !== 'random') await s.locator('select[data-k="acquisition"]').selectOption(acquisition);
  await s.locator('[data-act="run"]').click();
}

const STATES = {
  empty: async () => {},
  one: async (page) => fill(page, 'A', { surrogate: 'gp-rbf', acquisition: 'ei' }),
  two: async (page) => {
    await fill(page, 'A', { surrogate: 'gp-rbf', acquisition: 'ei' });
    await fill(page, 'B', { surrogate: 'gp-matern', acquisition: 'ei' });
  },
  three: async (page) => {
    await fill(page, 'A', { surrogate: 'gp-rbf', acquisition: 'ei' });
    await fill(page, 'B', { surrogate: 'gp-rbf', acquisition: 'pi' });
    await fill(page, 'C', { surrogate: 'random' });
  },
};
const PRESETS = ['surrogates', 'acquisitions', 'exploration'];
for (const p of PRESETS) {
  STATES[`preset-${p}`] = async (page) => {
    const link = page.locator(`[data-preset="${p}"]`);
    if (!(await link.count())) throw new Error(`no preset ${p} on the page yet`);
    await link.click();
    await page.waitForFunction(() => document.querySelectorAll('[data-slot][data-filled="yes"]').length === 3);
  };
}

const args = process.argv.slice(2);
const wanted = args.length ? args : Object.keys(STATES);
const server = await serve({ port: PORT, base: '/agent-O/' });
const browser = await chromium.launch();
await mkdir(out, { recursive: true });
for (const name of wanted) {
  for (const width of [1280, 400]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(PAGE, { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.removeItem('optlive.dilution.runs.v1'));
    await page.reload({ waitUntil: 'networkidle' });
    try {
      await STATES[name](page);
    } catch (e) {
      console.log(`compare-${name}: skipped (${e.message})`);
      await ctx.close();
      continue;
    }
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${out}compare-${name}-${width}.png`, fullPage: true });
    console.log(`compare-${name}-${width}.png${errors.length ? `  ERRORS: ${errors.join('; ')}` : ''}`);
    await ctx.close();
  }
}
await browser.close();
server.close();
