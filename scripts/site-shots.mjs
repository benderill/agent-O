// Screenshots of the site pages (Checkpoint P) at 1280 and 400 px into docs/screenshots/site-<state>-<width>.png.
//   node scripts/site-shots.mjs
// Needs Playwright (npm install, then npx playwright install chromium).
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const PORT = 8767;
const BASE = '/agent-O/';
const out = fileURLToPath(new URL('../docs/screenshots/', import.meta.url));

const STATES = [
  { name: 'index', path: '', wait: 3500 }, // the robot loop mid-test
  { name: 'problems-define', path: 'problems.html?step=define' },
  { name: 'problems-selected', path: 'problems.html?problem=mixing' },
  // The Problems page (docs/problems-page-progress.md), also at 390 px.
  { name: 'problems', path: 'problems.html', widths: [1280, 390] },
  { name: 'problems-spoiler', path: 'problems.html', widths: [1280, 390], act: (p) => p.check('#spoiler') },
  { name: 'problems-initialize', path: 'problems.html?step=initialize', widths: [1280, 390] },
  { name: 'problems-planned', path: 'problems.html?problem=tenD', widths: [1280, 390] },
  // The Initialize page (docs/initialize-page-progress.md): default, after four typed picks, the slider at 6.
  { name: 'initialize', path: 'initialize.html', widths: [1280, 390] },
  { name: 'initialize-picked', path: 'initialize.html', widths: [1280, 390], act: async (p) => { for (const [i, v] of ['1', '4', '12', '25'].entries()) { await p.fill(`#pickIn${i}`, v); await p.locator(`#pickIn${i}`).dispatchEvent('change'); } } },
  { name: 'initialize-six', path: 'initialize.html', widths: [1280, 390], act: (p) => p.locator('#nSlider').fill('6') },
  { name: 'design', path: 'design.html' },
  { name: 'model', path: 'model.html' },
  { name: 'acquisition', path: 'acquisition.html' },
  { name: 'acquisition-after-run', path: 'acquisition.html', act: (p) => p.click('#run-ei') },
];

await mkdir(out, { recursive: true });
const server = await serve({ port: PORT, base: BASE });
const browser = await chromium.launch();
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
for (const width of [1280, 400, 390]) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, isMobile: width < 500, hasTouch: width < 500 });
  for (const s of STATES) {
    if (!(s.widths || [1280, 400]).includes(width) || (only && !s.name.startsWith(only))) continue;
    const page = await ctx.newPage();
    await page.goto(`http://localhost:${PORT}${BASE}${s.path}`, { waitUntil: 'networkidle' });
    if (s.act) await s.act(page);
    await page.waitForTimeout(s.wait || 300);
    await page.screenshot({ path: `${out}site-${s.name}-${width}.png`, fullPage: true });
    await page.close();
    console.log(`site-${s.name}-${width}.png`);
  }
  await ctx.close();
}
await browser.close();
server.close();
