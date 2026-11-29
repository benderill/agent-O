// Loads every page in a headless browser and checks it. A development tool only; the site itself has no dependencies.
//   npm run check                 all pages
//   npm run check -- --page dilution,lesson   only the named pages
//   npm run check -- --no-shots   skip screenshots
//
// For each page:
//   - fails on console errors, page errors, failed same-origin requests and broken internal links
//   - screenshots at 1280 px light, 1280 px dark and 400 px mobile into docs/screenshots/
//   - fails on horizontal scrolling at 400 px and on controls smaller than 44 px
//   - runs the page's behavior script (click Run, Step, Reset, ...) and checks the visible numbers
// The site is served under a subpath, as on GitHub Pages, so absolute links show up as 404s.
//
// Needs Playwright: npm install, then npx playwright install chromium.

import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const BASE = '/agent-O/';
const PORT = 8765;
const ORIGIN = `http://localhost:${PORT}`;
const shotsDir = fileURLToPath(new URL('../docs/screenshots/', import.meta.url));

const args = process.argv.slice(2);
const only = args.includes('--page') ? args[args.indexOf('--page') + 1] : null;
const shots = !args.includes('--no-shots');

const num = (s) => Number(String(s).replace(/[^0-9.\-]/g, ''));

/** Pages to check. `act` exercises the controls and returns a list of failures. */
const PAGES = [
  { name: 'dilution', path: 'app.html', act: actWorkspace },
  { name: 'ackley-2d', path: 'app.html?problem=ackley' },
  { name: 'ackley-1d', path: 'app.html?problem=ackley&dim=1' },
  { name: 'ackley-6d', path: 'app.html?problem=ackley&dim=6', act: actRunOnly },
  { name: 'home', path: '', act: actHome },
  { name: 'problems-define', path: 'problems.html?step=define', act: actProblems },
  { name: 'problems-selected', path: 'problems.html?problem=mixing' },
  { name: 'initialize', path: 'initialize.html', act: actInitialize },
  { name: 'design', path: 'design.html', act: actDesign },
  { name: 'water-ticks', path: 'problems.html', act: actTicks },
  { name: 'model', path: 'model.html', act: actModel },
  { name: 'acquisition', path: 'acquisition.html', act: actAcquisition },
  { name: 'lesson', path: 'lessons/surrogate-acquisition.html', layoutKnown: true }, // see docs/open-issues.md
  { name: 'ax-dilution', path: 'ax/dilution.html', act: actAx },
  { name: 'lab-run', path: 'lab/dilution.html', act: actLab },
  { name: 'lab-compare', path: 'lab/dilution-compare.html', act: actCompare },
  { name: 'scene-demo', path: 'lab/dev/scene-demo.html?manual', act: actScene },
  { name: 'lab-scene', path: 'lab/dilution.html', act: actLabScene },
];

