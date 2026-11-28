// Screenshots of the robot scene on its demo page (lab/dev/scene-demo.html), in named sets of frames.
//   node scripts/scene-shots.mjs static          one set
//   node scripts/scene-shots.mjs                 all sets
// Writes docs/screenshots/scene-<set>-<frame>-<width>.png (only the scene). Needs Playwright (dev only).
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const PORT = 8769;
const PAGE = `http://localhost:${PORT}/agent-O/lab/dev/scene-demo.html?manual`;
const out = fileURLToPath(new URL('../docs/screenshots/', import.meta.url));

/** Each set: a list of [frame name, function run in the page before the screenshot]. */
export const SETS = {
  // A test with 25 ml of water: five equal 5 ml trips; the water reservoir drops by 25 ml.
  trips5: [
    ['0-start', () => {
      const s = window.__scene;
      s.setVials([{ dye: 1, water: 11 }, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}]);
      s.setSupplies({ dye: 20, water: 60 });
      window.__startTest(1, 25);
      window.__at(0);
    }],
    ['1-trip-3-taking-water', () => window.__at(13040)],
    ['2-trip-5-pouring', () => window.__at(23000)],
    ['3-done', () => window.__at(26400)],
  ],
  // One test at 1x on the manual clock: vial 5, 9.97 ml of water (one dye trip, two water trips), tests 1 to 4 done.
  test: [
    ['00-start', () => {
      const s = window.__scene;
      s.setVials([{ dye: 1, water: 11 }, { dye: 1, water: 2 }, { dye: 1, water: 25 }, { dye: 1, water: 5 }, { dye: 1, water: 18 }, {}, {}, {}, {}, {}, {}]);
      s.setSupplies({ dye: 16, water: 70 });
      window.__startTest(5, 9.97);
      window.__at(0);
    }],
    ['01-move-to-dye', () => window.__at(300)],
    ['02-dip-into-dye', () => window.__at(980)],
    ['03-take-dye', () => window.__at(1400)],
    ['04-carry-at-travel-height', () => window.__at(2200)],
    ['05-dye-into-vial', () => window.__at(3200)],
    ['06-dip-into-water', () => window.__at(4800)],
    ['07-water-trip-1', () => window.__at(5300)],
    ['08-pour-trip-1', () => window.__at(7100)],
    ['09-pour-trip-2', () => window.__at(11000)],
    ['10-mix', () => window.__at(11990)],
    ['11-camera-target', () => window.__at(12700)],
    ['12-camera-vial-5', () => window.__at(13400)],
    ['13-done', () => window.__at(14400)],
  ],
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
