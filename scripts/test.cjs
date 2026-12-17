#!/usr/bin/env node
/*
  Behaviour test for "Inside a plant cell".
  Drives the real page in Chromium at desktop and phone sizes and checks:
  3D loads (and its triangle budget), keyboard-only use of the parts list,
  screen reader announcements, the tour, the challenge, the animal cell view,
  reduced motion, and the 2D fallback when WebGL is missing.

  Usage: node scripts/test.cjs [--shots dir]
*/
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const shots = args.includes('--shots') ? path.resolve(args[args.indexOf('--shots') + 1]) : null;
if (shots) fs.mkdirSync(shots, { recursive: true });
const url = 'file://' + path.resolve(__dirname, '..', 'index.html');
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
let failures = 0;
const ok = (cond, msg) => { console.log((cond ? '  ok   ' : '  FAIL ') + msg); if (!cond) failures++; };
const snap = async (page, name) => { if (shots) await page.screenshot({ path: path.join(shots, name + '.png') }); };
const announced = page => page.evaluate(() => new Promise(r => setTimeout(() => r(document.querySelector('#announce').textContent), 150)));

async function open(browser, opts = {}, query = '') {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1366, height: 768 }, reducedMotion: opts.reducedMotion || 'no-preference', ...(opts.device || {}) });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(url + query);
  await page.waitForFunction(() => window.__plantCell && window.__plantCell.view);
  await page.waitForTimeout(800);
  return { ctx, page, errors };
}