async function actWorkspace(page) {
  const bad = [];
  const text = (id) => page.locator(`#${id}`).innerText();
  if ((await text('sEvals')) !== '0 of 8 mixes') bad.push(`start: sEvals is "${await text('sEvals')}"`);
  await page.click('#step');
  if (!(await text('sEvals')).startsWith('1 of 8')) bad.push('Step did not add a mix');
  if (!/Mix 1: 1 ml dye \+ [\d.]+ ml water/.test(await text('labLine1'))) bad.push(`lab text: "${await text('labLine1')}"`);
  if ((await page.locator('#log tbody tr').count()) !== 1) bad.push('log should have 1 row after Step');
  await page.click('#run');
  await page.waitForFunction(() => document.getElementById('sEvals').textContent.startsWith('8 of 8'), null, { timeout: 15000 });
  const best = Number((/ΔE ([\d.]+)/.exec(await text('labLine3')) || [])[1]);
  if (!(best >= 0 && best < 5)) bad.push(`best ΔE after 8 mixes is ${best}, expected below 5 with seed 1`);
  if ((await page.locator('#log tbody tr.best').count()) !== 1) bad.push('exactly one best row expected in the log');
  if (!(await page.locator('#step').isDisabled())) bad.push('Step should be disabled at budget');
  // Budget slider extends the run.
  await page.locator('#budget').evaluate((el) => { el.value = '10'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  if ((await text('budgetVal')) !== '10') bad.push('budget slider value not shown');
  if (await page.locator('#step').isDisabled()) bad.push('Step should be enabled after raising the budget');
  // Strategy change keeps the history.
  await page.selectOption('#surrogate', { index: 1 });
  if (!(await text('sEvals')).startsWith('8 of 10')) bad.push('changing the surrogate should keep the history');
  await page.check('#showTruth');
  await page.click('#reset');
  if (!(await text('sEvals')).startsWith('0 of 10')) bad.push(`Reset: sEvals is "${await text('sEvals')}"`);
  if ((await page.locator('#log tbody tr.best').count()) !== 0) bad.push('Reset should clear the log');
  // Seed changes the run.
  await page.fill('#seed', '7');
  await page.locator('#seed').dispatchEvent('change');
  await page.click('#step');
  const w7 = await text('labLine1');
  await page.fill('#seed', '1');
  await page.locator('#seed').dispatchEvent('change');
  await page.click('#step');
  if (w7 === (await text('labLine1'))) bad.push('different seeds gave the same first mix');
  // Switching problem through the catalog.
  await page.click('#catalog a[data-id="ackley"]');
  if ((await text('pTitle')) !== 'Ackley function') bad.push('catalog link did not switch problem');
  if (!page.url().includes('problem=ackley')) bad.push('URL not updated after switching problem');
  if (await page.locator('#axCta').isVisible()) bad.push('Ackley has no Ax page, CTA should be hidden');
  return bad;
}

/** The main page: five step cards in one row at 1280 px, stacked at 400 px; a linked card is clickable anywhere. */
async function actHome(page, url) {
  const bad = [];
  const rows = async () => page.$$eval('.step-card', (els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size);
  if ((await page.locator('.step-card').count()) !== 5) bad.push('expected 5 step cards');
  if ((await rows()) !== 1) bad.push(`step cards should sit in one row at 1280 px (${await rows()} rows)`);
  if ((await page.locator('.loop-cols > li').count()) !== 3) bad.push('expected 3 loop columns');
  const linked = await page.$$eval('.step-card a', (as) => as.map((a) => a.getAttribute('href')));
  for (const href of linked) {
    const card = page.locator(`.step-card:has(a[href="${href}"])`);
    const box = await card.boundingBox();
    const went = page.waitForURL((u) => u.href.endsWith(href), { timeout: 5000 }).then(() => true, () => false);
    await page.mouse.click(box.x + 6, box.y + box.height - 6); // the corner of the card, away from the title
    if (!(await went)) bad.push(`clicking the card corner of ${href} went to ${page.url()}`);
    await page.waitForLoadState('networkidle');
    await page.goto(url, { waitUntil: 'networkidle' });
  }
  // P4: the robot loop plays, Pause holds it, a hidden tab pauses it, reduced motion starts paused on the full rack.
  const st = () => page.evaluate(() => ({ ...window.__homeLoop.state, on: document.querySelector('.loop-stages li.on')?.dataset.stage, btn: document.getElementById('homePlay').textContent }));
  await page.waitForFunction(() => window.__homeLoop && window.__homeLoop.state.phase === 'run', null, { timeout: 5000 }).catch(() => bad.push('the loop did not start a test within 5 s'));
  let s = await st();
  if (!s.playing || s.btn !== 'Pause') bad.push(`loop should be playing with a Pause button (${s.btn})`);
  await page.waitForFunction(() => window.__homeLoop.state.i >= 1, null, { timeout: 15000 }).catch(() => bad.push('test 1 took more than 15 s'));
  const t0 = Date.now();
  await page.waitForFunction(() => window.__homeLoop.state.i >= 2, null, { timeout: 20000 }).catch(() => bad.push('test 2 (25 ml) took more than 20 s'));
  console.log(`  home loop: test 2 (25 ml, five water trips) took ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  await page.click('#homePlay');
  s = await st();
  const frozen = await page.locator('#homeScene').innerHTML();
  await page.waitForTimeout(600);
  if (s.playing || s.btn !== 'Play' || frozen !== (await page.locator('#homeScene').innerHTML())) bad.push('Pause should stop the scene and show Play');
  await page.click('#homeStep');
  if (frozen === (await page.locator('#homeScene').innerHTML()) && (await st()).phase === s.phase) bad.push('Step should advance one action');
  await page.click('#homePlay');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  if ((await st()).playing) bad.push('a hidden tab should pause the loop');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  if (!(await st()).playing) bad.push('the loop should play again when the tab returns');
  const reduced = await page.context().browser().newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 900 } });
  const rp = await reduced.newPage();
  await rp.goto(url, { waitUntil: 'networkidle' });
  const r = await rp.evaluate(() => ({ playing: window.__homeLoop.state.playing, btn: document.getElementById('homePlay').textContent, step: document.getElementById('homeStep').disabled }));
  if (r.playing || r.btn !== 'Play' || r.step) bad.push(`reduced motion: should start paused with Play and Step enabled (${JSON.stringify(r)})`);
  await rp.click('#homeStep');
  await rp.click('#homeStep');
  if ((await rp.evaluate(() => window.__homeLoop.state.phase)) !== 'run') bad.push('reduced motion: Step should lead into test 1');
  await reduced.close();
  const qr = async () => page.$eval('.qr', (img) => ({ w: Math.round(img.getBoundingClientRect().width), ok: img.complete && img.naturalWidth > 0 }));
  const { SITE_URL } = await import('../src/site/site.js');
  if ((await page.locator('#siteUrl').innerText()) !== SITE_URL) bad.push('the QR card should show SITE_URL');
  if (!(await qr()).ok || (await qr()).w !== 200) bad.push(`QR image should load at 200 px (${JSON.stringify(await qr())})`);
  await page.setViewportSize({ width: 400, height: 860 });
  if ((await qr()).w !== 160) bad.push(`QR image should be 160 px on a phone (${(await qr()).w})`);
  if ((await rows()) !== 5) bad.push('step cards should stack at 400 px');
  const cols = await page.$$eval('.lab-cols > *', (els) => els.map((e) => e.getBoundingClientRect().top));
  if (!(cols[0] < cols[1])) bad.push('at 400 px the scene should sit above the QR code');
  await page.setViewportSize({ width: 1280, height: 900 });
  return bad;
}

/** problems.html: the tabs (click, arrow keys, Home/End), ?problem= in the URL, the panel follows. Grows with S2 to S5. */
async function actProblems(page, url) {
  const bad = [];
  const sel = () => page.$$eval('[role="tab"][aria-selected="true"]', (els) => els.map((e) => e.dataset.id).join());
  const title = () => page.locator('#problemTitle').innerText();
  if ((await page.locator('[role="tablist"] [role="tab"]').count()) !== 3) bad.push('expected 3 tabs');
  if ((await sel()) !== 'dilution' || (await title()) !== '1D dilution problem') bad.push(`default tab: ${await sel()}`);
  // S3, S4: tiles, the Method figure and the spoiler (nothing about the truth in the DOM until it is ticked).
  if ((await page.locator('#problemPanel .tiles-7 > li').count()) !== 7 || (await page.locator('#problemPanel .tiles-3 > li').count()) !== 3) bad.push('expected 7 Define and 3 Initialize tiles');
  const truthInDom = () => page.evaluate(() => /true minimum|mf-truth/.test(document.getElementById('problemPanel').innerHTML));
  if (await truthInDom()) bad.push('spoiler off: the true curve is in the DOM');
  await page.check('#spoiler');
  if (!(await truthInDom()) || !(await page.locator('.mf-truth-min').count())) bad.push('spoiler on: the true curve and its minimum should show');
  await page.uncheck('#spoiler');
  if (await truthInDom()) bad.push('spoiler off again: the true curve should be gone');
  await page.click('#tab-tenD');
  if ((await sel()) !== 'tenD' || (await title()) !== '10D optimization' || !page.url().includes('problem=tenD')) bad.push(`click: ${await sel()} ${page.url()}`);
  await page.keyboard.press('ArrowLeft');
  if ((await sel()) !== 'mixing' || (await page.evaluate(() => document.activeElement.id)) !== 'tab-mixing') bad.push('ArrowLeft should select and focus Mixing materials');
  await page.keyboard.press('Home');
  if ((await sel()) !== 'dilution') bad.push('Home should select the first tab');
  await page.keyboard.press('End');
  if ((await sel()) !== 'tenD') bad.push('End should select the last tab');
  const tabStops = await page.$$eval('[role="tab"]', (els) => els.filter((e) => e.tabIndex === 0).length);
  if (tabStops !== 1) bad.push(`one tab in the Tab order expected, found ${tabStops}`);
  if (!page.url().includes('step=define')) bad.push('?step= should survive a tab change');
  await page.goto(url.replace(/\?.*/, '?problem=mixing'), { waitUntil: 'networkidle' });
  if ((await sel()) !== 'mixing') bad.push('?problem=mixing should open Mixing materials');
  await page.setViewportSize({ width: 390, height: 860 });
  const o = await page.evaluate(() => {
    const list = document.querySelector('[role="tablist"]');
    const tops = [...list.children].map((t) => Math.round(t.getBoundingClientRect().top));
    return { rows: new Set(tops).size, side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  if (o.rows !== 1) bad.push(`at 390 px the tabs should stay on one row (${o.rows})`);
  if (o.side > 1) bad.push(`at 390 px the page scrolls sideways by ${o.side}px`);
  await page.setViewportSize({ width: 1280, height: 900 });
  // S5: planned band, links, ?step=, narrow screens.
  await page.goto(url.replace(/\?.*/, '?problem=mixing'), { waitUntil: 'networkidle' });
  if (!(await page.locator('.planned-band').isVisible()) || (await page.locator('.planned-band .tile-value.todo').count()) !== 6) bad.push('planned band with six "To come" tiles expected');
  if ((await page.locator('#problemPanel .method-svg').count()) || (await page.locator('#problemPanel a.btn.primary').count())) bad.push('a planned problem has no figure and no lab button');
  await page.goto(url.replace(/\?.*/, '?step=initialize'), { waitUntil: 'networkidle' });
  const s = await page.evaluate(() => ({ here: document.querySelector('.row-head.here h3')?.id, tag: !document.querySelector('.row-head.here .here-tag')?.hidden, top: Math.round(document.getElementById('hInitialize').getBoundingClientRect().top) }));
  if (s.here !== 'hInitialize' || !s.tag) bad.push(`?step=initialize should highlight 2 Initialize (${JSON.stringify(s)})`);
  if (s.top < 0 || s.top > 120) bad.push(`?step=initialize should scroll to 2 Initialize (top ${s.top})`);
  if (!(await page.locator('#problemPanel #nextStep').innerText()).startsWith('Next: 3 Choose your model')) bad.push('Next line for step 2');
  await page.goto(url, { waitUntil: 'networkidle' });
  if ((await page.evaluate(() => document.querySelector('.row-head.here h3')?.id)) !== 'hDefine') bad.push('?step=define should highlight 1 Define');
  if ((await page.locator('.problem-links a.btn.primary').getAttribute('href')) !== 'lab/dilution.html') bad.push('Open the lab should link to lab/dilution.html');
  await page.setViewportSize({ width: 390, height: 860 });
  const n = await page.evaluate(() => {
    const row = document.querySelector('.tiles-7');
    const scroller = row.parentElement;
    return { tile: Math.round(row.children[0].getBoundingClientRect().width), scrolls: scroller.scrollWidth > scroller.clientWidth, side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  if (n.tile < 150 || !n.scrolls || n.side > 1) bad.push(`390 px: tiles ${n.tile}px, row scrolls ${n.scrolls}, page sideways ${n.side}px`);
  await page.setViewportSize({ width: 1280, height: 900 });
  return bad;
}

/** design.html: one link (the built problem), planned ones disabled, the visual follows hover and focus. */
async function actDesign(page) {
  const bad = [];
  if ((await page.locator('#problemList a[href="lab/dilution.html"]').count()) !== 1) bad.push('the dilution problem should link to its lab');
  if ((await page.locator('#problemList [aria-disabled="true"]').count()) !== 2) bad.push('two planned problems should be aria-disabled');
  await page.hover('.problem-item[data-id="mixing"]');
  if (!(await page.locator('#visual').innerText()).includes('Mixing materials')) bad.push('the visual should follow hover');
  await page.focus('.problem-item[data-id="tenD"]');
  if (!(await page.locator('#visual').innerText()).includes('10D optimization')) bad.push('the visual should follow focus');
  await page.click('.problem-item[data-id="mixing"]', { force: true });
  if (!page.url().endsWith('design.html')) bad.push('a planned problem should not navigate');
  await page.click('.problem-item[data-id="dilution"]');
  await page.waitForLoadState('networkidle');
  if (!page.url().endsWith('lab/dilution.html')) bad.push(`the dilution item should open the lab (${page.url()})`);
  return bad;
}

/** acquisition.html: the figure draws, the sliders move the picks, Run adds a test, Reset, the keyboard, 400 px. */
async function actAcquisition(page, url) {
  const bad = [];
  const next = () => page.$$eval('#next-ei, #next-pi, #next-ucb', (els) => els.map((e) => e.textContent));
  const dots = () => page.locator('#modelPanel circle.pt').count();
  if ((await dots()) !== 4) bad.push(`expected 4 tested points, found ${await dots()}`);
  if ((await next()).join() !== '10.8 ml,16.7 ml,10.0 ml') bad.push(`next tests: ${await next()}`);
  for (const id of ['ei', 'pi', 'ucb']) if (!(await page.locator(`#say-${id}`).innerText()).includes(' picks ')) bad.push(`sentence for ${id}`);
  // Keyboard: focus ξ, End sets 0.5; PI then leaves 16.7 ml.
  await page.focus('#xi');
  await page.keyboard.press('End');
  if ((await page.locator('#xiVal').innerText()) !== '0.50') bad.push('ξ read-out should show 0.50 after End');
  if ((await next())[1] === '16.7 ml') bad.push('moving ξ should move the PI pick');
  await page.locator('#kappa').fill('0');
  await page.locator('#kappa').dispatchEvent('input');
  if ((await page.locator('#kappaVal').innerText()) !== '0.0') bad.push('κ read-out');
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.click('#run-ei');
  if ((await dots()) !== 5) bad.push('Run the next test with EI should add a point');
  if (!(await page.locator('#figStatus').innerText()).startsWith('Test 5 at 10.8 ml')) bad.push(`status: ${await page.locator('#figStatus').innerText()}`);
  if (!(await page.locator('#testCount').innerText()).startsWith('5 tests')) bad.push('test count');
  await page.click('#reset');
  if ((await dots()) !== 4) bad.push('Reset should go back to 4 points');
  const small = await page.$$eval('.acq-fig button, .acq-fig input', (els) => els.filter((e) => e.getBoundingClientRect().height < 44).map((e) => e.id));
  if (small.length) bad.push(`targets under 44 px: ${small}`);
  await page.setViewportSize({ width: 400, height: 860 });
  const o = await page.evaluate(() => ({ side: document.documentElement.scrollWidth - document.documentElement.clientWidth, cols: getComputedStyle(document.querySelector('.acq-fig')).gridTemplateColumns.split(' ').length }));
  if (o.side > 1 || o.cols !== 1) bad.push(`400 px: sideways ${o.side}px, ${o.cols} columns`);
  await page.click('#run-pi');
  await page.setViewportSize({ width: 1280, height: 900 });
  return bad;
}

/** initialize.html: "Your turn" (clicks, typing, Delete, Reset, live models); grows with B5 and B6. */
async function actInitialize(page, url) {
  const bad = [];
  const picks = () => page.evaluate(() => window.__init.state.picks.slice());
  const chip = () => page.locator('#pickedChip').innerText();
  const status = () => page.locator('#pickStatus').innerText();
  // Click the strip at four places (fractions of the plot width), then a fifth that must be ignored.
  const clickAt = async (frac) => {
    await page.locator('#pickFig svg').evaluate((e) => e.scrollIntoView({ block: 'center' }));
    const box = await page.locator('#pickFig svg').boundingBox();
    const x = box.x + ((62 + frac * 444) / 520) * box.width;
    const y = box.y + box.height - 0.08 * box.height; // the strip, under the axis
    await page.mouse.click(x, y);
  };
  if ((await chip()) !== 'Picked 0 of 4') bad.push(`chip at start: ${await chip()}`);
  if ((await page.locator('#seeFig .if-mean-label').count()) !== 1) bad.push('with no picks, card 2 shows the prior');
  for (const f of [0.1, 0.35, 0.6, 0.9]) await clickAt(f);
  let p = await picks();
  if (p.length !== 4 || (await chip()) !== 'Picked 4 of 4') bad.push(`four clicks: ${p} / ${await chip()}`);
  if (!/^Placed test 4 at [\d.]+ ml$/.test(await status())) bad.push(`live region: ${await status()}`);
  await clickAt(0.5);
  if ((await picks()).length !== 4) bad.push('a fifth click should be ignored');
  if ((await page.locator('#seeFig .if-test').count()) !== 4 || (await page.locator('#seeFig .if-mean-label').count())) bad.push('card 2 should show the fitted model with four tests');
  const inputs = await page.$$eval('#pickInputs input', (els) => els.map((e) => e.value));
  if (inputs.join() !== p.map(String).join()) bad.push(`inputs ${inputs} should match picks ${p}`);
  // Typing moves a test.
  await page.fill('#pickIn1', '8.4');
  await page.locator('#pickIn1').dispatchEvent('change');
  p = await picks();
  if (p[1] !== 8.4 || (await status()) !== 'Moved test 2 to 8.4 ml') bad.push(`typing: ${p} / ${await status()}`);
  // Delete on a focused marker removes it.
  await page.focus('#pickFig .if-pick[data-i="2"]');
  await page.keyboard.press('Delete');
  if ((await picks()).length !== 3 || (await status()) !== 'Removed test 3') bad.push(`Delete: ${await picks()} / ${await status()}`);
  // Clicking a marker removes it too.
  await page.click('#pickFig .if-pick[data-i="0"]');
  if ((await picks()).length !== 2) bad.push('clicking a marker should remove it');
  await page.click('#resetPicks');
  if ((await picks()).length || (await chip()) !== 'Picked 0 of 4') bad.push('Reset');
  // Keyboard only: type all four.
  for (const [i, v] of ['1', '4', '12', '25'].entries()) {
    await page.fill(`#pickIn${i}`, v);
    await page.keyboard.press('Tab');
  }
  if ((await picks()).join() !== '1,4,12,25') bad.push(`typed four: ${await picks()}`);
  // B5: the overlay on all four cards, new draws, the First tests slider.
  if ((await page.locator('#strategyGrid .strategy-card').count()) !== 4) bad.push('four strategy cards expected');
  if ((await page.locator('#strategyGrid .if-student').count()) !== 4) bad.push('the student overlay should be on all four cards');
  const card = (id) => page.locator(`#strategyGrid [data-strategy="${id}"] svg`).innerHTML();
  const before = { fixed: await card('fixed'), random: await card('random'), lhs: await card('lhs') };
  await page.click('#newDraw');
  if ((await card('fixed')) !== before.fixed) bad.push('Fixed must not change on a new draw');
  if ((await card('random')) === before.random || (await card('lhs')) === before.lhs) bad.push('Random and Latin hypercube should change on a new draw');
  await page.locator('#nSlider').fill('6');
  if ((await page.locator('#pickInputs input').count()) !== 6 || (await page.locator('#nVal').innerText()) !== '6' || (await chip()) !== 'Picked 4 of 6') bad.push(`slider to 6: ${await chip()}`);
  if ((await page.locator('#strategyGrid [data-strategy="lhs"] .if-slice').count()) !== 5) bad.push('six slices: five lines');
  await page.locator('#nSlider').fill('2');
  if ((await picks()).join() !== '1,4' || (await chip()) !== 'Picked 2 of 2') bad.push(`slider to 2 should drop picks: ${await picks()}`);
  await page.locator('#nSlider').fill('4');
  // B6: "How many?" follows N; at 390 px the cards and tiles stack, nothing scrolls sideways, no text under 11 px.
  if ((await page.locator('#howMany').innerText()) !== 'Keep the first tests a minority of the budget. Here: 4 of 10, which leaves 6 for the model.') bad.push(`How many: ${await page.locator('#howMany').innerText()}`);
  await page.locator('#nSlider').fill('6');
  if (!(await page.locator('#howMany').innerText()).includes('Here: 6 of 10, which leaves 4')) bad.push('How many should follow the slider');
  await page.locator('#nSlider').fill('4');
  await page.setViewportSize({ width: 390, height: 860 });
  const narrow = await page.evaluate(() => {
    const cols = (sel) => getComputedStyle(document.querySelector(sel)).gridTemplateColumns.split(' ').length;
    const small = [];
    for (const el of document.querySelectorAll('main *')) {
      if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      if (el.closest('.visually-hidden, noscript') || !el.getClientRects().length) continue;
      let px = parseFloat(getComputedStyle(el).fontSize);
      const svg = el.closest('svg');
      if (svg) px *= svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
      if (px < 10.95) small.push(`${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 20)}" ${px.toFixed(1)}px`);
    }
    return { turn: cols('.turn-cards'), grid: cols('#strategyGrid'), practice: cols('.practice-tiles'), side: document.documentElement.scrollWidth - document.documentElement.clientWidth, small: [...new Set(small)].slice(0, 6) };
  });
  if (narrow.turn !== 1 || narrow.grid !== 1 || narrow.practice !== 2) bad.push(`390 px columns: ${JSON.stringify(narrow)}`);
  if (narrow.side > 1) bad.push(`390 px: page scrolls sideways by ${narrow.side}px`);
  if (narrow.small.length) bad.push(`390 px: text under 11 px: ${narrow.small.join('; ')}`);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.click('#resetPicks');
  return bad;
}

/** Final check of the Initialize job: every site figure with water on the x axis shows the same ticks as the lab. */
async function actTicks(page, url) {
  const bad = [];
  const { WATER_TICKS } = await import('../src/site/water-axis.js');
  const want = WATER_TICKS.join(',');
  const pages = [
    ['problems.html', '.method-svg', 'text.mf-tick[text-anchor="middle"]'],
    ['initialize.html', '.init-svg', 'text.if-tick[text-anchor="middle"]'],
    ['acquisition.html', '#modelPanel svg', 'text.tick[text-anchor="middle"]'],
  ];
  for (const [path, svgSel, tickSel] of pages) {
    await page.goto(url.replace(/[^/]*$/, path), { waitUntil: 'networkidle' });
    const sets = await page.$$eval(svgSel, (svgs, sel) => svgs.map((s) => [...s.querySelectorAll(sel)].map((t) => t.textContent).join(',')), tickSel);
    if (!sets.length) bad.push(`${path}: no water figure found`);
    for (const s of sets) if (s !== want && s !== `${want},${want}`) bad.push(`${path}: ticks ${s}, expected ${want}`);
    const titles = await page.$$eval(`${svgSel} text`, (ts) => ts.map((t) => t.textContent).filter((x) => /water/i.test(x) && /\(ml/.test(x)));
    if (titles.some((t) => !/log scale/.test(t))) bad.push(`${path}: a water axis title without "log scale": ${titles}`);
    const notes = await page.locator('.axis-note').count();
    if (notes !== 1) bad.push(`${path}: the log-axis note should show once (${notes})`);
  }
  return bad;
}

/** model.html: the sandbox (designs, click and typed adds, keyboard markers, x*, controls, uncertainty meter, 390 px). */
async function actModel(page, url) {
  const bad = [];
  const st = () => page.evaluate(() => ({ n: window.__model.state.tests.length, xs: window.__model.state.xStar, tests: window.__model.state.tests.map((t) => t.ml) }));
  const say = () => page.locator('#modelStatus').innerText();
  const pct = async () => Number((await page.locator('#umPct').innerText()).replace('%', ''));
  if ((await page.locator('#sandboxFig .if-mean-label').count()) !== 1 || (await pct()) !== 0) bad.push('no tests: the prior and 0%');
  if (await page.locator('#lookLine').isVisible()) bad.push('F7: no model, no "what to look at" line');
  await page.click('[data-design="sobol"]');
  if ((await st()).n !== 4 || (await pct()) !== 78) bad.push(`Sobol: ${(await st()).n} tests, ${await pct()}%`);
  if ((await page.locator('#sandboxFig circle.mm-design').count()) !== 4) bad.push('design tests are circles');
  if (!(await page.locator('#lookLine').isVisible())) bad.push('F7: with a model the "what to look at" line shows');
  // Click the plot to add a test.
  await page.locator('#sandboxFig svg').evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const box = await page.locator('#sandboxFig svg').boundingBox();
  await page.mouse.click(box.x + ((62 + 0.75 * 822) / 900) * box.width, box.y + 0.3 * box.height); // the wide sandbox (900 units) at 1280 px
  if ((await st()).n !== 5 || !/^Added test 5 at [\d.]+ ml, uncertainty minimization \d+%$/.test(await say())) bad.push(`click add: ${(await st()).n} / ${await say()}`);
  if ((await page.locator('#sandboxFig polygon.mm-added').count()) !== 1) bad.push('an added test is a diamond');
  // Typed add.
  await page.fill('#addMl', '12');
  await page.press('#addMl', 'Enter');
  if ((await st()).tests.at(-1) !== 12) bad.push(`typed add: ${(await st()).tests}`);
  // Keyboard on a marker: move, then delete.
  await page.focus('#sandboxFig .mm-test[data-i="5"]');
  await page.keyboard.press('ArrowRight');
  if ((await st()).tests[5] !== 12.1 || (await say()) !== 'Moved test 6 to 12.1 ml') bad.push(`arrow move: ${(await st()).tests} / ${await say()}`);
  if ((await page.evaluate(() => document.activeElement.getAttribute('data-i'))) !== '5') bad.push('focus should stay on the moved marker');
  await page.keyboard.press('Delete');
  if ((await st()).n !== 5 || (await say()) !== 'Removed test 6') bad.push(`Delete: ${(await st()).n} / ${await say()}`);
  // x*: keys and the number field.
  await page.focus('#sandboxFig .mm-xstar');
  await page.keyboard.press('ArrowRight');
  if ((await st()).xs !== 9.5 || (await say()) !== 'x* moved to 9.5 ml') bad.push(`x* arrow: ${(await st()).xs} / ${await say()}`);
  await page.keyboard.press('End');
  if ((await st()).xs !== 29) bad.push('x* End');
  await page.fill('#xStarIn', '9');
  await page.locator('#xStarIn').dispatchEvent('change');
  if ((await st()).xs !== 9 || !(await page.locator('#sandboxFig .mm-readout').textContent()).startsWith('x* = 9.0 ml: μ')) bad.push('x* field and readout');
  // Controls change the model.
  const before = await page.locator('#sandboxFig .if-mean').getAttribute('points');
  await page.locator('#lengthscale2').fill('0.5');
  if ((await page.locator('#sandboxFig .if-mean').getAttribute('points')) === before || (await page.locator('#lsLink').innerText()) !== 'ℓ = 0.50, change in section 3') bad.push('ℓ slider');
  if (!(await page.locator('#kernelFig').innerHTML()).includes('ℓ = 0.5<')) bad.push('the section 1 ℓ slider should move the ℓ marker in the similarity plot');
  await page.check('input[name="kernel"][value="rbf"]');
  await page.check('input[name="kernel"][value="matern52"]');
  await page.locator('#lengthscale2').fill('0.25');
  if (await page.locator('#sandboxFig .mm-truth').count()) bad.push('spoiler off: no true curve');
  await page.check('#showTruth');
  if (!(await page.locator('#sandboxFig .mm-truth').count())) bad.push('spoiler on: the true curve');
  await page.uncheck('#showTruth');
  // Reach 90%.
  for (const v of ['0.5', '3', '20', '29', '1.5']) { await page.fill('#addMl', v); await page.press('#addMl', 'Enter'); }
  if ((await pct()) < 90 || !/^Reached 90% with \d+ tests$/.test(await page.locator('#testsUsed').innerText())) bad.push(`90%: ${await pct()}% / ${await page.locator('#testsUsed').innerText()}`);
  // One test: the prior with a hint.
  await page.click('#clearTests');
  await page.fill('#addMl', '6.8');
  await page.press('#addMl', 'Enter');
  if (!(await page.locator('#sandboxFig').innerText()).includes('One test cannot show how much the values vary. Place one more.') || (await pct()) !== 0) bad.push('one test: the prior and the hint');
  await page.click('#clearTests');
  // M5: the calculation panel follows the sandbox.
  await page.click('[data-design="sobol"]');
  if ((await page.locator('#mechLead').innerText()) !== 'Add a test and the seven steps run again.') bad.push('lead without an added test');
  if ((await page.locator('#printedText').innerText()) === 'Add tests to see the printed numbers') bad.push('four tests: the printed block should show numbers');
  await page.fill('#addMl', '12');
  await page.press('#addMl', 'Enter');
  if (!(await page.locator('#mechLead').innerText()).startsWith('You clicked at 12.0 ml, which is test 5.')) bad.push(`lead: ${await page.locator('#mechLead').innerText()}`);
  const box7 = await page.locator('#flowFig .fl-result').textContent();
  const readout = await page.locator('#sandboxFig .mm-readout').textContent();
  const m = /μ ([\d.]+) · σ ([\d.]+)/.exec(box7);
  const r = /μ ([\d.]+), σ ([\d.]+)/.exec(readout);
  if (!m || !r || Number(m[1]).toFixed(1) !== r[1] || Number(m[2]).toFixed(1) !== r[2]) bad.push(`box 7 "${box7}" vs readout "${readout}"`);
  const printed = (await page.locator('#printedText').innerText()).trim();
  if (!/->\s+\(-?\d+\.\d\d, \d+\.\d\d\)$/.test(printed)) bad.push(`printed (mu, sd) after: ${printed.split('\n').at(-1)}`);
  await page.locator('#lengthscale2').fill('0.4');
  if (!(await page.locator('#codeText').innerText()).startsWith('def posterior(u, y, x_star, l=0.40, noise_sd=0.0, verbose=True):')) bad.push('the signature follows ℓ');
  await page.locator('#lengthscale2').fill('0.25');
  await page.click('#undoLast');
  if ((await st()).n !== 4 || (await say()) !== 'Undid the last test' || !(await page.locator('#undoLast').isDisabled())) bad.push(`Undo: ${(await st()).n} / ${await say()}`);
  if ((await page.locator('.code-badge').count()) !== 7) bad.push('seven badges in the code');
  // M6: section 3 follows the sandbox; "Let the data choose" sets the sandbox's ℓ.
  if ((await page.locator('#lengthPlots .hyper-fig').count()) !== 3 || (await page.locator('#noisePlots .hyper-fig').count()) !== 2) bad.push('three ℓ panels and two noise panels');
  if (!(await page.locator('#lengthPlots [data-panel="chosen"] figcaption').innerText()).includes('log-likelihood 0.0')) bad.push('the chosen panel reads 0.0');
  if ((await page.locator('#lengthNote').innerText()) !== 'These panels use your 4 tests from the sandbox.') bad.push(`length note: ${await page.locator('#lengthNote').innerText()}`);
  await page.click('#letDataChoose');
  const chosen = Number(/ℓ = ([\d.]+)/.exec(await page.locator('#lengthPlots [data-panel="chosen"] figcaption').innerText())[1]);
  if ((await page.evaluate(() => window.__model.state.lengthscale)) !== chosen || (await say()) !== `The data chose ℓ = ${chosen}. The sandbox now uses it.`) bad.push(`Let the data choose: ${await say()}`);
  if ((await page.locator('#lsLink').innerText()) !== `ℓ = ${chosen.toFixed(2)}, change in section 3`) bad.push('the dashboard ℓ link follows');
  await page.locator('#lengthscale2').fill('0.25');
  if ((await page.evaluate(() => window.__model.state.lengthscale)) !== 0.25) bad.push('the section 3 slider sets the sandbox ℓ');
  // G3: the one ℓ slider drives the similarity marker, the sandbox, the code window and the dashboard link together.
  await page.locator('#lengthscale2').fill('0.6');
  const g3 = await page.evaluate(() => ({ marker: document.getElementById('kernelFig').innerHTML.includes('ℓ = 0.6<'), code: document.getElementById('codeText').textContent.includes('l=0.60,'), link: document.getElementById('lsLink').textContent, state: window.__model.state.lengthscale }));
  if (!g3.marker || !g3.code || g3.link !== 'ℓ = 0.60, change in section 3' || g3.state !== 0.6) bad.push(`ℓ slider 0.6: ${JSON.stringify(g3)}`);
  await page.click('#letDataChoose');
  const g3b = await page.evaluate(() => ({ l: window.__model.state.lengthscale, code: document.getElementById('codeText').textContent, marker: document.getElementById('kernelFig').innerHTML, val: document.getElementById('lengthscale2Val').textContent }));
  if (!g3b.code.includes(`l=${g3b.l.toFixed(2)},`) || !g3b.marker.includes(`ℓ = ${g3b.l}<`) || g3b.val !== g3b.l.toFixed(2)) bad.push(`Let the data choose: ${JSON.stringify({ l: g3b.l, val: g3b.val })}`);
  await page.locator('#lengthscale2').fill('0.25');
  // F5: the quiz carousel, keyboard only: pick with the arrow keys and Space, check, then Next.
  const visible = () => page.locator('#quiz .quiz-slide:not([hidden])');
  if ((await page.locator('#quiz .quiz-slide:not([hidden])').count()) !== 1) bad.push('one slide at a time');
  if ((await page.locator('#quizPos').innerText()) !== 'Question 1 of 5' || !(await page.locator('#quizBack').isDisabled())) bad.push('starts at question 1 with Back disabled');
  if (!(await visible().locator('button[type="submit"]').isDisabled())) bad.push('Check answer is disabled until an option is chosen');
  const picks = [0, 0, 2, 0, 1]; // Q2 wrong (A), the rest right
  for (const [i, k] of picks.entries()) {
    if ((await page.locator('#quizPos').innerText()) !== `Question ${i + 1} of 5`) bad.push(`position ${i + 1}: ${await page.locator('#quizPos').innerText()}`);
    if (i > 0 && (await page.evaluate(() => document.activeElement.className)) !== 'quiz-q') bad.push(`after Next the focus should be on question ${i + 1}'s text`);
    await visible().locator('input').nth(0).focus();
    for (let j = 0; j < k; j++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Space');
    await visible().locator('button[type="submit"]').focus();
    await page.keyboard.press('Enter');
    if (i === 1) {
      const r2 = await visible().locator('.quiz-result').innerText();
      if (!r2.startsWith('Not quite.') || !(await visible().locator('.quiz-result a[href="#hNoise"]').count())) bad.push(`Q2 wrong: ${r2.slice(0, 40)}`);
    }
    if ((await page.locator('#quizDots .quiz-dot.answered').count()) !== i + 1) bad.push(`answered dots after question ${i + 1}`);
    await page.click('#quizNext');
  }
  if ((await page.locator('#quizPos').innerText()) !== 'Your score' || (await page.locator('#quizScore').innerText()) !== 'You got 4 of 5.') bad.push(`score: ${await page.locator('#quizScore').innerText()}`);
  if ((await page.locator('#quizFinal .quiz-dot.right').count()) !== 4 || (await page.locator('#quizFinal .quiz-dot.wrong').count()) !== 1) bad.push('five result dots: 4 right, 1 wrong');
  // Back keeps the answer and its result.
  await page.click('#quizBack');
  const back = await page.evaluate(() => { const s = document.querySelector('#quiz .quiz-slide:not([hidden])'); return { q: s.dataset.q, checked: s.querySelector('input:checked')?.value, result: s.querySelector('.quiz-result').textContent }; });
  if (back.q !== 'q5' || back.checked !== '1' || !back.result.startsWith('Right.')) bad.push(`Back should keep Q5's answer: ${JSON.stringify(back)}`);
  await page.click('#quizNext');
  await page.click('#quizAgain');
  const after = await page.evaluate(() => ({ checked: document.querySelectorAll('#quiz input:checked').length, pos: document.getElementById('quizPos').textContent, focus: document.activeElement.name }));
  if (after.checked || after.pos !== 'Question 1 of 5' || after.focus !== 'q1') bad.push(`Try again clears and returns to question 1: ${JSON.stringify(after)}`);
  // M8: 1280, 1024, 768 and 390 px: nothing scrolls sideways; under 800 px the two-column blocks stack.
  await page.click('[data-design="sobol"]');
  for (const w of [1280, 1024, 768, 390]) {
    await page.setViewportSize({ width: w, height: 900 });
    const o = await page.evaluate(() => {
      const cols = (sel) => getComputedStyle(document.querySelector(sel)).gridTemplateColumns.split(' ').length;
      return { side: document.documentElement.scrollWidth - document.documentElement.clientWidth, mech: cols('.mech-cols'), top: cols('.hyper-top'), three: cols('.three-plots'), two: cols('.two-plots'), quiz: cols('.quiz-top') };
    });
    if (o.side > 1) bad.push(`${w} px: the page scrolls sideways by ${o.side}px`);
    const stacked = [o.mech, o.top, o.three, o.two, o.quiz].every((c) => c === 1);
    if (w < 800 && !stacked) bad.push(`${w} px: every two-column block should stack ${JSON.stringify(o)}`);
    if (w >= 1024 && o.three !== 3) bad.push(`${w} px: wide layout expected ${JSON.stringify(o)}`);
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  // prefers-reduced-motion: the uncertainty bar does not animate.
  const rctx = await page.context().browser().newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 900 } });
  const rp = await rctx.newPage();
  await rp.goto(url, { waitUntil: 'networkidle' });
  const tr = await rp.evaluate(() => getComputedStyle(document.getElementById('umFill')).transitionDuration);
  if (tr !== '0s') bad.push(`reduced motion: the uncertainty bar still animates (${tr})`);
  await rctx.close();
  // 390 px: no sideways scroll, nothing under 11 px.
  await page.click('[data-design="lhs"]');
  await page.setViewportSize({ width: 390, height: 860 });
  await page.waitForTimeout(150); // the sandbox redraws in its narrow geometry when the media query changes
  const narrow = await page.evaluate(() => {
    const small = [];
    for (const el of document.querySelectorAll('main *')) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      if (el.closest('.visually-hidden, noscript') || !el.getClientRects().length) continue;
      let px = parseFloat(getComputedStyle(el).fontSize);
      const svg = el.closest('svg');
      if (svg) px *= svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
      if (px < 10.95) small.push(`${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 18)}" ${px.toFixed(1)}px`);
    }
    return { side: document.documentElement.scrollWidth - document.documentElement.clientWidth, small: [...new Set(small)].slice(0, 6) };
  });
  if (narrow.side > 1) bad.push(`390 px: sideways ${narrow.side}px`);
  if (narrow.small.length) bad.push(`390 px: text under 11 px: ${narrow.small.join('; ')}`);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.click('#clearTests');
  return bad;
}

async function actRunOnly(page) {
  const bad = [];
  await page.click('#run');
  await page.waitForFunction(() => /^(\d+) of \1 /.test(document.getElementById('sEvals').textContent), null, { timeout: 60000 });
  if (!(await page.locator('#log tbody tr').count())) bad.push('no log rows after Run');
  return bad;
}

/** The lab's Run page. Grows step by step (L8 to L11). */
async function actLab(page, url) {
  const bad = [];
  const tests = () => page.evaluate(() => (window.__lab.optimizer ? window.__lab.optimizer.history.length : 0));
  const state = () => page.evaluate(() => window.__lab.state);
  // L8: controls from the registries, parameter slider, hiding for random search.
  if ((await page.locator('#surrogate option').count()) !== 3) bad.push('surrogate select should have 3 options');
  if ((await page.locator('#acquisition option').count()) !== 3) bad.push('acquisition select should have 3 options');
  if ((await page.locator('#paramLabel').innerText()) !== 'Exploration ξ') bad.push('EI slider label');
  await page.selectOption('#acquisition', 'ucb');
  if ((await page.locator('#paramLabel').innerText()) !== 'Exploration κ' || (await page.locator('#paramVal').innerText()) !== '2.0') bad.push('UCB slider should be κ = 2.0');
  await page.selectOption('#surrogate', 'random');
  if (await page.locator('#acqField').isVisible()) bad.push('acquisition select should be hidden for random search');
  if (await page.locator('#paramField').isVisible()) bad.push('slider should be hidden for random search');
  await page.selectOption('#surrogate', 'gp-rbf');
  await page.selectOption('#acquisition', 'ei');
  // Start locks; cancel asks with the real number of finished tests.
  await page.goto(url + '?speed=120', { waitUntil: 'networkidle' });
  await page.click('[data-act="start"]');
  if (!(await page.locator('#surrogate').isDisabled())) bad.push('surrogate select should lock during a run');
  if ((await page.locator('#lockNote').innerText()) !== 'Locked during a run') bad.push('lock note missing');
  await page.waitForFunction(() => window.__lab.optimizer.history.length >= 2, null, { timeout: 20000 });
  await page.click('[data-act="cancel"]');
  const n = await tests();
  const text = await page.locator('#cancelConfirm').innerText();
  if (!text.includes(`The ${n} test${n === 1 ? '' : 's'} so far will be cleared`)) bad.push(`confirm text "${text}" does not show ${n} tests`);
  await page.click('[data-act="keep"]');
  if (await page.locator('#cancelConfirm').count()) bad.push('Keep running should close the confirmation');
  if ((await state()) === 'idle') bad.push('Keep running should not cancel');
  await page.click('[data-act="cancel"]');
  await page.click('[data-act="yes"]');
  if ((await state()) !== 'idle') bad.push('Yes, cancel run should cancel');
  if (await page.locator('#surrogate').isDisabled()) bad.push('controls should unlock after cancel');
  if (!(await page.locator('[data-act="start"]').isVisible())) bad.push('Start run should come back after cancel');
  // A full run, then a new run needs empty vials.
  await page.goto(url + '?speed=0', { waitUntil: 'networkidle' });
  await page.click('[data-act="start"]');
  await page.waitForFunction(() => window.__lab.state === 'waiting' || window.__lab.state === 'done', null, { timeout: 20000 });
  for (let i = 0; i < 4 && (await state()) !== 'done'; i++) {
    await page.evaluate(() => { const l = window.__lab; const r = l.next(); if (r.status === 'waiting') r.short.forEach((k) => l.addSupply(k)); });
    await page.waitForFunction(() => window.__lab.state !== 'waiting', null, { timeout: 5000 }).catch(() => {});
    await page.waitForFunction(() => window.__lab.state === 'waiting' || window.__lab.state === 'done', null, { timeout: 20000 });
  }
  if ((await state()) !== 'done') bad.push(`run did not finish (state ${await state()})`);
  if (await page.locator('#surrogate').isDisabled()) bad.push('controls should unlock when the run is done');
  await page.click('[data-act="new"]');
  await page.click('[data-act="start"]');
  const err = await page.locator('#runLine [role="alert"]').innerText().catch(() => '');
  if (!err.includes('Empty vials')) bad.push(`starting with full vials should point to Empty vials, got "${err}"`);
  // N2.1: equipment controls, the range they allow, the refusal message, and locking.
  await page.goto(url + '?speed=0', { waitUntil: 'networkidle' });
  if ((await page.locator('#rangeLine').innerText()) !== 'Water range: 0.1 to 29 ml') bad.push(`default range: ${await page.locator('#rangeLine').innerText()}`);
  await page.selectOption('#vialSize', '5');
  if ((await page.locator('#rangeLine').innerText()) !== 'Water range: 0.1 to 4 ml') bad.push(`vial 5 range: ${await page.locator('#rangeLine').innerText()}`);
  if (!(await page.locator('#eqProblem').innerText()).startsWith('The target needs 11 ml of water, but a 5 ml vial holds at most 4 ml')) bad.push('vial 5 should explain why it cannot reach the target');
  await page.selectOption('#vialSize', '20');
  await page.selectOption('#pipetteMin', '1');
  if ((await page.locator('#rangeLine').innerText()) !== 'Water range: 1 to 19 ml' || (await page.locator('#eqProblem').isVisible())) bad.push('vial 20 with a 1 ml pipette should allow 1 to 19 ml');
  await page.selectOption('#vialSize', '30');
  await page.selectOption('#pipetteMin', '0.1');
  await page.click('[data-act="start"]');
  await page.waitForFunction(() => window.__lab.state === 'done' || window.__lab.state === 'waiting', null, { timeout: 20000 });
  await page.evaluate(() => window.__lab.state === 'waiting' && window.__lab.wait.short.forEach((k) => window.__lab.addSupply(k)));
  await page.waitForFunction(() => window.__lab.state === 'done', null, { timeout: 20000 });
  if (!(await page.locator('#vialSize').isDisabled()) || !(await page.locator('#eqLocked').innerText()).includes('Empty vials')) bad.push('equipment should lock until the vials are emptied, with the reason');
  await page.click('[data-act="empty"]');
  if (await page.locator('#vialSize').isDisabled()) bad.push('equipment should unlock once idle with empty vials');
  // N3.1: search range. After the finished run above: the suggestion, applying it, an invalid range, and the reset
  // when the equipment changes.
  if ((await page.locator('#rangeLo').inputValue()) !== '0.1' || (await page.locator('#rangeHi').inputValue()) !== '29') bad.push('search range should default to the full hardware range');
  if (await page.locator('#suggestBtn').isDisabled()) bad.push('Suggest from my tests should be active after a run');
  await page.click('#suggestBtn');
  const sugg = await page.locator('#suggestText').innerText();
  if (!/had a color distance below 10, .* to [\d.]+ ml\.$/.test(sugg)) bad.push(`suggestion text: "${sugg}"`);
  await page.click('#useSuggest');
  const applied = await page.evaluate(() => window.__lab.settings.searchRange);
  if (!applied || !sugg.endsWith(`${applied[0]} to ${applied[1]} ml.`)) bad.push(`the suggestion should be applied as the search range, got ${JSON.stringify(applied)}`);
  if ((await page.locator('#rangeLo').inputValue()) !== String(applied && applied[0])) bad.push('the fields should show the applied range');
  await page.fill('#rangeLo', '12');
  await page.fill('#rangeHi', '13');
  await page.locator('#rangeHi').press('Enter');
  await page.locator('#rangeLo').focus();
  if (!(await page.locator('#rangeProblem').innerText()).includes('at least 2 ml apart')) bad.push('a 1 ml range should be refused with a message');
  if (await page.locator('[data-act="new"]').count()) await page.click('[data-act="new"]');
  await page.click('[data-act="start"]');
  if (!(await page.locator('#runLine [role="alert"]').innerText().catch(() => '')).includes('at least 2 ml apart')) bad.push('Start run should refuse the invalid range');
  await page.selectOption('#vialSize', '20');
  if ((await page.locator('#rangeLo').inputValue()) !== '0.1' || (await page.locator('#rangeHi').inputValue()) !== '19' || (await page.locator('#rangeProblem').isVisible())) bad.push('changing the equipment should reset the search range to the new full range');
  // N4.1: the noise slider, 0 to 3 in steps of 0.25, shown as "noise sd 0.75", reaches the settings.
  await page.goto(url + '?speed=0', { waitUntil: 'networkidle' });
  if ((await page.locator('#noiseVal').innerText()) !== 'no noise') bad.push(`noise default: ${await page.locator('#noiseVal').innerText()}`);
  if (await page.locator('#noiseTold').isVisible()) bad.push('"Tell the model about the noise" should be hidden without noise');
  await page.locator('#noise').fill('0.75');
  await page.locator('#noise').dispatchEvent('change');
  if ((await page.locator('#noiseVal').innerText()) !== 'noise sd 0.75' || (await page.evaluate(() => window.__lab.settings.noise)) !== 0.75) bad.push('the noise slider should set noise sd 0.75');
  if (!(await page.locator('#noiseTold').isVisible()) || !(await page.locator('#noiseTold').isChecked())) bad.push('"Tell the model about the noise" should show, on, when there is noise');
  await page.uncheck('#noiseTold');
  if ((await page.evaluate(() => window.__lab.settings.noiseTold)) !== false) bad.push('the toggle should set noiseTold');
  if ((await page.locator('#noise').getAttribute('step')) !== '0.25' || (await page.locator('#noise').getAttribute('max')) !== '3') bad.push('the noise slider should go 0 to 3 in steps of 0.25');
  // N4.3: a noise run shows "Best seen" and "Model's pick", marks the pick, and the summary names the rule.
  await page.check('#noiseTold');
  await page.click('[data-act="start"]');
  await page.waitForFunction(() => window.__lab.state === 'done' || window.__lab.state === 'waiting', null, { timeout: 20000 });
  await page.evaluate(() => window.__lab.state === 'waiting' && window.__lab.wait.short.forEach((k) => window.__lab.addSupply(k)));
  await page.waitForFunction(() => window.__lab.state === 'done', null, { timeout: 20000 });
  if ((await page.locator('#bestLabel').innerText()) !== 'Best seen' || !(await page.locator('#pickWrap').isVisible())) bad.push('a noise run should show "Best seen" and "Model\'s pick"');
  if (!/^[\d.]+ ml, [\d.]+ ± [\d.]+$/.test(await page.locator('#pick').innerText())) bad.push(`model's pick readout: "${await page.locator('#pick').innerText()}"`);
  if ((await page.locator('#surPlot .p-pick').count()) !== 1) bad.push("the surrogate plot should mark the model's pick");
  if (!(await page.locator('#statusLine').innerText()).startsWith("Run finished. Model's pick:")) bad.push(`noise run summary: "${await page.locator('#statusLine').innerText()}"`);
  // N5: tests per round. The plan line, the round note in the middle of round 3, and Cancel mid-round.
  await page.goto(url + '?speed=0', { waitUntil: 'networkidle' });
  if ((await page.locator('#roundPlan').innerText()) !== 'rounds: 1, 1, 1, 1, 1, 1, 1, 1, 1, 1') bad.push(`round plan for 1: ${await page.locator('#roundPlan').innerText()}`);
  await page.selectOption('#batch', '3');
  if ((await page.locator('#roundPlan').innerText()) !== 'rounds: 3, 3, 3, 1') bad.push(`round plan for 3: ${await page.locator('#roundPlan').innerText()}`);
  await page.evaluate(() => {
    const l = window.__lab;
    l.on('round-test', (d) => d.round === 3 && d.index === 2 && l.pause());
    l.on('short', (d) => setTimeout(() => l.state === 'waiting' && d.short.forEach((k) => l.addSupply(k)), 0));
  });
  await page.click('[data-act="start"]');
  await page.waitForFunction(() => window.__lab.state === 'paused', null, { timeout: 20000 });
  const roundNote = await page.locator('#acqPlot').textContent();
  if (!roundNote.includes('Waiting for the round to finish (test 2 of 3)')) bad.push(`mid-round note: "${roundNote}"`);
  if (!(await page.locator('#term').innerText()).includes('round 3 of 4: proposing 3 tests')) bad.push('the terminal should name round 3');
  await page.click('[data-act="cancel"]');
  await page.click('[data-act="yes"]');
  if ((await state()) !== 'idle' || (await page.evaluate(() => window.__lab.freeVials())) !== 10) bad.push('Cancel mid-round should end the run and empty the vials');
  // N3.2: reuse. A finished run, then narrow to 7 to 16 ml and reuse its tests there: the terminal says [reuse], the
  // first test is a model pick, and the run makes 10 new tests.
  await page.goto(url + '?speed=0', { waitUntil: 'networkidle' });
  if (!(await page.locator('#reuseOn').isDisabled())) bad.push('reuse should be disabled before any run');
  await page.click('[data-act="start"]');
  await page.waitForFunction(() => window.__lab.state === 'done' || window.__lab.state === 'waiting', null, { timeout: 20000 });
  await page.evaluate(() => window.__lab.state === 'waiting' && window.__lab.wait.short.forEach((k) => window.__lab.addSupply(k)));
  await page.waitForFunction(() => window.__lab.state === 'done', null, { timeout: 20000 });
  await page.click('[data-act="new"]');
  await page.click('[data-act="empty"]');
  await page.fill('#rangeLo', '7');
  await page.fill('#rangeHi', '16');
  await page.locator('#rangeHi').press('Enter');
  await page.check('#reuseOn');
  const reuseLine = await page.locator('#reuseLine').innerText();
  if (!/^5 of the 10 tests from run 1 lie inside 7 to 16 ml\. The next run starts from them/.test(reuseLine)) bad.push(`reuse line: "${reuseLine}"`);
  await page.click('[data-act="start"]');
  await page.waitForFunction(() => window.__lab.state === 'done' || window.__lab.state === 'waiting', null, { timeout: 20000 });
  await page.evaluate(() => window.__lab.state === 'waiting' && window.__lab.wait.short.forEach((k) => window.__lab.addSupply(k)));
  await page.waitForFunction(() => window.__lab.state === 'done', null, { timeout: 20000 });
  const termText = await page.locator('#term').innerText();
  if (!/\[reuse\] +5 tests from run 1/.test(termText)) bad.push('the terminal should say [reuse] 5 tests from run 1');
  if (/start point/.test(termText.split('[reuse]')[1] || '')) bad.push('a run with reused tests should skip the starting design');
  if ((await page.evaluate(() => window.__lab.summary().xs.length)) !== 10) bad.push('the reuse run should make 10 new tests');
  if ((await page.locator('#surPlot circle.p-reused').count()) !== 5) bad.push('the surrogate plot should mark the 5 reused tests');
  // L9: bench. With the reservoirs drawn down to 6 ml of dye and 60 ml of water, an instant run runs short of both
  // liquids at test 7, and refills resume the same test. (Full reservoirs, 20 and 120 ml, last a typical run.)
  await page.goto(url + '?speed=0', { waitUntil: 'networkidle' });
  const gauge = (g) => page.locator(`.gauge[data-g="${g}"]`);
  const gText = async (g) => `${await gauge(g).locator('b').innerText()} [${await gauge(g).getAttribute('data-status')}] ${await gauge(g).locator('.state').innerText()}`.trim();
  if ((await gText('dye')) !== '20.0 of 20 ml [ok]') bad.push(`dye gauge at start: ${await gText('dye')}`);
  if ((await gText('water')) !== '120.0 of 120 ml [ok]') bad.push(`water gauge at start: ${await gText('water')}`);
  if ((await gText('vials')) !== '10 of 10 [ok]') bad.push(`vials gauge at start: ${await gText('vials')}`);
  await page.evaluate(() => { const s = window.__lab.supplies; s.draw('dye', 14); s.draw('water', 60); });
  await page.click('[data-act="start"]');
  await page.waitForFunction(() => window.__lab.state === 'waiting', null, { timeout: 20000 });
  if ((await tests()) !== 6) bad.push(`expected the stop before test 7, after ${await tests()} tests`);
  const banner = () => page.locator('#supplyBanner').innerText();
  if (!(await banner()).startsWith('Out of dye and water. Refill both to continue. Dye: test 7 needs 1.0 ml, the reservoir has 0.0 ml. Water: test 7 needs')) bad.push(`banner: "${await banner()}"`);
  if (!(await gText('dye')).endsWith('[empty] Too little for the next test')) bad.push(`dye gauge when short: ${await gText('dye')}`);
  if (!(await gText('water')).endsWith('[empty] Too little for the next test')) bad.push(`water gauge when short: ${await gText('water')}`);
  if (!(await page.locator('[data-add="dye"]').getAttribute('class')).includes('alert')) bad.push('Add dye should be outlined in red');
  if ((await gText('vials')) !== '4 of 10 [ok]') bad.push(`vials gauge after 6 tests: ${await gText('vials')}`);
  await page.click('[data-add="dye"]');
  if ((await state()) !== 'waiting') bad.push('one refill of two should not resume');
  if (!/^Out of water\. Test 7 needs [\d.]+ ml and the reservoir has [\d.]+ ml\.$/.test(await banner())) bad.push(`banner after dye: "${await banner()}"`);
  if ((await gText('dye')) !== '20.0 of 20 ml [ok]') bad.push(`dye gauge after refill: ${await gText('dye')}`);
  if ((await page.locator('[data-add="dye"]').getAttribute('class')).includes('alert')) bad.push('Add dye outline should clear after the refill');
  await page.click('[data-add="water"]');
  await page.waitForFunction(() => window.__lab.state === 'done', null, { timeout: 20000 });
  if (await page.locator('#supplyBanner').isVisible()) bad.push('banner should hide after the refills');
  if ((await gText('vials')) !== '0 of 10 [empty] None free: press Empty vials') bad.push(`vials gauge at the end: ${await gText('vials')}`);
  const low = await gText('dye');
  if (!low.startsWith('16.0 of 20 ml')) bad.push(`dye after the run: ${low}`);
  await page.click('[data-act="empty"]');
  if ((await gText('vials')) !== '10 of 10 [ok]') bad.push(`Empty vials: ${await gText('vials')}`);
  // Proposal check: with 30 ml of water the four starting tests (50 ml) cannot start; nothing runs until water is added.
  await page.goto(url + '?speed=0', { waitUntil: 'networkidle' });
  await page.evaluate(() => window.__lab.supplies.draw('water', 90));
  await page.click('[data-act="start"]');
  await page.waitForFunction(() => window.__lab.state === 'waiting', null, { timeout: 20000 });
  if ((await tests()) !== 0) bad.push(`no test should run before the starting tests are covered, ${await tests()} ran`);
  // The default range [0.1, 29] scales the start to 2.03, 24.18, 4.92 and 17.44 ml: 48.57 ml together.
  if ((await banner()) !== 'Out of water. The four starting tests need 48.6 ml and the reservoir has 30.0 ml.') bad.push(`starting-tests banner: "${await banner()}"`);
  if (!(await gText('water')).endsWith('[empty] Too little for the starting tests')) bad.push(`water gauge before test 1: ${await gText('water')}`);
  if (!(await page.locator('[data-add="water"]').getAttribute('class')).includes('alert')) bad.push('Add water should be outlined in red before test 1');
  if (!(await page.locator('#term').innerText()).includes('[bench]  water reservoir has 30.0 ml, the four starting tests need 48.570 ml')) bad.push('the starting-tests stop should be logged');
  if (await page.locator('[data-act="pause"]').isDisabled()) bad.push('Pause should work during a wait');
  await page.click('[data-add="water"]');
  await page.waitForFunction(() => window.__lab.state === 'done', null, { timeout: 20000 });
  if (await page.locator('#supplyBanner').isVisible()) bad.push('banner should hide once the water is added');
  // Pause holds the run, Resume continues it.
  await page.goto(url + '?speed=60', { waitUntil: 'networkidle' });
  await page.click('[data-act="start"]');
  await page.waitForFunction(() => window.__lab.optimizer.history.length >= 1, null, { timeout: 20000 });
  await page.click('[data-act="pause"]');
  if ((await page.locator('[data-act="pause"]').innerText()) !== 'Resume') bad.push('Pause should turn into Resume');
  const t0 = await tests();
  await page.waitForTimeout(1500);
  if ((await tests()) !== t0 || (await state()) !== 'paused') bad.push('the run moved while paused');
  await page.click('[data-act="pause"]');
  await page.waitForFunction((t0) => window.__lab.optimizer.history.length > t0, t0, { timeout: 20000 });
  // L11: a full run's terminal and readouts carry the engine's numbers.
  await page.goto(url + '?speed=0', { waitUntil: 'networkidle' });
  if ((await page.locator('#term').innerText()) !== 'The log starts when you start a run.') bad.push('terminal placeholder missing');
  await page.evaluate(() => {
    const l = window.__lab;
    l.supplies.draw('dye', 14); // 6 ml and 60 ml left, so this run stops for supplies too
    l.supplies.draw('water', 60);
    l.on('short', (d) => setTimeout(() => l.state === 'waiting' && d.short.forEach((k) => l.addSupply(k)), 0));
  });
  await page.click('[data-act="start"]');
  await page.waitForFunction(() => window.__lab.state === 'done', null, { timeout: 30000 });
  const log = await page.locator('#term').innerText();
  const hist = await page.evaluate(() => window.__lab.optimizer.history.map((h) => [h.x[0], h.y]));
  const lines = log.split('\n');
  const tells = lines.filter((l) => l.startsWith('[bo]     tell('));
  if (tells.length !== 10) bad.push(`expected 10 tell lines, got ${tells.length}`);
  tells.forEach((l, i) => {
    const want = `[bo]     tell(x=${hist[i][0].toFixed(3)}, y=${hist[i][1].toFixed(2)})`;
    if (!l.startsWith(want)) bad.push(`log line ${i + 1} "${l}" does not match the engine (${want})`);
  });
  if (!lines[0].startsWith('[you]    start run:')) bad.push('the log should start with the start line');
  if (!log.includes('[bench]  paused: add dye and water to continue')) bad.push('the supply stop should be logged');
  const tagged = await page.locator('#term span.t-camera').count();
  if (tagged !== 10) bad.push(`expected 10 [camera] tags, got ${tagged}`);
  const best = Math.min(...hist.map((h) => h[1]));
  if ((await page.locator('#best').innerText()) !== best.toFixed(1)) bad.push('Best so far does not match the history');
  if ((await page.locator('#dE').innerText()) !== hist[9][1].toFixed(1)) bad.push('Color distance does not show the last test');
  if ((await page.locator('#dots li[data-s="done"]').count()) !== 10) bad.push('all ten dots should be done');
  if (!(await page.locator('#statusLine').innerText()).startsWith('Run finished. Best color distance')) bad.push(`status line: ${await page.locator('#statusLine').innerText()}`);
  if (!(await page.locator('#targetSw').evaluate((e) => e.style.background)).startsWith('rgb(')) bad.push('target swatch has no color');
  if ((await page.locator('#testOf').innerText()) !== 'Finished, 10 of 10') bad.push(`lab aside: ${await page.locator('#testOf').innerText()}`);
  // D2: Save to Compare, with damaged storage (starts empty) and with all three slots full.
  const KEY = 'optlive.dilution.runs.v1';
  const finish = async () => {
    await page.click('[data-act="start"]');
    await page.waitForFunction(() => window.__lab.state === 'done', null, { timeout: 30000 });
  };
  await page.evaluate((k) => localStorage.setItem(k, '{damaged'), KEY);
  await page.goto(url + '?speed=0', { waitUntil: 'networkidle' });
  if ((await page.locator('#compareTab').innerText()) !== 'Compare') bad.push('damaged storage should show no saved runs');
  await finish();
  if (!(await page.locator('[data-act="save"]').isVisible())) bad.push('Save to Compare should show when a run finishes');
  if (!(await page.locator('#saveNote').isVisible())) bad.push('the note about Save to Compare should be back');
  await page.click('[data-act="save"]');
  const savedText = await page.locator('#runLine [role="status"]').innerText();
  if (savedText !== 'Saved as Run A. Open Compare.') bad.push(`after saving: "${savedText}"`);
  if ((await page.locator('#runLine [role="status"] a').getAttribute('href')) !== 'dilution-compare.html') bad.push('Open Compare should link to the Compare tab');
  if (await page.locator('[data-act="save"]').count()) bad.push('Save to Compare should go once the run is saved');
  if ((await page.locator('#compareTab').innerText()) !== 'Compare (1 saved run)') bad.push(`tab after saving: ${await page.locator('#compareTab').innerText()}`);
  const stored = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
  if (!(stored.length === 1 && stored[0].slot === 'A' && stored[0].source === 'lab' && stored[0].waters.length === 10)) bad.push('the saved record is not in storage');
  await page.evaluate((k) => localStorage.setItem(k, JSON.stringify(['A', 'B', 'C'].map((slot) => ({ id: slot, slot, source: 'quick', ys: [1], waters: [1] })))), KEY);
  await page.goto(url + '?speed=0', { waitUntil: 'networkidle' });
  await finish();
  await page.click('[data-act="save"]');
  const full = await page.locator('#runLine .banner').innerText();
  if (full !== 'Compare holds 3 runs. Remove one first. Open Compare.') bad.push(`full slots: "${full}"`);
  await page.evaluate((k) => localStorage.removeItem(k), KEY);
  // The log follows the newest line with the top line whole, not cut in half.
  const scroll = await page.locator('#term').evaluate((t) => ({ top: t.scrollTop, line: parseFloat(getComputedStyle(t).lineHeight), firstTop: t.querySelector('.ln').getBoundingClientRect().top - t.getBoundingClientRect().top - parseFloat(getComputedStyle(t).borderTopWidth) + t.scrollTop }));
  if (!(scroll.top > 0)) bad.push('the full log should be scrolled to the newest line');
  const offset = (scroll.top - scroll.firstTop) % scroll.line;
  if (Math.min(offset, scroll.line - offset) > 0.5) bad.push(`the top line of the log is cut: scroll offset ${offset.toFixed(1)}px into a ${scroll.line}px line`);
  return bad;
}

/** The Compare tab. Grows step by step (D4 to D9). */
async function actCompare(page, url) {
  const bad = [];
  const KEY = 'optlive.dilution.runs.v1';
  const slot = (s) => page.locator(`[data-slot="${s}"]`);
  const filled = async (s) => (await slot(s).getAttribute('data-filled')) === 'yes';
  await page.evaluate((k) => localStorage.removeItem(k), KEY);
  await page.goto(url, { waitUntil: 'networkidle' });
  // D4: empty slots, Run now, replace, clear, reload, use a saved lab run.
  for (const s of ['A', 'B', 'C']) {
    if (await filled(s)) bad.push(`slot ${s} should start empty`);
    if ((await slot(s).locator('.empty').innerText()) !== 'Choose settings and press Run now, or use a run from the lab.') bad.push(`slot ${s} empty text`);
  }
  await slot('A').locator('[data-act="run"]').click();
  if (!(await filled('A'))) bad.push('Run now should fill slot A');
  if ((await slot('A').locator('.src').innerText()).toLowerCase() !== 'run now') bad.push('slot A source should be Run now');
  if ((await slot('A').locator('.set').innerText()) !== 'Gaussian process (RBF) + Expected improvement (ξ = 0.01)') bad.push(`slot A settings: ${await slot('A').locator('.set').innerText()}`);
  if ((await slot('A').locator('.meta').innerText()) !== '10 of 10 tests. Range 0.1 to 29 ml. Best color distance 0.06, below 2 from test 5.') bad.push(`slot A result: ${await slot('A').locator('.meta').innerText()}`);
  await slot('B').locator('select[data-k="surrogate"]').selectOption('gp-matern');
  await slot('B').locator('[data-act="run"]').click();
  if (!(await slot('B').locator('.meta').innerText()).includes('Best color distance 0.06, below 2 from test 5.')) bad.push(`slot B result: ${await slot('B').locator('.meta').innerText()}`);
  if ((await page.locator('#compareTab').innerText()) !== 'Compare (2 saved runs)') bad.push('tab label should count 2 runs');
  await slot('A').locator('select[data-k="surrogate"]').selectOption('random');
  if (await slot('A').locator('select[data-k="acquisition"]').isVisible()) bad.push('random search should hide the acquisition select');
  if (await slot('A').locator('input[data-k="param"]').isVisible()) bad.push('random search should hide the slider');
  await slot('A').locator('[data-act="run"]').click();
  if ((await slot('A').locator('.set').innerText()) !== 'No model (random search)') bad.push('Run now should replace slot A');
  await slot('B').locator('[data-act="clear"]').click();
  if (await filled('B')) bad.push('Clear should empty slot B');
  await page.reload({ waitUntil: 'networkidle' });
  if (!(await filled('A')) || (await slot('A').locator('.set').innerText()) !== 'No model (random search)') bad.push('slot A should survive a reload');
  if (await filled('B')) bad.push('slot B should stay empty after a reload');
  // A run saved from the lab, in slot C, moved into slot B.
  await page.evaluate(() => {
    const a = window.__store.get('A');
    window.__store.put({ ...a, source: 'lab' }, 'C');
  });
  await page.reload({ waitUntil: 'networkidle' });
  if ((await slot('B').locator('select[data-k="lab"] option').count()) !== 2) bad.push('slot B should list the lab run from slot C');
  await slot('B').locator('select[data-k="lab"]').selectOption({ index: 1 });
  if (!(await filled('B')) || (await slot('B').locator('.src').innerText()).toLowerCase() !== 'saved from the lab') bad.push('the lab run should move into slot B');
  if (await filled('C')) bad.push('slot C should be free after the move');
  // D5: the progress chart has a line and an end label per run, and the random-search reference.
  const lines = await page.locator('#progress .c-line').count();
  if (lines !== 2) bad.push(`progress chart: expected 2 run lines, got ${lines}`);
  const chartText = await page.locator('#progress').textContent();
  for (const t of ['Run A', 'Run B', 'Random search, for reference', 'Below 2: hard to tell apart']) if (!chartText.includes(t)) bad.push(`progress chart is missing "${t}"`);
  if (!(await page.locator('#progress .c-ref').count())) bad.push('progress chart: random-search reference missing');
  // D6: takeaway and summary table. Slots A and B now hold the same random-search run (seed 1), so they tie.
  const take = await page.locator('#takeaway').innerText();
  if (take !== 'Both got below 2 at test 8. Both started from the same four tests.') bad.push(`takeaway: "${take}"`);
  const heads = await page.locator('#summary tbody th').allInnerTexts();
  if (heads.join('|') !== 'First test below 2|Best color distance|Test where the best was found|Surrogate|Acquisition|Search range|Reused tests|Water used|Dye used|Refills needed') bad.push(`summary rows: ${heads.join(' | ')}`);
  if ((await page.locator('#summary tr.lead td').allInnerTexts()).join('|') !== '8|8') bad.push('summary lead row should read 8 and 8');
  // D7: a strip and a final surrogate plot per run; random search shows points only.
  if ((await page.locator('#strips .strip').count()) !== 2) bad.push('expected a test strip per run');
  if ((await page.locator('#strips .strip').first().locator('.p-strip-dot').count()) !== 10) bad.push('a strip should have 10 numbered dots');
  if ((await page.locator('#finals figure').count()) !== 2) bad.push('expected a final surrogate plot per run');
  if (await page.locator('#finals .p-mean').count()) bad.push('random-search runs should show points only in the final plots');
  // D8: presets. With runs in the slots, a preset asks first; "Keep my runs" changes nothing.
  const sets = async () => (await page.locator('[data-slot] .set').allInnerTexts()).join(' | ');
  const before = await sets();
  await page.click('[data-preset="surrogates"]');
  if (!(await page.locator('#presetConfirm .confirm').isVisible())) bad.push('a preset over saved runs should ask first');
  await page.click('#presetConfirm [data-no]');
  if ((await sets()) !== before || (await page.locator('#presetConfirm .confirm').count())) bad.push('Keep my runs should change nothing');
  const want = {
    surrogates: 'Gaussian process (RBF) + Expected improvement (ξ = 0.01) | Gaussian process (Matérn 5/2) + Expected improvement (ξ = 0.01) | No model (random search)',
    acquisitions: 'Gaussian process (RBF) + Expected improvement (ξ = 0.01) | Gaussian process (RBF) + Probability of improvement (ξ = 0.01) | Gaussian process (RBF) + Upper confidence bound (κ = 2.0)',
    exploration: 'Gaussian process (RBF) + Expected improvement (ξ = 0.01) | Gaussian process (RBF) + Expected improvement (ξ = 0.10) | Gaussian process (RBF) + Expected improvement (ξ = 0.50)',
  };
  for (const [id, text] of Object.entries(want)) {
    await page.click(`[data-preset="${id}"]`);
    await page.click('#presetConfirm [data-yes]');
    if ((await page.locator('[data-slot][data-filled="yes"]').count()) !== 3) bad.push(`preset ${id}: all three slots should be filled`);
    if ((await sets()) !== text) bad.push(`preset ${id}: slots hold ${await sets()}`);
    console.log(`  preset ${id}: ${await page.locator('#takeaway').innerText()}`);
  }
  // N4.5: the noise presets. "Told / not told" fills three slots; the takeaway and the table use the model's picks.
  await page.click('[data-preset="told"]');
  await page.click('#presetConfirm [data-yes]');
  if ((await page.locator('[data-slot][data-filled="yes"]').count()) !== 3) bad.push('preset told: all three slots should be filled');
  const toldTake = await page.locator('#takeaway').innerText();
  console.log(`  preset told: ${toldTake}`);
  if (!toldTake.startsWith("Judged by each run's answer")) bad.push(`preset told takeaway: "${toldTake}"`);
  const answerRow = await page.locator('#summary tbody tr.lead th').allInnerTexts();
  if (!answerRow.includes("Answer (model's pick under noise)")) bad.push(`noise summary should lead with the answer row, has ${answerRow.join(' | ')}`);
  if (!(await slot('B').locator('.meta').innerText()).includes('Noise sd 1.5, model not told, seed 1')) bad.push(`preset told slot B: ${await slot('B').locator('.meta').innerText()}`);
  if ((await page.locator('#finals .p-pick').count()) !== 2) bad.push("the final models of the two noise runs should mark the model's pick");
  await page.click('[data-preset="noise"]');
  await page.click('#presetConfirm [data-yes]');
  console.log(`  preset noise: ${await page.locator('#takeaway').innerText()}`);
  // N5.4: the tests-per-round preset; the chart marks where rounds begin and the takeaway counts rounds.
  await page.click('[data-preset="batch"]');
  await page.click('#presetConfirm [data-yes]');
  if ((await page.locator('[data-slot][data-filled="yes"]').count()) !== 3) bad.push('preset batch: all three slots should be filled');
  const batchTake = await page.locator('#takeaway').innerText();
  console.log(`  preset batch: ${batchTake}`);
  if (!batchTake.includes('Run C took 4 rounds (3, 3, 3, 1)')) bad.push(`preset batch takeaway: "${batchTake}"`);
  if ((await page.locator('#progress .c-round').count()) !== 7) bad.push(`progress chart: expected 7 round lines, got ${await page.locator('#progress .c-round').count()}`);
  // From empty slots a preset runs at once.
  await page.evaluate(() => window.__store.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.click('[data-preset="exploration"]');
  if ((await page.locator('[data-slot][data-filled="yes"]').count()) !== 3 || (await page.locator('#presetConfirm .confirm').count())) bad.push('a preset on empty slots should run without asking');
  await page.evaluate(() => window.__store.clear());
  // D9: keyboard only. Choose a surrogate in slot A with the arrow key, Tab to Run now, press Enter.
  await page.reload({ waitUntil: 'networkidle' });
  await page.focus('#slotA-sur');
  await page.keyboard.press('ArrowDown'); // Gaussian process (Matérn 5/2)
  let tabs = 0;
  while (tabs < 12 && !(await page.evaluate(() => document.activeElement?.matches('[data-slot="A"] [data-act="run"]')))) {
    await page.keyboard.press('Tab');
    tabs++;
  }
  if (tabs >= 12) bad.push('keyboard: could not Tab from the surrogate select to Run now');
  await page.keyboard.press('Enter');
  if ((await slot('A').locator('.set').innerText()) !== 'Gaussian process (Matérn 5/2) + Expected improvement (ξ = 0.01)') bad.push(`keyboard: slot A holds "${await slot('A').locator('.set').innerText().catch(() => 'nothing')}"`);
  if (!(await page.evaluate(() => document.activeElement?.matches('[data-slot="A"] [data-act="run"]')))) bad.push('keyboard: focus should stay on Run now after running');
  // Keyboard on a preset, with its confirmation.
  await page.focus('[data-preset="acquisitions"]');
  await page.keyboard.press('Enter');
  if (!(await page.evaluate(() => document.activeElement?.matches('#presetConfirm [data-yes]')))) bad.push('keyboard: the preset confirmation should take focus');
  await page.keyboard.press('Enter');
  if ((await page.locator('[data-slot][data-filled="yes"]').count()) !== 3) bad.push('keyboard: the preset should fill three slots');
  // N3.3: Run now with a narrowed range and the tests of Run A reused; the table, chart and strip show it.
  await page.evaluate(() => window.__store.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await slot('A').locator('[data-act="run"]').click();
  await slot('B').locator('input[data-k="x-lo"]').fill('7');
  await slot('B').locator('input[data-k="x-hi"]').fill('16');
  await slot('B').locator('input[data-k="x-hi"]').press('Tab');
  await slot('B').locator('select[data-k="x-reuseFrom"]').selectOption('A');
  await slot('B').locator('[data-act="run"]').click();
  const metaB = await slot('B').locator('.meta').innerText();
  if (!metaB.startsWith('10 of 10 tests, plus 5 reused. Range 7 to 16 ml.')) bad.push(`N3.3 slot B result: "${metaB}"`);
  const cells = async (label) => page.locator('#summary tbody tr', { has: page.locator('th', { hasText: label }) }).locator('td').allInnerTexts();
  if ((await cells('Search range')).join('|') !== '0.1 to 29 ml|7 to 16 ml') bad.push(`N3.3 range row: ${(await cells('Search range')).join('|')}`);
  if ((await cells('Reused tests')).join('|') !== 'none|5, not counted') bad.push(`N3.3 reused row: ${(await cells('Reused tests')).join('|')}`);
  if (!(await page.locator('#takeaway').innerText()).includes('Run B started from 5 reused tests')) bad.push('N3.3 takeaway should mention the reused tests');
  if ((await page.locator('#progress .c-reused').count()) !== 1) bad.push('N3.3 progress chart should mark the reused tests in column R');
  if ((await page.locator('#strips .strip-B .p-strip-dot.p-reused').count()) !== 5) bad.push('N3.3 strip B should show 5 hollow reused dots');
  await slot('C').locator('input[data-k="x-lo"]').fill('10');
  await slot('C').locator('input[data-k="x-hi"]').fill('11');
  await slot('C').locator('input[data-k="x-hi"]').press('Tab');
  await slot('C').locator('[data-act="run"]').click();
  if (!(await slot('C').locator('[role="alert"]').innerText().catch(() => '')).includes('at least 2 ml apart')) bad.push('N3.3 an invalid range in Run now should be refused with a message');
  await page.evaluate(() => window.__store.clear());
  await page.evaluate(() => window.__store.clear());
  await page.reload({ waitUntil: 'networkidle' });
  if (!(await page.locator('#noResults').isVisible()) || (await page.locator('#results').isVisible())) bad.push('with no runs, the results should give way to a hint');
  return bad;
}

/** The robot scene on its demo page (manual clock): the animation acceptance checks, measured frame by frame. */
async function actScene(page) {
  const bad = await page.evaluate(async () => {
    const out = [];
    const s = window.__scene;
    const S = s.state;
    const svg = document.getElementById('scene');
    const G = { travelTip: 236, rim: 268, resBottom: 352, tipBottom: 156 };
    s.setVials([{ dye: 1, water: 11 }, { dye: 1, water: 2 }, { dye: 1, water: 25 }, {}, {}, {}, {}, {}, {}, {}, {}]);
    s.setSupplies({ dye: 3.2, water: 21 }); // low levels: the dip must still go below the surface
    let current = null;
    const camAt = [];
    s.onAction((e) => (current = e.phase === 'start' ? e.action : null));
    const done = s.play(window.__buildScript({ vialIndex: 3, waterMl: 9.97 }));
    let finished = false;
    done.then(() => (finished = true));
    for (let t = 0; t < 30000 && !finished; t += 20) {
      s.advance(20);
      await Promise.resolve();
      const rail = Number(svg.querySelector('rect[height][x="-3"]')?.getAttribute('height'));
      const tipBottom = G.tipBottom + S.hy;
      if (Math.abs(rail - (54 + S.hy)) > 0.2) out.push(`detached pipette at ${t} ms`);
      if (!current) continue;
      if (current.type === 'move' && Math.abs(tipBottom - G.travelTip) > 0.5) out.push(`moving with the tip at ${tipBottom.toFixed(0)}, not at travel height, at ${t} ms`);
      if (current.type === 'aspirate') {
        const levelMl = Math.max(0, S.shown[current.liquid] - S.drawing[current.liquid]);
        const cap = current.liquid === 'dye' ? 20 : 120;
        const surface = G.resBottom - Math.max(levelMl > 0 ? 2 : 0, (levelMl / cap) * 60);
        if (!(tipBottom > surface)) out.push(`aspirating ${current.liquid} with the tip above the surface at ${t} ms`);
      }
      if (current.type === 'dispense' && !(tipBottom > G.rim + 10)) out.push(`dispensing with the tip outside the vial at ${t} ms`);
      if (current.type === 'camera' && S.flash === 1) camAt.push(Math.round(S.camx));
    }
    if (!finished) out.push('the script did not finish');
    const lit = [...new Set(camAt)];
    if (lit.join(',') !== '228,336') out.push(`camera lit at x = ${lit.join(', ')}, expected the target (228) then vial 3 (336)`);
    const v = S.vials[3];
    if (Math.abs(v.water - 9.97) > 1e-9 || v.dye !== 1) out.push(`vial 3 holds ${JSON.stringify(v)}`);
    return out;
  });
  // The vial's drawn color equals dilutionRGB(9.97): compare against the color model in the page.
  const color = await page.evaluate(async () => {
    const { dilutionRGB, rgbCss } = await import('../../src/problems/color-model.js');
    const fills = [...document.querySelectorAll('#scene path')].map((p) => p.getAttribute('fill')).filter((f) => f && f.startsWith('rgb('));
    return { want: rgbCss(dilutionRGB(9.97)), has: fills.includes(rgbCss(dilutionRGB(9.97))) };
  });
  if (!color.has) bad.push(`no vial drawn in ${color.want}`);
  // N1.3: a test with 5 water trips (25 ml): equal trips of at most 5 ml, trip numbers in the status text, the dip
  // following the dropping surface, and both reservoirs dropping by what was taken.
  const trips = await page.evaluate(async () => {
    const { describeAction } = await import('../../src/lab/dilution/scene.js');
    const out = [];
    const s = window.__scene;
    const S = s.state;
    s.setVials([{ dye: 1, water: 11 }, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}]);
    s.setSupplies({ dye: 20, water: 40 });
    const asp = [];
    const statuses = [];
    let current = null;
    s.onAction((e) => {
      current = e.phase === 'start' ? e.action : null;
      if (e.phase === 'start') statuses.push(describeAction(e.action));
      if (e.phase === 'start' && e.action.type === 'aspirate') asp.push(e.action);
    });
    let finished = false;
    s.play(window.__buildScript({ vialIndex: 2, waterMl: 25 })).then(() => (finished = true));
    for (let t = 0; t < 60000 && !finished; t += 25) {
      s.advance(25);
      await Promise.resolve();
      if (current && current.type === 'aspirate') {
        const ml = Math.max(0, S.shown[current.liquid] - S.drawing[current.liquid]);
        const surface = 352 - Math.max(ml > 0 ? 2 : 0, (ml / (current.liquid === 'dye' ? 20 : 120)) * 60);
        if (!(156 + S.hy > surface)) out.push(`trip aspirate above the surface at ${t} ms`);
      }
    }
    const water = asp.filter((a) => a.liquid === 'water');
    if (water.length !== 5 || asp.filter((a) => a.liquid === 'dye').length !== 1) out.push(`aspirates: ${asp.map((a) => `${a.liquid} ${a.ml}`).join(', ')}`);
    if (!water.every((a) => Math.abs(a.ml - 5) < 1e-9)) out.push('water trips should be 5 x 5 ml');
    for (let k = 1; k <= 5; k++) if (!statuses.some((x) => x.startsWith(`Water, trip ${k} of 5: taking 5.000 ml`))) out.push(`no status "Water, trip ${k} of 5"`);
    if (Math.abs(S.shown.water - 15) > 1e-9 || Math.abs(S.shown.dye - 19) > 1e-9) out.push(`reservoirs end at dye ${S.shown.dye}, water ${S.shown.water}`);
    if (Math.abs(S.vials[2].water - 25) > 1e-9) out.push(`vial 2 holds ${S.vials[2].water} ml of water`);
    const labels = [...document.querySelectorAll('#scene text')].map((t) => t.textContent);
    if (!labels.includes('19.0 ml') || !labels.includes('15.0 ml')) out.push(`reservoir labels: ${labels.filter((l) => l.endsWith('ml')).join(', ')}`);
    if (!finished) out.push('the 5-trip test did not finish');
    return out;
  });
  bad.push(...trips);
  return bad;
}

/** The Run tab with the robot scene playing each test (N1.4). */
async function actLabScene(page, url) {
  const bad = [];
  const st = () => page.evaluate(() => window.__lab.state);
  const tests = () => page.evaluate(() => (window.__lab.optimizer ? window.__lab.optimizer.history.length : 0));
  const S = () => page.evaluate(() => {
    const s = window.__scene.state;
    return { hx: s.hx, hy: s.hy, tip: s.tipMl, waiting: s.waiting, busy: s.busy, camx: s.camx };
  });
  await page.evaluate(() => {
    window.__ends = 0;
    window.__scene.onAction((e) => e.phase === 'end' && window.__ends++);
    window.__scene.setSpeed(8);
    window.__lab.supplies.draw('dye', 17); // 3 ml: too little for the four starting tests (4 ml)
  });
  // A wait for supplies before test 1: the robot stays home with the light amber, nothing moves.
  await page.click('[data-act="start"]');
  await page.waitForFunction(() => window.__lab.state === 'waiting', null, { timeout: 10000 });
  const w0 = await S();
  await page.waitForTimeout(300);
  const w1 = await S();
  if (w0.hx !== 190 || !w0.waiting) bad.push(`waiting: robot at x=${w0.hx}, light amber ${w0.waiting}`);
  if (JSON.stringify(w0) !== JSON.stringify(w1)) bad.push('the robot moved while waiting for supplies');
  if ((await page.evaluate(() => window.__ends)) !== 0) bad.push('no action should run while waiting');
  await page.click('[data-add="dye"]');
  // Pause in the middle of test 2, then Step one action.
  await page.waitForFunction(() => window.__lab.optimizer.history.length >= 1 && window.__scene.state.tipMl > 0.2, null, { timeout: 30000 });
  await page.click('[data-act="pause"]');
  const p0 = await S();
  const e0 = await page.evaluate(() => window.__ends);
  const t0 = await tests();
  await page.waitForTimeout(400);
  if (JSON.stringify(await S()) !== JSON.stringify(p0)) bad.push('the scene moved while paused');
  if ((await tests()) !== t0 || (await st()) !== 'paused') bad.push('the engine moved while paused');
  if (!(await page.locator('[data-act="step"]').isVisible())) bad.push('Step should appear while paused');
  await page.click('[data-act="step"]');
  await page.waitForTimeout(50);
  const e1 = await page.evaluate(() => window.__ends);
  if (e1 !== e0 + 1) bad.push(`Step should finish exactly one action (${e1 - e0} finished)`);
  await page.click('[data-act="step"]');
  if ((await page.evaluate(() => window.__ends)) !== e0 + 2) bad.push('a second Step should finish one more action');
  await page.click('[data-act="pause"]'); // Resume
  if (await page.locator('[data-act="step"]').isVisible()) bad.push('Step should hide when running');
  // Cancel in the middle of an action: the scene stops and redraws from the engine.
  await page.waitForFunction(() => window.__lab.optimizer.history.length >= 3 && window.__scene.state.hy > 100, null, { timeout: 30000 });
  await page.click('[data-act="cancel"]');
  await page.click('[data-act="yes"]');
  await page.waitForTimeout(100);
  const c = await page.evaluate(() => ({ state: window.__lab.state, playing: window.__scene.playing, hx: window.__scene.state.hx, filled: window.__scene.state.vials.slice(1).filter((v) => (v.dye || 0) + (v.water || 0) > 0).length }));
  if (c.state !== 'idle' || c.playing || c.hx !== 190 || c.filled) bad.push(`after cancel: ${JSON.stringify(c)}`);
  // A full run at Instant ends with the scene showing exactly what a headless engine run gives.
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => window.__scene.setSpeed(Infinity));
  await page.click('[data-act="start"]');
  await page.waitForFunction(() => window.__lab.state === 'done', null, { timeout: 30000 });
  const cmp = await page.evaluate(async () => {
    const { createDilutionLab } = await import('../src/lab/dilution/lab.js');
    const ref = createDilutionLab();
    ref.start();
    while (ref.state !== 'done') {
      const r = ref.next();
      if (r.status === 'waiting') r.short.forEach((k) => ref.addSupply(k));
      else ref.complete();
    }
    const s = window.__scene.state;
    const close = (a, b) => Math.abs((a || 0) - (b || 0)) < 1e-9;
    const vialsOk = ref.vials().every((v, i) => close(v.dye, s.vials[i].dye) && close(v.water, s.vials[i].water));
    const pageOk = window.__lab.vials().every((v, i) => close(v.water, s.vials[i].water));
    const sup = ref.supplies.snapshot();
    return { vialsOk, pageOk, supOk: close(sup.dye, s.shown.dye) && close(sup.water, s.shown.water), ys: JSON.stringify(ref.optimizer.history.map((h) => h.y)) === JSON.stringify(window.__lab.optimizer.history.map((h) => h.y)) };
  });
  if (!cmp.vialsOk || !cmp.pageOk) bad.push('the scene\'s vials at the end differ from the engine');
  if (!cmp.supOk) bad.push('the scene\'s reservoirs at the end differ from a headless engine run');
  if (!cmp.ys) bad.push('the run with the scene measured different values than a headless engine run');
  // Reduced motion: the run still completes, and when paused Step shows each action in turn.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    window.__ends = 0;
    window.__scene.onAction((e) => e.phase === 'end' && window.__ends++);
    window.__lab.on('start-point', (d) => d.i === 2 && window.__lab.state === 'running' && window.__lab.pause());
  });
  await page.click('[data-act="start"]');
  await page.waitForFunction(() => window.__lab.state === 'paused', null, { timeout: 10000 });
  const labels = [];
  for (let i = 0; i < 6; i++) {
    const before = await page.evaluate(() => window.__ends);
    await page.click('[data-act="step"]');
    const after = await page.evaluate(() => window.__ends);
    if (after !== before + 1) bad.push(`reduced motion: Step ${i + 1} finished ${after - before} actions`);
    labels.push(await page.locator('#statusLine').innerText());
  }
  if (new Set(labels).size < 4) bad.push(`reduced motion: Step should show each action, saw ${labels.join(' / ')}`);
  await page.click('[data-act="pause"]'); // Resume
  await page.waitForFunction(() => window.__lab.state === 'done', null, { timeout: 30000 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  // N1.5: Speed select, remembered, overridden by ?speed=; Instant updates everything as at 1x.
  await page.evaluate(() => localStorage.removeItem('optlive.lab.speed'));
  await page.goto(url, { waitUntil: 'networkidle' });
  if ((await page.locator('#speedSel').inputValue()) !== '1x') bad.push('Speed should default to 1x');
  await page.selectOption('#speedSel', '4x');
  if ((await page.evaluate(() => window.__scene.speed)) !== 4) bad.push('choosing 4x should speed up the scene');
  await page.reload({ waitUntil: 'networkidle' });
  if ((await page.locator('#speedSel').inputValue()) !== '4x') bad.push('the speed should be remembered');
  await page.goto(url + '?speed=instant', { waitUntil: 'networkidle' });
  if ((await page.locator('#speedSel').inputValue()) !== 'instant') bad.push('?speed=instant should set the select');
  // N1.6: count what is announced (the live region) during a whole run: test-level news only.
  await page.evaluate(() => {
    window.__announced = 0;
    new MutationObserver(() => window.__announced++).observe(document.getElementById('liveNews'), { childList: true, characterData: true, subtree: true });
  });
  await page.click('[data-act="start"]');
  await page.waitForFunction(() => window.__lab.state === 'done', null, { timeout: 30000 });
  const inst = await page.evaluate(() => ({
    tells: [...document.querySelectorAll('#term .ln')].filter((l) => l.textContent.includes('tell(')).length,
    dots: document.querySelectorAll('#dots li[data-s="done"]').length,
    points: document.querySelectorAll('#surPlot .p-point').length,
    best: document.getElementById('best').textContent,
  }));
  if (inst.tells !== 10 || inst.dots !== 10 || inst.points !== 10 || inst.best === '-') bad.push(`Instant run: ${JSON.stringify(inst)}`);
  const announced = await page.evaluate(() => window.__announced);
  if (announced > 30) bad.push(`${announced} announcements during one run: only test-level news should be announced`);
  console.log(`  announcements during one run: ${announced}`);
  await page.evaluate(() => localStorage.removeItem('optlive.lab.speed'));
  return bad;
}

async function actAx(page) {
  const bad = [];
  const code = await page.locator('#code').innerText();
  if (!code.includes('AxClient')) bad.push('script not loaded into the page');
  const colab = await page.locator('#colab').getAttribute('href');
  if (!/^https:\/\/colab\.research\.google\.com\/github\/[^/]+\/agent-O\/blob\/main\/ax\/dilution\.ipynb$/.test(colab || '')) bad.push(`Colab link is "${colab}"`);
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: ORIGIN });
  await page.click('#copy');
  await page.waitForTimeout(200);
  if (!/copied/i.test(await page.locator('#copyStatus').innerText())) bad.push('Copy gave no feedback');
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  const file = await page.evaluate(() => fetch('dilution.py').then((r) => r.text()));
  // The Windows clipboard turns line endings into CRLF, so compare without them.
  if (clip.replace(/\r\n/g, '\n') !== file) bad.push('clipboard does not match ax/dilution.py');
  const badge = await page.locator('#runBadge').innerText();
  if (!/^(Tested|Untested)/.test(badge)) bad.push(`run badge is "${badge}"`);
  return bad;
}

async function checkLayout(page, label) {
  return page.evaluate((label) => {
    const out = [];
    const de = document.documentElement;
    if (de.scrollWidth > de.clientWidth + 1) out.push(`${label}: horizontal scroll (${de.scrollWidth} > ${de.clientWidth})`);
    const sel = 'button, select, input[type=number], .sitelinks a, .catalog a, .btn, .btn-light, .check, .links a, .nav a, .tabs a, .site-foot a, .linklike';
    for (const el of document.querySelectorAll(sel)) {
      const r = el.getBoundingClientRect();
      if (!r.width || getComputedStyle(el).visibility === 'hidden') continue;
      if (r.height < 43.5) out.push(`${label}: ${el.tagName.toLowerCase()}#${el.id || el.textContent.trim().slice(0, 20)} is ${Math.round(r.height)}px tall`);
    }
    for (const el of document.querySelectorAll('h1, h2, p, label, th, td, a, button')) {
      if (el.closest('.visually-hidden, .skip')) continue; // hidden on purpose, for screen readers
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow === 'hidden') out.push(`${label}: clipped text in ${el.tagName}`);
    }
    return out;
  }, label);
}

