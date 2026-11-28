// Screenshots of the robot scene on its demo page (lab/dev/scene-demo.html), in named sets of frames.
//   node scripts/scene-shots.mjs static          one set
//   node scripts/scene-shots.mjs                 all sets
// Writes docs/screenshots/scene-<set>-<frame>-<width>.png (only the scene). Needs Playwright (dev only).
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const PORT = 8769;
const PAGE = `http://localhost:${PORT}/agent-O/lab/dev/scene-demo.html`;
const out = fileURLToPath(new URL('../docs/screenshots/', import.meta.url));

/** Each set: a list of [frame name, function run in the page before the screenshot]. */
export const SETS = {
  static: [
    ['full', () => {}],
    ['five-filled', () => {
      const s = window.__scene;
      s.setVials([{ dye: 1, water: 11 }, { dye: 1, water: 2 }, { dye: 1, water: 25 }, { dye: 1, water: 5 }, { dye: 1, water: 18 }, { dye: 1, water: 9.97 }, {}, {}, {}, {}, {}]);
      s.setSupplies({ dye: 15, water: 60.03 });
    }],
    ['low', () => {
      const s = window.__scene;
      s.setVials([{ dye: 1, water: 11 }, ...Array.from({ length: 10 }, (_, i) => ({ dye: 1, water: [2, 25, 5, 18, 9.97, 0, 11.16, 11.91, 11.8, 9.78][i] }))]);
      s.setSupplies({ dye: 1, water: 4.5 });
    }],
  ],
};

const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SETS);
const server = await serve({ port: PORT, base: '/agent-O/' });
const browser = await chromium.launch();
await mkdir(out, { recursive: true });
for (const set of wanted) {
  for (const width of [1280, 400]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(PAGE, { waitUntil: 'networkidle' });
    for (const [frame, fn] of SETS[set]) {
      const r = await page.evaluate(fn);
      if (r && typeof r.then === 'function') await r;
      await page.waitForTimeout(50);
      await page.locator('#scene').screenshot({ path: `${out}scene-${set}-${frame}-${width}.png` });
      console.log(`scene-${set}-${frame}-${width}.png${errors.length ? `  ERRORS: ${errors.join('; ')}` : ''}`);
    }
    await ctx.close();
  }
}
await browser.close();
server.close();
