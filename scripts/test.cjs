#!/usr/bin/env node
/*
  Behaviour test for "Inside a plant cell".
  Drives the real page in Chromium at desktop and phone sizes and checks:
  3D loads (and its triangle budget), keyboard-only use of the parts list,
  screen reader announcements, the tour, the challenge, the animal cell view,
  reduced motion, and the 2D fallback when WebGL is missing. Milestone 2 adds:
  framing at about 40 percent, fading, chloroplast picking, the numbered
  challenge, the rounder animal cell, the shared grid, the phone sheet,
  self-hosted fonts, the split bundle, the protein tour and the worksheet.
  Pages are served over a local http server so the fonts load as they do online.

  Usage: node scripts/test.cjs [--shots dir]
*/
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const shots = args.includes('--shots') ? path.resolve(args[args.indexOf('--shots') + 1]) : null;
if (shots) fs.mkdirSync(shots, { recursive: true });
const http = require('http');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.ico': 'image/x-icon' };
const server = http.createServer((req, res) => {
  const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
let base = '';
const url = () => base + '/index.html';
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
let failures = 0;
const ok = (cond, msg) => { console.log((cond ? '  ok   ' : '  FAIL ') + msg); if (!cond) failures++; };
const snap = async (page, name) => { if (shots) await page.screenshot({ path: path.join(shots, name + '.png') }); };
const announced = page => page.evaluate(() => new Promise(r => setTimeout(() => r(document.querySelector('#announce').textContent), 150)));

async function open(browser, opts = {}, query = '') {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1366, height: 768 }, reducedMotion: opts.reducedMotion || 'no-preference', ...(opts.device || {}) });
  const page = await ctx.newPage();
  if (opts.init) await page.addInitScript(opts.init);
  const errors = [], requests = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => requests.push(r.url()));
  await page.goto(url() + query);
  await page.waitForFunction(() => window.__plantCell && window.__plantCell.view);
  await page.waitForTimeout(800);
  return { ctx, page, errors, requests };
}
// Wait until the camera stops moving (a flight has finished).
async function settle(page) {
  let prev = '';
  for (let i = 0; i < 40; i++) {
    const now = await page.evaluate(() => window.__plantCell.view.cameraPos());
    if (now === prev) return;
    prev = now; await page.waitForTimeout(250);
  }
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ args: GL });

  console.log('Desktop, 3D (1366 x 768, a typical Chromebook screen)');
  {
    const { ctx, page, errors, requests } = await open(browser);
    const info = await page.evaluate(() => ({ kind: window.__plantCell.view.kind, stats: window.__plantCell.view.stats() }));
    ok(info.kind === '3d', '3D model is showing');
    ok(info.stats.triangles < 60000, `triangle count is modest (${info.stats.triangles}, ${info.stats.calls} draw calls)`);
    ok(!(await page.evaluate(() => [...document.scripts].some(s => /\/\/(cdn|unpkg|jsdelivr)/.test(s.src)))), 'three.js is served from this project, not a CDN');
    ok(requests.some(u => u.endsWith('/dist/scene3d.js')), 'three.js arrives in its own file, loaded only when 3D can run');
    ok(!requests.some(u => /fonts\.(googleapis|gstatic)\.com/.test(u)), 'no requests to Google Fonts');
    ok(await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('16px Fraunces') && document.fonts.check('16px Inter') && [...document.fonts].some(f => f.family.includes('Fraunces') && f.status === 'loaded'); }), 'self-hosted Fraunces and Inter load');
    const edges = await page.evaluate(() => ['.tl-nav__brand img', '.app__title', '.app__lead', '.stage__view'].map(s => Math.round(document.querySelector(s).getBoundingClientRect().left)));
    ok(edges.every(x => Math.abs(x - edges[0]) <= 1), `logo, title, intro and model share a left edge (${edges.join(', ')})`);
    await snap(page, 'desktop-home');

    // Framing: a chosen part fills about 40 percent of the view, and the rest fade.
    for (const id of ['nucleus', 'vacuole', 'golgi', 'mitochondria', 'ribosomes']) {
      await page.evaluate(id => window.__plantCell.select(id), id);
      await settle(page);
      const f = await page.evaluate(id => window.__plantCell.view.focusFraction(id), id);
      ok(f > 0.33 && f < 0.47, `${id} is framed at about 40 percent of the view (${Math.round(f * 100)}%)`);
    }
    await page.evaluate(() => window.__plantCell.select('nucleus'));
    await settle(page);
    await page.waitForTimeout(600);
    const fades = await page.evaluate(() => ['nucleus', 'vacuole', 'chloroplasts', 'golgi'].map(id => window.__plantCell.view.fadeOf(id)));
    ok(fades[0] === 1 && fades.slice(1).every(v => v < 0.5), `other parts fade so the chosen one stands out (${fades.join(', ')})`);
    await snap(page, 'desktop-nucleus');
    await page.evaluate(() => window.__plantCell.select(null));
    await settle(page);
    await page.waitForTimeout(600);

    // Chloroplasts sit in the cytoplasm, and a click picks the one you see.
    const cp = await page.evaluate(() => {
      const v = window.__plantCell.view, c = document.querySelector('#view canvas');
      return v.chloroplastScreenPoints().filter(p => p.x > 0 && p.y > 0 && p.x < c.clientWidth && p.y < c.clientHeight)
        .map(p => v.pickAtView(p.x / c.clientWidth, p.y / c.clientHeight));
    });
    // A few chloroplasts sit behind a mitochondrion or ribosome; a click there rightly picks the part in front.
    ok(cp.length >= 12 && !cp.includes('vacuole'), `no chloroplast on screen picks as the vacuole (${cp.length} checked)`);
    const seen = cp.filter(x => x === 'chloroplasts').length;
    ok(seen >= cp.length * 0.6, `a click on a chloroplast picks the chloroplast (${seen} of ${cp.length} in plain view)`);
    const target = await page.evaluate(() => {
      const v = window.__plantCell.view, c = document.querySelector('#view canvas'), r = c.getBoundingClientRect();
      v.setMotion(false);
      const p = v.chloroplastScreenPoints().find(p => v.pickAtView(p.x / c.clientWidth, p.y / c.clientHeight) === 'chloroplasts');
      return p && { x: r.left + p.x, y: r.top + p.y };
    });
    await page.mouse.click(target.x, target.y);
    await page.waitForTimeout(400);
    ok(/Chloroplasts/.test(await page.textContent('#explore-card')), 'a real mouse click on a chloroplast opens the chloroplast card');
    await page.evaluate(() => { window.__plantCell.view.setMotion(true); window.__plantCell.select(null); });
    await settle(page);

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
    await page.evaluate(() => window.__plantCell.view.redraw());
    await page.waitForTimeout(300);
    const full = await page.evaluate(() => window.__plantCell.view.stats());
    await page.click('#btn-power');
    await page.waitForTimeout(400);
    const lp = await page.evaluate(() => window.__plantCell.view.stats());
    await page.click('#btn-power');
    ok(lp.triangles < full.triangles, `Low power draws less (${lp.triangles} triangles, down from ${full.triangles})`);

    // Animal cell view
    await page.click('#btn-animal');
    await page.waitForTimeout(800);
    ok(await page.isVisible('#animal-note'), 'animal cell view shows its explanation');
    ok(/rounder, softer shape/.test(await page.textContent('#animal-note')), 'it says in one sentence why the shape relaxes');
    await page.waitForTimeout(1200);
    ok((await page.evaluate(() => window.__plantCell.view.morph)) > 0.99, 'the cell relaxes into a rounder shape');
    ok((await page.locator('.part-btn.is-missing').count()) === 3, 'parts list marks the 3 parts animal cells don’t have');
    await snap(page, 'desktop-animal');
    await page.click('#btn-animal');
    await page.waitForTimeout(1500);
    ok((await page.evaluate(() => window.__plantCell.view.morph)) < 0.01, 'turning it off brings back the boxy plant shape');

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
    await page.click('[data-tour-kind="protein"]');
    await page.waitForTimeout(300);
    ok(/Step 1 of 6/.test(await page.textContent('#tour-body')) && /Copy the instructions/.test(await page.textContent('#tour-body')), 'the Follow a protein tour starts at step 1 of 6');
    for (let i = 0; i < 2; i++) { await page.click('#tour-next'); await page.waitForTimeout(200); }
    ok(/Step 3 of 6/.test(await page.textContent('#tour-body')) && /Build the protein/.test(await page.textContent('#tour-body')), 'Next follows the protein to the rough ER');
    await page.waitForTimeout(1800);
    await snap(page, 'desktop-protein');
    await page.click('[data-tour-kind="parts"]');

    // Find-it challenge: numbered parts, names revealed only after answering
    await page.click('[data-mode="challenge"]');
    await page.waitForTimeout(500);
    const q = await page.textContent('.challenge__q');
    ok(/releases energy from sugar/.test(q), 'challenge opens with the energy-from-sugar question');
    const listText = await page.textContent('#parts-list');
    const names = ['Cell wall', 'Cell membrane', 'Cytoplasm', 'Nucleus', 'Nucleolus', 'Ribosomes', 'Rough', 'Golgi', 'Smooth', 'Chloroplast', 'Mitochondria', 'vacuole'];
    ok(!names.some(n => listText.includes(n)), 'the list shows numbers, not names, during the challenge');
    const nums = await page.evaluate(() => {
      const list = [...document.querySelectorAll('#parts-list .part-btn')].map(b => [b.dataset.part, b.querySelector('.part-btn__num').textContent]);
      const marks = [...document.querySelectorAll('#markers .marker')].map(m => [m.dataset.part, m.textContent]);
      return { list, marks, shown: !document.querySelector('#markers').hidden };
    });
    ok(nums.shown && nums.marks.length === 12, 'numbered markers sit on the model');
    ok(nums.list.every(([id, n]) => nums.marks.some(([mid, mn]) => mid === id && mn === n)), 'marker numbers match the list numbers');
    const clues = await page.evaluate(() => [...document.querySelectorAll('#parts-list .part-btn')].map(b => (document.getElementById(b.getAttribute('aria-describedby')) || {}).textContent || ''));
    ok(clues.every(c => c.length > 20), 'each numbered button has a where-to-look clue for screen readers');
    const mito = nums.list.find(([id]) => id === 'mitochondria')[1];
    await page.click('.part-btn[data-part="chloroplasts"]');
    ok(/Not quite\./.test(await page.textContent('#ch-feedback')), 'a wrong answer says Not quite with a reason');
    await page.click('.part-btn[data-part="mitochondria"]');
    const fb = await page.textContent('#ch-feedback');
    ok(/Correct\./.test(fb) && fb.includes(`Part ${mito} is the mitochondria`), 'the right answer says Correct and names the part');
    ok(/Mitochondria/.test(await page.textContent('.part-btn[data-part="mitochondria"]')), 'its name is revealed in the list after answering');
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
    await page.click('[data-mode="explore"]');
    ok(/Nucleus/.test(await page.textContent('#parts-list')) && await page.isHidden('#markers'), 'names come back and markers go away after the challenge');
    ok(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
    await ctx.close();
  }

  console.log('Listen, results card, footer and sharing');
  {
    // A stand-in for the browser's speech, so the test can hear what would be read.
    const init = () => {
      window.__spoken = [];
      const synth = { speaking: false, pending: false, getVoices: () => [],
        speak(u) { window.__spoken.push(u.text); this.speaking = true; this._last = u; },
        cancel() { this.speaking = false; window.__cancelled = (window.__cancelled || 0) + 1; } };
      Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
      window.SpeechSynthesisUtterance = function (text) { this.text = text; };
    };
    const { ctx, page, errors } = await open(browser, { init });
    ok(await page.evaluate(() => window.__spoken.length === 0), 'nothing is read aloud until someone asks');
    await page.evaluate(() => window.__plantCell.select('golgi'));
    await page.waitForTimeout(300);
    const btn = page.locator('#explore-card [data-listen]');
    ok(/Listen/.test(await btn.textContent()), 'each part card has a Listen button');
    await btn.click();
    const spoken = await page.evaluate(() => window.__spoken.join(' '));
    ok(/Golgi apparatus\./.test(spoken) && /post office/.test(spoken) && !/Listen/.test(spoken), 'Listen reads the card, one sentence at a time');
    ok(/Stop reading/.test(await btn.textContent()), 'while reading, the button says Stop reading');
    await btn.click();
    ok(/Listen/.test(await btn.textContent()) && await page.evaluate(() => window.__cancelled > 0), 'Stop reading stops the speech');
    await btn.click();
    await page.keyboard.press('Escape');
    ok(/Listen/.test(await page.locator('#explore-card [data-listen]').textContent()), 'Escape stops reading too');
    await btn.click();
    await page.evaluate(() => window.__plantCell.select('nucleus'));
    ok(/Listen/.test(await page.locator('#explore-card [data-listen]').textContent()), 'changing the part stops reading');

    // Results card at the end of the challenge
    await page.click('[data-mode="challenge"]');
    const answers = await page.evaluate(() => window.__plantCell.state.ch.qs.map(x => x.answer));
    const wrong = answers[1] === 'vacuole' ? 'nucleus' : 'vacuole';
    for (let i = 0; i < answers.length; i++) {
      if (i === 1) await page.click(`.part-btn[data-part="${wrong}"]`);
      await page.click(`.part-btn[data-part="${answers[i]}"]`);
      await page.click('#ch-next');
    }
    await page.click('#results-copy');
    ok(await page.isVisible('#results-error') && /Error:/.test(await page.evaluate(() => getComputedStyle(document.querySelector('#results-error'), '::before').content)), 'copying without a name asks for one, with Error:');
    await page.fill('#results-name', 'Sam Rivera');
    const text = await page.inputValue('#results-out');
    const missedName = await page.evaluate(id => { const b = document.querySelector(`.part-btn[data-part="${id}"]`); return b ? b.textContent : ''; }, answers[1]);
    ok(/Name: Sam Rivera/.test(text) && /Score: 5 of 6 found on the first try/.test(text), 'results text has the name and score');
    ok(/Missed on the first try: /.test(text) && text.split('\n').length === 5, `results text lists the part missed (${text.split('\n').pop()})`);
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.click('#results-copy');
    await page.waitForTimeout(200);
    ok(/Copied/.test(await page.textContent('#results-status')), 'Copy my results copies and says so');
    ok(await page.evaluate(() => navigator.clipboard.readText()) === text, 'the clipboard holds exactly the results text');
    const stored = await page.evaluate(() => Object.keys(localStorage).filter(k => k !== 'plantcell.lowpower').length + Object.keys(sessionStorage).length);
    ok(stored === 0, 'nothing about the results is stored in the browser');

    // Footer, noindex and share preview
    const meta = await page.evaluate(() => ({
      robots: (document.querySelector('meta[name="robots"]') || {}).content,
      og: (document.querySelector('meta[property="og:image"]') || {}).content,
      tw: (document.querySelector('meta[name="twitter:card"]') || {}).content,
      foot: !!document.querySelector('footer.site-foot img[alt="Tideline Learning Studio"]'),
      links: [...document.querySelectorAll('.site-foot__nav a')].map(a => a.getAttribute('href'))
    }));
    ok(/noindex/.test(meta.robots), 'pages ask search engines not to index this sample build');
    ok(/^https:\/\/.+\/assets\/share\.png$/.test(meta.og) && meta.tw === 'summary_large_image', 'Open Graph and Twitter card point at the share image');
    ok(meta.foot && meta.links.includes('teacher.html') && meta.links.includes('worksheet.html'), 'studio footer with the logo and links to the teacher guide and worksheet');
    const img = await page.request.get(base + '/assets/share.png');
    ok(img.ok() && (await img.body()).length > 10000, 'the share image is there');
    ok(errors.length === 0, 'no page errors');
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
    await page.waitForTimeout(800);
    const sheet = await page.evaluate(() => {
      const m = document.querySelector('.mode:not([hidden])'), r = m.getBoundingClientRect(), v = document.querySelector('#view').getBoundingClientRect();
      return { fixed: getComputedStyle(m).position === 'fixed', top: r.top, bottom: r.bottom, vh: innerHeight, viewTop: v.top, viewBottom: v.bottom };
    });
    ok(sheet.fixed && Math.abs(sheet.bottom - sheet.vh) < 2, 'the info card opens as a bottom sheet');
    ok(sheet.viewTop >= -1 && sheet.viewBottom <= sheet.top + 1, `the model stays in view above the sheet (${Math.round(sheet.viewBottom)} ≤ ${Math.round(sheet.top)})`);
    await page.click('.mode:not([hidden]) .sheet-bar__toggle');
    const collapsed = await page.evaluate(() => document.querySelector('.mode:not([hidden])').getBoundingClientRect().height);
    ok(collapsed < 90, 'Hide folds the sheet down to its bar');
    await page.click('.mode:not([hidden]) .sheet-bar__toggle');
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
    await page.click('#btn-animal');
    await page.waitForTimeout(120);
    ok((await page.evaluate(() => window.__plantCell.view.morph)) > 0.99, 'the animal shape change is instant too');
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
      const mk = await page.evaluate(() => document.querySelector('.d2-marker circle').getBoundingClientRect().width);
      if (vp.width < 600) ok(mk >= 24, `number markers are big enough to read on a phone (${Math.round(mk)}px)`);
      ok(!(await page.evaluate(() => [...document.scripts].some(s => /scene3d/.test(s.src)))), 'three.js is not downloaded when 3D can’t run');
      await snap(page, `fallback-2d-${vp.width}`);
      ok(errors.length === 0, 'no page errors');
      await ctx.close();
    }
    await b2.close();
  }

  console.log('Printable worksheet');
  for (const vp of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    const ctx = await browser.newContext({ viewport: vp });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(base + '/worksheet.html');
    await page.waitForSelector('#ws-key', { state: 'attached' });
    const w = await page.evaluate(() => ({
      blanks: document.querySelectorAll('.ws-blanks input').length,
      markers: document.querySelectorAll('.ws-diagram .d2-marker').length,
      rows: document.querySelectorAll('.ws-table tbody tr').length,
      think: document.querySelectorAll('.ws-think li').length,
      unlabeled: [...document.querySelectorAll('.ws input, .ws textarea')].filter(el => !el.labels || !el.labels.length).length,
      sideways: document.documentElement.scrollWidth - innerWidth
    }));
    ok(w.blanks === 12 && w.markers === 12 && w.rows === 12 && w.think === 4, `worksheet has all 4 parts at ${vp.width}px`);
    ok(w.unlabeled === 0, 'every worksheet field has a label');
    ok(await page.isHidden('#ws-key'), 'the answer key is hidden until a teacher asks for it');
    const firstMarker = await page.evaluate(() => document.querySelector('.ws-diagram .d2-marker[data-for="cell-wall"] text').textContent);
    ok(firstMarker !== '1', 'the worksheet diagram has its own numbers, not the app’s');
    if (vp.width > 600) {
      await page.click('#key-toggle');
      ok(await page.isVisible('#ws-key') && (await page.getAttribute('#key-toggle', 'aria-expanded')) === 'true', 'Show the answer key reveals it');
    }
    ok(w.sideways <= 1, 'no sideways scrolling');
    await snap(page, `worksheet-${vp.width}`);
    if (vp.width > 600) {
      await page.emulateMedia({ media: 'print' });
      ok(await page.isHidden('#print'), 'the Print button and nav are left off the printed page');
      await page.emulateMedia({ media: 'screen' });
      if (shots) await page.pdf({ path: path.join(shots, 'worksheet.pdf'), format: 'Letter', margin: { top: '0.6in', bottom: '0.6in', left: '0.6in', right: '0.6in' } });
    }
    ok(errors.length === 0, 'no page errors');
    await ctx.close();
  }

  console.log('Teacher guide');
  for (const vp of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    const ctx = await browser.newContext({ viewport: vp });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(base + '/teacher.html');
    const t = await page.textContent('main');
    ok(/MS-LS1-2/.test(t) && /20-minute lesson plan/.test(t) && (await page.locator('.tg-mis dt').count()) === 3, `teacher guide has goals, the lesson plan and 3 misconceptions at ${vp.width}px`);
    ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 1, 'no sideways scrolling');
    if (vp.width > 600) {
      await page.emulateMedia({ media: 'print' });
      const pdf = await page.pdf({ format: 'Letter' });
      const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
      ok(pages === 1, `it prints on one Letter page (${pages})`);
      if (shots) fs.writeFileSync(path.join(shots, 'teacher.pdf'), pdf);
    }
    await snap(page, `teacher-${vp.width}`);
    ok(errors.length === 0, 'no page errors');
    await ctx.close();
  }

  await browser.close();
  server.close();
  console.log(failures ? `\n${failures} problem(s) found.` : '\nAll behaviour tests passed.');
  process.exit(failures ? 1 : 0);
})();