async function main() {
  const { chromium } = await import('playwright');
  const server = await serve({ port: PORT, base: BASE });
  const browser = await chromium.launch();
  if (shots) await mkdir(shotsDir, { recursive: true });
  const failures = [];
  const warnings = [];
  const linkCache = new Map();

  for (const p of PAGES) {
    if (only && !only.split(",").includes(p.name)) continue;
    const url = ORIGIN + BASE + p.path;
    const variants = [
      { tag: 'light', viewport: { width: 1280, height: 900 }, colorScheme: 'light' },
      { tag: 'dark', viewport: { width: 1280, height: 900 }, colorScheme: 'dark' },
      { tag: 'mobile', viewport: { width: 400, height: 860 }, colorScheme: 'light', isMobile: true, hasTouch: true },
    ];
    for (const v of variants) {
      const ctx = await browser.newContext({ viewport: v.viewport, colorScheme: v.colorScheme, isMobile: v.isMobile, hasTouch: v.hasTouch, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      const errs = [];
      page.on('console', (m) => { if (m.type() === 'error') errs.push(`console: ${m.text()}`); });
      page.on('pageerror', (e) => errs.push(`pageerror: ${e.message}`));
      page.on('requestfailed', (r) => { if (r.url().startsWith(ORIGIN)) errs.push(`request failed: ${r.url()}`); });
      page.on('response', (r) => { if (r.url().startsWith(ORIGIN) && r.status() >= 400) errs.push(`HTTP ${r.status()}: ${r.url()}`); });
      const label = `${p.name}/${v.tag}`;
      const res = await page.goto(url, { waitUntil: 'networkidle' });
      if (!res || res.status() >= 400) errs.push(`page HTTP ${res && res.status()}`);
      await page.waitForTimeout(250);
      (p.layoutKnown ? warnings : failures).push(...(await checkLayout(page, label)));
      if (shots) await page.screenshot({ path: `${shotsDir}${p.name}-${v.tag}.png`, fullPage: true });

      if (v.tag === 'light') {
        const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => a.href));
        for (const h of hrefs) {
          if (!h.startsWith(ORIGIN)) continue;
          const clean = h.split('#')[0];
          if (!linkCache.has(clean)) {
            const r = await fetch(clean).catch(() => null);
            linkCache.set(clean, r ? r.status : 0);
          }
          if (linkCache.get(clean) >= 400 || linkCache.get(clean) === 0) failures.push(`${label}: broken link ${h} (${linkCache.get(clean)})`);
        }
        if (p.act) failures.push(...(await p.act(page, url)).map((m) => `${label}: ${m}`));
        await page.waitForTimeout(100);
      } else if (v.tag === 'mobile' && p.act === actLabScene) {
        // The scene at phone width, paused mid-run: vial numbers readable, no sideways scroll, Step and Speed reachable.
        await page.goto(url + '?speed=instant', { waitUntil: 'networkidle' });
        await page.evaluate(() => window.__lab.on('start-point', (d) => d.i === 3 && window.__lab.state === 'running' && window.__lab.pause()));
        await page.click('[data-act="start"]');
        await page.waitForFunction(() => window.__lab.state === 'paused', null, { timeout: 20000 });
        const m = await page.evaluate(() => {
          const nums = [...document.querySelectorAll('#scene text')].filter((t) => /^(T|10|[1-9])$/.test(t.textContent));
          const heights = nums.map((t) => t.getBoundingClientRect().height);
          const boxes = nums.map((t) => t.getBoundingClientRect());
          let overlap = 0;
          for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) if (boxes[i].right > boxes[j].left && boxes[j].right > boxes[i].left && boxes[i].bottom > boxes[j].top && boxes[j].bottom > boxes[i].top) overlap++;
          const svg = document.getElementById('scene').getBoundingClientRect();
          return { n: nums.length, minH: Math.min(...heights), overlap, page: document.documentElement.scrollWidth - document.documentElement.clientWidth, ratio: svg.width / svg.height };
        });
        if (m.n !== 11) failures.push(`${label}: expected 11 vial numbers, found ${m.n}`);
        if (m.minH < 9) failures.push(`${label}: vial numbers are ${m.minH.toFixed(1)} px tall at 400 px, under 9 px`);
        if (m.overlap) failures.push(`${label}: ${m.overlap} vial numbers overlap`);
        if (m.page > 1) failures.push(`${label}: the page scrolls sideways by ${m.page}px`);
        if (Math.abs(m.ratio - 600 / 392) > 0.02) failures.push(`${label}: the scene lost its aspect ratio (${m.ratio.toFixed(3)})`);
        failures.push(...(await checkLayout(page, `${label}/paused`)));
        console.log(`  vial numbers at 400 px: ${m.minH.toFixed(1)} px tall`);
      } else if (v.tag === 'mobile' && p.act === actCompare) {
        // Compare at phone width with three runs: slots stack, the page does not scroll sideways (the table may, inside
        // its own container), and the layout rules still hold.
        await page.click('[data-preset="surrogates"]');
        await page.waitForFunction(() => document.querySelectorAll('[data-slot][data-filled="yes"]').length === 3);
        const o = await page.evaluate(() => ({
          page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          cols: getComputedStyle(document.getElementById('slots')).gridTemplateColumns.split(' ').length,
        }));
        if (o.page > 1) failures.push(`${label}: the page scrolls sideways by ${o.page}px with three runs`);
        if (o.cols !== 1) failures.push(`${label}: slots should stack on a phone (${o.cols} columns)`);
        failures.push(...(await checkLayout(page, `${label}/three-runs`)));
        await page.evaluate(() => window.__store.clear());
      } else if (v.tag === 'mobile' && p.act === actLab) {
        // The lab at phone width after a full run: the terminal wraps, nothing scrolls sideways.
        await page.goto(url + '?speed=0', { waitUntil: 'networkidle' });
        await page.click('[data-act="start"]');
        await page.waitForFunction(() => window.__lab.state === 'done', null, { timeout: 30000 });
        const over = await page.evaluate(() => {
          const t = document.getElementById('term');
          const lines = [...t.querySelectorAll('.ln')].filter((l) => l.getBoundingClientRect().right > t.getBoundingClientRect().right - 11);
          return { term: t.scrollWidth - t.clientWidth, lines: lines.length, page: document.documentElement.scrollWidth - document.documentElement.clientWidth, n: t.querySelectorAll('.ln').length };
        });
        if (over.n < 50) failures.push(`${label}: expected a full log, got ${over.n} lines`);
        if (over.term > 0 || over.lines) failures.push(`${label}: terminal overflows sideways (${over.term}px, ${over.lines} lines past the edge)`);
        if (over.page > 1) failures.push(`${label}: the page scrolls sideways by ${over.page}px after a run`);
      } else if (v.tag === 'mobile' && p.act === actWorkspace) {
        // The workspace after a full run, at phone width.
        await page.click('#run');
        await page.waitForFunction(() => document.getElementById('sEvals').textContent.startsWith('8 of 8'), null, { timeout: 15000 });
        await page.waitForTimeout(300);
        failures.push(...(await checkLayout(page, `${label}/after-run`)));
        if (shots) await page.screenshot({ path: `${shotsDir}${p.name}-mobile-run.png`, fullPage: true });
      } else if (v.tag === 'dark' && p.act === actWorkspace) {
        await page.click('#run');
        await page.waitForFunction(() => document.getElementById('sEvals').textContent.startsWith('8 of 8'), null, { timeout: 15000 });
        await page.waitForTimeout(300);
        if (shots) await page.screenshot({ path: `${shotsDir}${p.name}-dark-run.png`, fullPage: true });
      }
      if (p.act === actWorkspace && v.tag === 'light' && shots) {
        await page.goto(url, { waitUntil: 'networkidle' });
        await page.click('#run');
        await page.waitForFunction(() => document.getElementById('sEvals').textContent.startsWith('8 of 8'), null, { timeout: 15000 });
        await page.waitForTimeout(300);
        await page.screenshot({ path: `${shotsDir}${p.name}-light-run.png`, fullPage: true });
      }
      failures.push(...errs.map((e) => `${label}: ${e}`));
      await ctx.close();
    }
    console.log(`checked ${p.name}`);
  }
  await browser.close();
  server.close();
  if (warnings.length) console.warn(`
${warnings.length} known layout issue(s), listed in docs/open-issues.md (not failing).`);
  if (failures.length) {
    console.error(`\n${failures.length} problem(s):`);
    for (const f of failures) console.error('  - ' + f);
    process.exit(1);
  }
  console.log('\nAll pages passed.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