(async () => {
  const browser = await chromium.launch({ args: GL });

  console.log('Desktop, 3D (1366 x 768, a typical Chromebook screen)');
  {
    const { ctx, page, errors } = await open(browser);
    const info = await page.evaluate(() => ({ kind: window.__plantCell.view.kind, stats: window.__plantCell.view.stats() }));
    ok(info.kind === '3d', '3D model is showing');
    ok(info.stats.triangles < 60000, `triangle count is modest (${info.stats.triangles}, ${info.stats.calls} draw calls)`);
    ok(!(await page.evaluate(() => [...document.scripts].some(s => /\/\/(cdn|unpkg|jsdelivr)/.test(s.src)))), 'three.js is served from this project, not a CDN');
    await snap(page, 'desktop-home');

    // Keyboard only: Tab from the top until we reach the first part in the list.
    let reached = false;
    for (let i = 0; i < 25 && !reached; i++) {
      await page.keyboard.press('Tab');
      reached = await page.evaluate(() => document.activeElement && document.activeElement.dataset.part === 'cell-wall');
    }
    ok(reached, 'Tab reaches the parts list');
    for (let i = 0; i < 9; i++) await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => document.activeElement.dataset.part);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1500);
    const card = await page.textContent('#explore-card');
    ok(focused === 'chloroplasts' && /Chloroplasts/.test(card) && /Think of it like/.test(card), 'Enter on a part opens its info card');
    ok(/Chloroplasts\. Green parts/.test(await announced(page)), 'screen reader hears the part name and description');
    const desc = await page.evaluate(() => { const b = document.activeElement; return b.textContent.replace(/\s+/g, ' ').trim(); });
    ok(/Chloroplasts.*Green parts that use energy/.test(desc), 'each list button carries its description for screen readers');
    await snap(page, 'desktop-chloroplasts');

    // Click a part in the model: click the middle of the vacuole.
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1500);
    const box = await page.locator('#view').boundingBox();
    let hit = null;
    for (const [fx, fy] of [[0.55, 0.52], [0.5, 0.55], [0.6, 0.5]]) {
      await page.mouse.move(box.x + box.width * fx, box.y + box.height * fy);
      await page.waitForTimeout(250);
      hit = await page.evaluate(() => (document.querySelector('#label').hidden ? null : document.querySelector('#label').textContent));
      if (hit) { await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy); break; }
    }
    ok(!!hit, `hovering the model shows a label (${hit})`);
    await page.waitForTimeout(1500);
    ok((await page.textContent('#explore-card')).toLowerCase().includes(hit.toLowerCase()), 'clicking the model opens that part’s card');
    await snap(page, 'desktop-clicked');

    // Arrow keys and zoom on the model
    await page.focus('#view');
    const before = await page.evaluate(() => window.__plantCell.view.cameraPos());
    await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('+');
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => window.__plantCell.view.cameraPos());
    ok(before !== after, 'arrow keys and + turn and zoom the model');

    // Idle motion, the Pause motion button and the Low power switch
    const m1 = await page.evaluate(() => window.__plantCell.view.motion);
    await page.click('#btn-motion');
    const m2 = await page.evaluate(() => window.__plantCell.view.motion);
    await page.click('#btn-motion');
    ok(m1 === true && m2 === false, 'chloroplasts drift on their own, and Pause motion stops them');
    await page.click('#btn-power');
    await page.waitForTimeout(400);
    const lp = await page.evaluate(() => window.__plantCell.view.stats());
    await page.click('#btn-power');
    ok(lp.triangles < info.stats.triangles, `Low power draws less (${lp.triangles} triangles)`);

    // Animal cell view
    await page.click('#btn-animal');
    await page.waitForTimeout(800);
    ok(await page.isVisible('#animal-note'), 'animal cell view shows its explanation');
    ok((await page.locator('.part-btn.is-missing').count()) === 3, 'parts list marks the 3 parts animal cells don’t have');
    await snap(page, 'desktop-animal');
    await page.click('#btn-animal');

    // Guided tour with Next and Back
    await page.click('[data-mode="tour"]');
    await page.waitForTimeout(400);
    ok(/Stop 1 of 12/.test(await page.textContent('#tour-body')), 'tour starts at stop 1 of 12');
    await page.click('#tour-next'); await page.click('#tour-next');
    await page.waitForTimeout(400);
    ok(/Stop 3 of 12/.test(await page.textContent('#tour-body')) && /Cytoplasm/.test(await page.textContent('#tour-body')), 'Next moves through the tour');
    await page.click('#tour-back');
    ok(/Stop 2 of 12/.test(await page.textContent('#tour-body')), 'Back goes to the previous stop');
    await page.focus('#tour-next');
    for (let i = 0; i < 4; i++) await page.keyboard.press('Enter');
    await page.waitForTimeout(1500);
    ok(/Stop 6 of 12/.test(await page.textContent('#tour-body')), 'Enter on Next keeps working with the keyboard alone');
    await snap(page, 'desktop-tour');

    // Find-it challenge
    await page.click('[data-mode="challenge"]');
    await page.waitForTimeout(300);
    const q = await page.textContent('.challenge__q');
    ok(/releases energy from sugar/.test(q), 'challenge opens with the energy-from-sugar question');
    await page.click('.part-btn[data-part="chloroplasts"]');
    ok(/Not quite\./.test(await page.textContent('#ch-feedback')), 'a wrong answer says Not quite with a reason');
    await page.click('.part-btn[data-part="mitochondria"]');
    ok(/Correct\./.test(await page.textContent('#ch-feedback')), 'the right answer says Correct');
    await page.waitForTimeout(1400);
    await snap(page, 'desktop-challenge');
    const answers = await page.evaluate(() => window.__plantCell.state.ch.qs.map(x => x.answer));
    for (let i = 1; i < answers.length; i++) {
      await page.click('#ch-next');
      await page.click(`.part-btn[data-part="${answers[i]}"]`);
    }
    await page.click('#ch-next');
    ok(/You found 5 of 6 on the first try/.test(await page.textContent('#challenge-body')), '6 questions, then a score');
    await snap(page, 'desktop-challenge-end');
    ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
    await ctx.close();
  }

  console.log('Phone, 3D (iPhone 13 emulation, touch)');
  {
    const { ctx, page, errors } = await open(browser, { device: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } });
    ok((await page.evaluate(() => window.__plantCell.view.kind)) === '3d', '3D model is showing on a phone');
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok(sideways <= 1, 'no sideways scrolling at 390px');
    await snap(page, 'phone-home');
    const box = await page.locator('#view').boundingBox();
    await page.touchscreen.tap(box.x + box.width * 0.62, box.y + box.height * 0.55);
    await page.waitForTimeout(1600);
    const card = await page.textContent('#explore-card');
    ok(!/Pick a part/.test(card), 'tapping a part opens its card on a phone');
    await snap(page, 'phone-tapped');
    await page.evaluate(() => window.__plantCell.setMode('tour'));
    await page.waitForTimeout(1500);
    await snap(page, 'phone-tour');
    ok(errors.length === 0, 'no page errors on the phone');
    await ctx.close();
  }

  console.log('Reduced motion');
  {
    const { ctx, page } = await open(browser, { reducedMotion: 'reduce' });
    ok(await page.evaluate(() => !window.__plantCell.view.motion), 'idle motion is off');
    ok(await page.isHidden('#btn-motion'), 'the Pause motion button is not needed, so it’s hidden');
    await page.evaluate(() => window.__plantCell.select('nucleus'));
    await page.waitForTimeout(60);
    const a = await page.evaluate(() => window.__plantCell.view.cameraPos());
    await page.waitForTimeout(400);
    const b = await page.evaluate(() => window.__plantCell.view.cameraPos());
    ok(a === b, 'camera moves are instant (the frame is already settled)');
    await ctx.close();
  }

  console.log('No WebGL: 2D diagram');
  {
    const b2 = await chromium.launch({ args: ['--disable-3d-apis', '--disable-webgl'] });
    for (const vp of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
      const { ctx, page, errors } = await open(b2, { viewport: vp });
      ok((await page.evaluate(() => window.__plantCell.view.kind)) === '2d', `2D diagram replaces the model at ${vp.width}px`);
      ok(/can’t show the 3D model/.test(await page.textContent('#view-help')), 'it says why');
      await page.click('.part-btn[data-part="nucleus"]');
      ok(/Nucleus/.test(await page.textContent('#explore-card')), 'parts list still works with the diagram');
      await page.click('.d2-part[data-part="vacuole"] ellipse', { force: true });
      ok(/central vacuole/i.test(await page.textContent('#explore-card')), 'clicking the diagram picks a part');
      ok((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 1, 'no sideways scrolling');
      await snap(page, `fallback-2d-${vp.width}`);
      ok(errors.length === 0, 'no page errors');
      await ctx.close();
    }
    await b2.close();
  }

  await browser.close();
  console.log(failures ? `\n${failures} problem(s) found.` : '\nAll behaviour tests passed.');
  process.exit(failures ? 1 : 0);
})();
