// End-to-end smoke test in emulated iPhone 13 (touch) and desktop Chromium.
// Requires a build served at URL (default: npm run build && npm run preview -- --port 4173).
//   node tests/e2e/run-e2e.mjs
// Checks: no console errors; world creation; time advances; tool selection; tap-to-inspect;
// layers sheet incl. past-borders slider; nations list with flags; news feed; manual save to IndexedDB.
import { chooseWorld, makeWorld } from '../../tools/lib/newWorld.mjs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let pw;
pw = require('playwright');
const { chromium, webkit, devices } = pw;
// BROWSER=webkit runs the same checks on WebKit (Safari's engine; still emulation, not a real iPhone)
const engine = process.env.BROWSER === 'webkit' ? webkit : chromium;
console.log(`engine: ${process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium'}`);
const url = process.env.URL ?? 'http://localhost:4173/';
const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok, info }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? ' — ' + info : ''}`); };

async function run(label, ctxOpts) {
  // mobile WebKit has no mouse wheel: zoom with the keyboard (+ / -) there
  const noWheel = process.env.BROWSER === 'webkit' && !!ctxOpts.isMobile;
  const zoom = async (page, steps, dy) => {
    for (let k = 0; k < Math.abs(steps); k++) {
      if (noWheel) await page.keyboard.press(dy < 0 ? '+' : '-');
      else await page.mouse.wheel(0, dy);
      await page.waitForTimeout(20);
    }
  };
  const reduced = ctxOpts.reducedMotion === 'reduce';
  const browser = await engine.launch();
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`)); });
  await page.goto(url);
  const meta = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content').catch(() => null);
  check(`${label}: production CSP is in force`, !!meta && meta.includes("script-src 'self'") && !meta.includes('unsafe'), meta ? 'meta CSP present' : 'missing');
  await makeWorld(page);
  const skip = page.getByText('Skip');
  if (await skip.count()) await skip.click();
  // round 10: an honest count, wandering bands are tribes, not nations
  const hud0 = (await page.locator('.world-card').innerText()).replace(/\n/g, ' | ');
  // a band may already have settled in the first months, so a nation is fine; most peoples still wander as tribes
  const m0 = hud0.match(/(\d+)\s+nations?/), t0 = hud0.match(/(\d+)\s+tribes?/);
  check(`${label}: HUD counts tribes at year 0`, !!t0 && Number(t0[1]) > Number(m0?.[1] ?? 0), hud0);
  const yearOf = async () => Number((await page.locator('.world-card .year').innerText()).replace(/\D/g, ''));
  const y0 = await yearOf();
  // the speed bar has five buttons (TopBar.tsx), so nth(5) is absent and the fallback picks the last, fastest one
  await page.locator('.playback button').nth(5).click().catch(() => page.locator('.playback button').last().click());
  await page.waitForTimeout(8000);
  const y1 = await yearOf();
  check(`${label}: time advances at max speed`, y1 > y0, `year ${y0} → ${y1}`);
  await page.locator('.playback button').first().click();
  // tool selection: open a category and pick the first tool
  await page.locator('.cat').first().click();
  const tool = page.locator('.tool, .tools button').first();
  if (await tool.count()) { await tool.click(); check(`${label}: tool selectable`, (await page.locator('[aria-pressed=true]').count()) > 0); }
  await page.keyboard.press('Escape').catch(() => {}); // cleanup: the sheet or power may already be closed, and no later check depends on it
  // layers + past borders
  await page.getByLabel('Map layers').click();
  await page.getByText('Past borders').click();
  check(`${label}: past-borders layer opens`, (await page.locator('.sheet').count()) > 0);
  await page.getByLabel('Close').first().click();
  // nations + flags
  await page.getByLabel('Nations').click();
  const flags = await page.locator('img.flag').count();
  check(`${label}: nations list renders flags`, flags > 0, `${flags} flags`);
  // nation overview: key figures, live aerial photo and postcard, album tab
  // the first nation with a settlement: the list also holds wandering tribes, which have no city to picture
  // (fix round 2: the most populous entry of a young world can be a tribe, and the check then had nothing to find)
  await firstNation(page).click();
  await page.waitForTimeout(800);
  const pics = await page.locator('.photo canvas').count();
  const tiles = await page.locator('.stat-tile').count();
  check(`${label}: nation overview shows key figures and city pictures`, pics >= 2 && tiles >= 6, `${tiles} figures, ${pics} pictures`);
  const aerialBlocks = Number(await page.locator('.photo canvas').first().getAttribute('data-blocks'));
  check(`${label}: aerial photo shows the close-up city blocks`, aerialBlocks > 0, `${aerialBlocks} blocks`);
  await page.getByRole('tab', { name: 'Album' }).click();
  await page.waitForTimeout(300);
  check(`${label}: album tab opens`, (await page.locator('.album, .sheet-body p.muted').count()) > 0);
  // round 10: the nation's tabs sit on one row you can swipe, arrow keys move between them (ARIA tabs),
  // Follow and Favourite live in the header, and the Feed tab shows its first post without scrolling
  const tabs = await page.evaluate(() => {
    const list = document.querySelector('aside.sheet .tabs[role=tablist]');
    const btns = [...list.querySelectorAll('[role=tab]')];
    return { rows: new Set(btns.map((b) => Math.round(b.getBoundingClientRect().top))).size, swipes: list.scrollWidth > list.clientWidth || btns.length <= 4 };
  });
  await page.getByRole('tab', { name: 'Album' }).focus();
  await page.keyboard.press('ArrowRight');
  const nextSel = await page.getByRole('tab', { name: 'History' }).getAttribute('aria-selected');
  const nextFocus = await page.evaluate(() => document.activeElement?.textContent);
  await page.keyboard.press('Home');
  const homeSel = await page.getByRole('tab', { name: 'Overview' }).getAttribute('aria-selected');
  const head = await page.evaluate(() => ['follow', 'favorite'].map((id) => {
    const b = document.querySelector(`aside.sheet .sheet-head [data-testid=${id}]`);
    const r = b?.getBoundingClientRect();
    return b ? !!b.getAttribute('aria-label') && r.width >= 44 && r.height >= 44 : false;
  }));
  check(`${label}: nation tabs on one row, arrow keys, header actions`, tabs.rows === 1 && tabs.swipes && nextSel === 'true' && /History/.test(nextFocus ?? '') && homeSel === 'true' && head.every(Boolean), JSON.stringify({ tabs, nextSel, nextFocus, homeSel, head }));
  await page.getByRole('tab', { name: 'Feed' }).click();
  await page.waitForTimeout(300);
  const firstPost = await page.evaluate(() => {
    const body = document.querySelector('aside.sheet .sheet-body').getBoundingClientRect();
    const post = document.querySelector('aside.sheet article.post')?.getBoundingClientRect();
    return post ? { visible: Math.round(Math.min(post.bottom, body.bottom) - post.top), height: Math.round(post.height), offset: Math.round(post.top - body.top) } : null;
  });
  check(`${label}: the Feed tab shows its first post`, !!firstPost && firstPost.visible >= Math.min(firstPost.height, 120), JSON.stringify(firstPost));
  await page.getByRole('tab', { name: 'Album' }).click();
  await page.getByLabel('Close').first().click();
  // news feed: posts in the medium of their time
  await page.getByLabel('News feed').click();
  await page.waitForTimeout(300);
  const posts = await page.locator('article.post').count();
  const medium = posts ? await page.locator('article.post').first().getAttribute('class') : '';
  check(`${label}: news feed shows posts`, posts > 0, `${posts} posts (${medium})`);
  // owner 2026-12-25 ("not too fast"): at the fastest speed an open feed keeps its posts while they are read, and new ones wait behind a button
  const speedNow = page.locator('.playback button[aria-pressed=true]'), speedWas = await speedNow.getAttribute('aria-label');
  await page.locator('.playback button').last().click();
  const chipWorld = page.locator('aside.sheet[aria-label="News feed"] .filters button').first(), readPosts = () => page.evaluate(() => [...document.querySelectorAll('article.post .post-text')].slice(0, 5).map((e) => e.textContent).join('|'));
  await chipWorld.click(); // the world's news, taken in now
  await page.waitForTimeout(200);
  const read0 = await readPosts();
  await page.waitForTimeout(6000);
  const read1 = await readPosts(), waiting = await page.locator('.feed-new').textContent({ timeout: 100 }).catch(() => 'none yet');
  check(`${label}: an open feed holds still at the fastest speed`, read0.length > 0 && read0 === read1, `new posts after 6 s: ${waiting}`);
  await page.getByLabel(speedWas, { exact: true }).click();
  // round 10: the whole sheet wears the medium, and the posts scroll as one list
  const sheetSel = 'aside.sheet[aria-label="News feed"]';
  const worn = await page.evaluate((sel) => {
    const sh = document.querySelector(sel);
    const frame = sh?.querySelector('.feed-frame');
    return { sheet: sh?.getAttribute('data-medium'), frame: frame?.getAttribute('data-medium'), bg: sh ? getComputedStyle(sh).backgroundColor : '' };
  }, sheetSel);
  check(`${label}: feed sheet wears its medium`, !!worn.sheet && worn.sheet === worn.frame && worn.bg !== 'rgb(20, 28, 48)', JSON.stringify(worn));
  const scrollers = await page.evaluate((sel) => [...document.querySelectorAll(`${sel} *`)].filter((e) => {
    const oy = getComputedStyle(e).overflowY;
    return (oy === 'auto' || oy === 'scroll') && e.scrollHeight > e.clientHeight + 1 && !e.classList.contains('sheet-body');
  }).map((e) => e.className), sheetSel);
  const body = page.locator(`${sheetSel} .sheet-body`);
  // a young world can have too few posts to fill the sheet (CI: 3 posts, 718/718): shorten it then, so it can scroll
  const sizes = () => body.evaluate((e) => `${e.scrollHeight}/${e.clientHeight}`);
  await body.evaluate((e) => { if (e.scrollHeight <= e.clientHeight + 1) e.style.maxHeight = '200px'; });
  const box = await body.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const st0 = await body.evaluate((e) => e.scrollTop);
  // mobile WebKit has no mouse wheel: the PageDown fallback below scrolls there
  if (!noWheel) { await page.mouse.wheel(0, 600); await page.waitForTimeout(300); }
  let st1 = await body.evaluate((e) => e.scrollTop);
  if (st1 === st0) { await body.focus(); await page.keyboard.press('PageDown'); await page.waitForTimeout(300); st1 = await body.evaluate((e) => e.scrollTop); }
  check(`${label}: feed scrolls as one list`, scrollers.length === 0 && st1 > st0, `inner scrollers: ${JSON.stringify(scrollers)}; scrollTop ${st0} → ${st1}; height ${await sizes()}`);
  if (posts >= 20) {
    await body.evaluate((e) => { e.scrollTop = e.scrollHeight; });
    await page.waitForTimeout(800);
    const more = await page.locator('article.post').count();
    const button = await page.locator(`${sheetSel} button`, { hasText: 'Older posts' }).count();
    check(`${label}: older posts load on scroll`, more > posts || button === 0, `${posts} → ${more}, older-posts button ${button ? 'still shown' : 'gone (no more)'}`);
  }
  const chip = page.locator(`${sheetSel} .filters button`).nth(1);
  if (await chip.count()) {
    await body.evaluate((e) => { e.scrollTop = 400; });
    await chip.click();
    await page.waitForTimeout(300);
    const after = await page.evaluate((sel) => ({ top: document.querySelector(`${sel} .sheet-body`).scrollTop, sheet: document.querySelector(sel).getAttribute('data-medium'), frame: document.querySelector(`${sel} .feed-frame`)?.getAttribute('data-medium') }), sheetSel);
    check(`${label}: switching whose news resets the scroll and the medium`, after.top === 0 && !!after.sheet && after.sheet === after.frame, JSON.stringify(after));
  }
  await page.getByLabel('Close').first().click();
  // close-up city: zoom into the capital; streets of the 32-px blocks must be on screen
  await page.getByLabel('Nations').click();
  await firstNation(page).click();
  await page.waitForTimeout(300);
  const showCap = page.getByText('Show capital');
  if (await showCap.count()) await showCap.first().click();
  await page.waitForTimeout(400);
  await page.getByLabel('Close').first().click().catch(() => {}); // cleanup: the sheet or power may already be closed, and no later check depends on it
  const vp = page.viewportSize();
  await page.mouse.move(vp.width / 2, vp.height / 2);
  await zoom(page, noWheel ? 16 : 30, -300);
  await page.waitForTimeout(1500);
  const cityChunks = Number(await page.locator('canvas.canvas:not(.gl)').getAttribute('data-city-chunks'));
  check(`${label}: close-up chunks drawn when zoomed in`, cityChunks > 0, `${cityChunks} close-up chunks on screen`);
  // round 9: up close, people are drawn at a readable size, and tapping one of the real people opens that person
  const peopleUp = Number(await page.locator('canvas.canvas:not(.gl)').getAttribute('data-people'));
  check(`${label}: zoomed in, people are drawn up close`, peopleUp > 0, `${peopleUp} people`);
  const spot = await personSpot(page);
  if (spot) {
    const [px, py] = spot.split(',').map(Number);
    await page.mouse.click(px, py);
    await page.waitForTimeout(400);
    const kind = await page.locator('aside.sheet').first().getAttribute('data-kind').catch(() => null);
    check(`${label}: tapping a person up close opens that person`, kind === 'person', `opened ${kind}`);
    await page.getByLabel('Close').first().click().catch(() => {}); // cleanup: the sheet or power may already be closed, and no later check depends on it
  } else check(`${label}: tapping a person up close opens that person`, false, 'no real person on screen');
  // round 7: the capital's inspector lists jobs, homes, and streets and traffic
  // open the capital from its nation's panel
  await page.getByLabel('Nations').click();
  await firstNation(page).click();
  await page.waitForTimeout(300);
  await page.locator('[data-testid=open-capital]').first().click();
  await page.waitForTimeout(400);
  const jobRows = await page.locator('[data-testid=jobs] .row').count();
  const trafficKv = await page.locator('[data-testid=traffic]').count();
  check(`${label}: settlement shows its jobs and its streets and traffic`, jobRows > 0 && trafficKv === 1, `${jobRows} job rows, traffic panel ${trafficKv}`);
  // round 9: follow the capital and make it a favourite
  await page.locator('[data-testid=follow]').first().click();
  const followed = await page.locator('[data-testid=follow]').first().getAttribute('aria-pressed');
  await page.locator('[data-testid=favorite]').first().click();
  const fav = await page.locator('[data-testid=favorite]').first().getAttribute('aria-pressed');
  check(`${label}: follow and favourite from the panel`, followed === 'true' && fav === 'true', `follow ${followed}, favourite ${fav}`);
  await page.locator('[data-testid=follow]').first().click();
  // round 7: interface motion follows the setting (200 ms sheet entrance; none under Reduce motion)
  const anim = await page.locator('.sheet').first().evaluate((el) => { const cs = getComputedStyle(el); return { name: cs.animationName, dur: cs.animationDuration }; }).catch(() => ({ name: '?', dur: '?' }));
  if (reduced) check(`${label}: sheets do not animate under Reduce motion`, anim.name === 'none' || anim.dur === '0s', `${anim.name} ${anim.dur}`);
  else check(`${label}: sheets open with the 200 ms entrance`, anim.name !== 'none' && anim.dur === '0.2s', `${anim.name} ${anim.dur}`);
  await page.getByLabel('Close').first().click().catch(() => {}); // cleanup: the sheet or power may already be closed, and no later check depends on it
  // round 7: a god power used through the real dock shows its effect where it lands, which moves and then ends
  // (under Reduce motion it is a still marker)
  await page.getByLabel('Disasters').click();
  await page.locator('.tool', { hasText: 'Earthquake' }).first().click();
  await page.waitForTimeout(300); // the hint moves up once the dock has grown
  // hints and messages lie over the map: a tap on them must reach it (Simple start: on the phone the hint swallowed the quake)
  const underHint = await page.evaluate(() => {
    const r = document.querySelector('.hint')?.getBoundingClientRect();
    return r ? document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2)?.className ?? '' : 'no hint';
  });
  check(`${label}: a tap on the hint reaches the map`, /\bcanvas\b/.test(underHint), `the tap lands on "${underHint}"`);
  await page.mouse.click(vp.width / 2, vp.height / 2 + 40);
  // let the map redraw what the quake destroyed (cached chunks repaint over a few frames), then sample the effect
  await page.waitForTimeout(700);
  const fxNow = (await page.locator('canvas.canvas:not(.gl)').getAttribute('data-fx')) ?? '';
  const named = (await page.locator('canvas.canvas:not(.gl)').getAttribute('data-dislabel')) ?? '';
  check(`${label}: a disaster says its name on the map`, named.split('|').includes('Earthquake'), `names "${named}"`);
  // movement is read from the renderer's hook (ring size and sprite frame of each effect drawn), not from a screen
  // clip: the world is random, so a fixed clip could miss the ring (CI #42 failed that way on the phone)
  const motionOf = async () => (await page.locator('canvas.canvas:not(.gl)').getAttribute('data-fx-motion')) ?? '';
  let changes = 0;
  let prev = await motionOf();
  // three looks; a loaded machine that plays it slowly gets more, up to 6 s (WebKit at two frames a second, 2026-12-26)
  for (let k = 0; k < (reduced ? 3 : 40) && (k < 3 || changes < 2); k++) {
    await page.waitForTimeout(150);
    const next = await motionOf();
    if (next && next !== prev) changes++; // its end is no movement
    prev = next;
  }
  // wait for its end, up to 10 s: a frame advances an effect 0.1 s at most, so a loaded machine plays it slowly (WebKit, 2026-12-23)
  let fxLater = fxNow;
  for (let k = 0; k < 50 && fxLater.includes('dis.quake'); k++) {
    await page.waitForTimeout(200);
    fxLater = (await page.locator('canvas.canvas:not(.gl)').getAttribute('data-fx')) ?? '';
  }
  check(`${label}: an earthquake shows its effect and ring, then it ends`, fxNow.includes('dis.quake') && !fxLater.includes('dis.quake'), `now "${fxNow}", later "${fxLater}"`);
  if (reduced) check(`${label}: under Reduce motion the effect is a still marker`, changes <= 1, `${changes} of 3 samples changed`);
  else check(`${label}: the effect animates`, changes >= 2, `${changes} samples changed (last: ${prev})`);
  await page.getByLabel('Stop using this power').click().catch(() => {}); // cleanup: the sheet or power may already be closed, and no later check depends on it
  await page.keyboard.press('Escape').catch(() => {}); // cleanup: the sheet or power may already be closed, and no later check depends on it
  // the Plague power, not a natural epidemic: the sim's epidemic events are covered by unit and audit tests, not this step
  await diseaseAndEruption(page, label, reduced);
  // the close-up chunk count on a 1920x1080 screen is checked in its own developed world (cachePressure); the cache capacity itself is unit-tested (tests/rendering/closeLayer.test.ts), not driven here
  await zoom(page, noWheel ? 16 : 30, 300);
  // save
  await page.getByLabel('Menu').click();
  const save = page.getByText(/^Save/).first();
  if (await save.count()) { await save.click(); await page.waitForTimeout(800); }
  const saved = await page.evaluate(() => new Promise((res) => { const r = indexedDB.open('epoch-saves'); r.onsuccess = () => { const db = r.result; res([...db.objectStoreNames].length); }; r.onerror = () => res(0); }));
  check(`${label}: IndexedDB save store exists`, saved > 0);
  // round 9: the load screen groups saves by device; this save started on this device
  await page.getByLabel('Close').first().click().catch(() => {}); // cleanup: the sheet or power may already be closed, and no later check depends on it
  const menu2 = page.getByLabel('Menu');
  if (await menu2.count()) {
    await menu2.click();
    const leave = page.getByText('Leave to title');
    if (await leave.count()) {
      await leave.click();
      await page.getByText(/^Load|Continue|Saved worlds/).first().click();
      await page.waitForTimeout(600);
      const groupTitle = await page.locator('.device-title').first().innerText().catch(() => ''); // a missing title fails the check below, which names what it found
      check(`${label}: saves are grouped by the device they started on`, groupTitle.startsWith('Started on this device'), groupTitle || 'no device group');
    }
  }
  const csp = await page.evaluate(() => window.__csp);
  check(`${label}: no CSP violations`, csp.length === 0, csp.slice(0, 3).join(' | '));
  const fonts = await page.evaluate(() => document.fonts.check('16px "Pixelify Sans"'));
  check(`${label}: self-hosted Pixelify Sans loaded`, fonts);
  check(`${label}: no console errors`, errors.length === 0, errors.slice(0, 3).join(' | '));
  // round 8: the interactive code guide loads and draws under the same CSP
  if (label === 'desktop') {
    const g = await ctx.newPage();
    const gErr = [];
    g.on('pageerror', (e) => gErr.push(String(e)));
    g.on('console', (m) => { if (m.type() === 'error') gErr.push(m.text()); });
    await g.goto(new URL('guide/', url).href);
    await g.waitForTimeout(800);
    const nodes = await g.locator('#mapsvg .node').count();
    const bars = await g.locator('#chart-unemp rect.after').count(); // round 10: bars are 'before' and 'after' (latest two rounds)
    check(`${label}: the code guide draws its map and charts with no errors`, nodes > 10 && bars >= 4 && gErr.length === 0, `${nodes} folders, ${bars} bars, ${gErr.length} errors ${gErr.slice(0, 2).join(' | ')}`);
    await g.close();
  }
  // dynamic security checks (authorized, local build only): an injected inline script must be blocked by the CSP
  const blocked = await page.evaluate(() => new Promise((res) => {
    const s = document.createElement('script');
    s.textContent = 'window.__pwned = 1';
    document.head.appendChild(s);
    setTimeout(() => res(window.__pwned === undefined && window.__csp.some((v) => v.startsWith('script-src'))), 200);
  }));
  check(`${label}: CSP blocks an injected inline script`, blocked);
  // clickjacking fallback: framed by another origin, the game refuses to run and offers its own tab
  const framer = await ctx.newPage();
  await framer.setContent(`<iframe src="${url}" style="width:800px;height:600px"></iframe>`);
  const frame = framer.frameLocator('iframe');
  // a timeout here is not a failure by itself: 'refused' below reads the frame and fails if it did not refuse
  await frame.getByText('Open EPOCH in a new tab').waitFor({ timeout: 15000 }).catch(() => {});
  const refused = (await frame.getByText('Open EPOCH in a new tab').count()) === 1 && (await frame.getByText('New world').count()) === 0;
  check(`${label}: refuses to run inside a cross-origin frame`, refused);
  await browser.close();
}

// round 10: the HUD card at 320 px with a long world name: no overlap with the speed controls, no sideways scroll,
// and the people/nation line is shown whole (it wraps, never cut off with an ellipsis)
async function narrow() {
  const browser = await engine.launch();
  const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(url);
  // the New World screen with every option open: nothing scrolls sideways, nothing is cut off, and touch targets are 44 px
  await chooseWorld(page, { name: 'The Exceedingly Long-Named World of Q' });
  const form = await page.evaluate(() => {
    const page = document.querySelector('.new-world'), right = page.getBoundingClientRect().right + 1;
    const out = [...page.querySelectorAll('button, input, select, p, summary')].filter((e) => !e.matches('.sr-only') && e.getBoundingClientRect().right > right).length;
    const small = [...page.querySelectorAll('button, summary, select, input[type=text]')].filter((e) => e.getBoundingClientRect().height < 43.5).map((e) => e.textContent?.trim() || e.id);
    return { sw: document.documentElement.scrollWidth, screen: page.parentElement.scrollWidth - page.parentElement.clientWidth, out, small };
  });
  check('narrow 320: the New World screen with all options open fits', form.sw <= 320 && form.screen <= 0 && form.out === 0 && form.small.length === 0, JSON.stringify(form));
  await page.goto(url);
  await makeWorld(page, { name: 'The Exceedingly Long-Named World of Q' });
  const skip = page.getByText('Skip');
  if (await skip.count()) await skip.click();
  const m = await page.evaluate(() => {
    const card = document.querySelector('.world-card').getBoundingClientRect();
    const play = document.querySelector('.playback').getBoundingClientRect();
    const overlap = !(card.right <= play.left || play.right <= card.left || card.bottom <= play.top || play.bottom <= card.top);
    const line = [...document.querySelectorAll('.world-card .era')].find((e) => /people/.test(e.textContent));
    return { overlap, sw: document.documentElement.scrollWidth, cut: line ? line.scrollWidth > line.clientWidth + 1 : true };
  });
  check('narrow 320: HUD card clear of the speed controls, whole, no sideways scroll', !m.overlap && m.sw <= 320 && !m.cut, JSON.stringify(m));
  await browser.close();
}

// round 10: Realistic is a grounded sandbox: empty at year 0, a hint to place the first humans, and only
// grounded tools (Peoples offers Humans alone; no Warfare, Technology or Laws categories)
async function realistic() {
  const browser = await engine.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(url);
  await makeWorld(page, { start: 'Realistic' });
  const skip = page.getByText('Skip');
  if (await skip.count()) await skip.click();
  const hud = await page.locator('.world-card').innerText();
  const note = await page.locator('.realism-note').innerText().catch(() => ''); // a missing note fails the check below (it is part of the expected text)
  const cats = await page.locator('.cat-row .cat').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  await page.getByLabel('Peoples').click();
  const people = await page.locator('.tool-row .tool span').allInnerTexts();
  check('realistic: empty at year 0 with a hint to place the first humans', /Year 0/.test(hud) && /No people yet/.test(hud) && /Humans/.test(note), `${hud.replace(/\n/g, ' | ')} / ${note}`);
  check('realistic: only grounded tools', JSON.stringify(people) === JSON.stringify(['Inspect', 'Humans']) && !cats.includes('Warfare') && !cats.includes('Technology') && !cats.includes('World laws'), `${cats.join(',')} / ${people.join(',')}`);
  // round 10 addendum: Realistic places only people and animals (no land tools, no disasters), every real species
  check('realistic: the dock offers only Peoples and Nature', JSON.stringify([...cats].sort()) === JSON.stringify(['Nature', 'Peoples']), cats.join(','));
  await page.getByLabel('Nature').click();
  const animals = await page.locator('.tool-row .tool span').allInnerTexts();
  check('realistic: every real animal can be placed (24), elephants and seals included', animals.length === 25 && animals.includes('Elephants') && animals.includes('Seals') && !animals.includes('Monster'), `${animals.length - 1} animals`);
  await page.getByLabel('Peoples').click();
  await dropHand(page, 'realistic');
  await browser.close();
  // the same drop under Reduce motion is one still frame
  const b2 = await engine.launch();
  const c2 = await b2.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const p2 = await c2.newPage();
  await p2.goto(url);
  await makeWorld(p2, { start: 'Realistic' });
  if (await p2.getByText('Skip').count()) await p2.getByText('Skip').click();
  await p2.getByLabel('Peoples').click();
  await dropHand(p2, 'realistic (Reduce motion)', true);
  await b2.close();
}

// New World (simple start): the picture of the real map, three starts, only the choices that apply, one time slider that
// ends at Atomic & Space, and a confirmation dialog before a start after Prehistoric. Then the scenario cards.
async function startScreen() {
  const browser = await engine.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url);
  // settings: the everyday choices first, the rest in a closed "Advanced"
  await page.getByRole('button', { name: 'Settings' }).click();
  const seen = async () => (await page.locator('.page label, .page [role=group]').evaluateAll((els) => els.filter((e) => e.checkVisibility()).map((e) => (e.getAttribute('aria-labelledby') ? document.getElementById(e.getAttribute('aria-labelledby')).textContent : e.textContent).trim())));
  const everyday = await seen();
  await page.getByText('Advanced').click();
  const more = (await seen()).filter((x) => !everyday.includes(x)).map((x) => x.replace(/Auto.*/, ''));
  check('settings: six everyday choices, four more under Advanced', everyday.length === 6 && JSON.stringify(more) === JSON.stringify(['Show frame rate', 'Graphics quality', 'Renderer', "This device's name on saves"]), `${everyday.join(', ')} / ${more.join(', ')}`);
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('button', { name: 'New world' }).click();
  const starts = page.getByTestId('starts');
  // the picture stands still: one map, and no newer one on its way
  const ready = () => page.waitForFunction(() => document.querySelector('[data-testid=world-pic]')?.getAttribute('aria-busy') === 'false' && document.querySelectorAll('.world-map canvas').length === 1);
  await ready();
  const drawn = () => page.evaluate(() => { const c = document.querySelector('.world-map canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; const seen = new Set(); for (let i = 0; i < d.length; i += 4) { const v = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]; h = (h * 31 + v) | 0; seen.add(v); } return { size: c.width, h, colours: seen.size }; });
  const pic1 = await drawn();
  check('new world: the picture shows a real map', pic1.size === 192 && pic1.colours > 20, JSON.stringify(pic1));
  const cards = await starts.getByRole('button').allInnerTexts();
  check('new world: exactly three starts (Realistic, God mode, Observer)', JSON.stringify(cards.map((c) => c.trim())) === JSON.stringify(['Realistic', 'God mode', 'Observer']), cards.join(', '));
  await page.getByText('More options').click();
  for (let k = 0; k < 6; k++) await page.getByRole('button', { name: 'Roll a new world' }).click();
  const seed = await page.locator('#wseed').inputValue();
  // not a failure by itself: the check below reports a picture that never became the last roll
  await page.waitForFunction((want) => { const c = document.querySelectorAll('.world-map canvas'); return c.length === 1 && JSON.parse(c[0].dataset.map).seed === want; }, seed).catch(() => {});
  const pic2 = await drawn(), shownSeed = await page.locator('.world-map canvas').last().getAttribute('data-map').then((m) => JSON.parse(m).seed);
  check('new world: after six fast rolls the picture is the last one', shownSeed === seed && pic2.h !== pic1.h, `picture ${shownSeed}, choices ${seed}`);
  const era = page.getByRole('slider', { name: 'Begin in' });
  await era.fill('10');
  const last = await page.locator('.era-now').innerText();
  check('new world: the time slider ends at Atomic & Space', last === 'Atomic & Space' && (await era.getAttribute('max')) === '10', last);
  await era.fill('1');
  const choices = () => page.locator('.more [role=group], .more label').evaluateAll((els) => els.map((e) => (e.getAttribute('aria-labelledby') ? document.getElementById(e.getAttribute('aria-labelledby')).textContent : e.textContent).trim()));
  await starts.getByRole('button', { name: 'Realistic' }).click();
  const real = await choices();
  await starts.getByRole('button', { name: 'God mode' }).click();
  const god = await choices();
  const only = god.filter((c) => !real.includes(c));
  check('new world: Realistic leaves out the choices that do not apply', JSON.stringify(only) === JSON.stringify(['Peoples', 'Progress', 'Fantasy peoples', 'Alien planet']) && real.every((c) => god.includes(c)), `only in God mode: ${only.join(', ')}`);
  const fantasy = page.getByRole('switch', { name: 'Fantasy peoples' }), alien = page.getByRole('switch', { name: 'Alien planet' }), collapse = page.getByRole('switch', { name: 'After a collapse' });
  for (const want of [true, false]) {
    if ((await fantasy.isChecked()) !== want) await fantasy.click();
    await alien.click();
    const during = (await alien.isChecked()) && (await fantasy.isChecked());
    await alien.click();
    check(`new world: Alien planet off gives back fantasy ${want ? 'on' : 'off'}`, during && !(await alien.isChecked()) && (await fantasy.isChecked()) === want);
  }
  await collapse.click();
  const after = await page.locator('.era-now').innerText();
  check('new world: a collapse needs a past (Prehistoric moves to the Bronze age)', after === 'Bronze & Early Urban' && (await era.getAttribute('min')) === '2', after);
  await collapse.click();
  await era.fill('1');
  // era 1: no dialog, the world starts at once, under the name on the picture
  await page.locator('#wname').fill('Picture Isle');
  await page.getByRole('button', { name: 'Create world' }).click();
  await page.waitForSelector('canvas.canvas:not(.gl)', { timeout: 30000 });
  const card = await page.locator('.world-card').innerText();
  check('new world: a Prehistoric start opens no dialog and keeps the name', (await page.getByRole('dialog', { name: /^Start in the/ }).count()) === 0 && /Picture Isle/.test(card), card.replace(/\n/g, ' | '));
  await page.goto(url);
  await page.getByRole('button', { name: 'New world' }).click();
  await starts.getByRole('button', { name: 'God mode' }).click();
  await era.fill('4');
  const create = page.getByRole('button', { name: 'Create world' });
  await create.click();
  const dlg = page.getByRole('dialog', { name: /^Start in the/ }); // the tutorial is a dialog too
  // not a failure by itself: 'shown' below reports a dialog that did not open
  await dlg.waitFor({ timeout: 3000 }).catch(() => {});
  const shown = await dlg.isVisible().catch(() => false);
  const named = shown ? await dlg.getAttribute('aria-labelledby').then((id) => page.locator(`#${id}`).innerText()).catch(() => '') : '';
  const first = await page.evaluate(() => document.activeElement?.textContent?.trim());
  for (let k = 0; k < 4; k++) await page.keyboard.press('Tab');
  const trapped = await page.evaluate(() => !!document.activeElement?.closest('[role=dialog], dialog'));
  check('new world: Create world at era 4 asks first (dialog, title, focus on Cancel, focus stays inside)', shown && /Iron & Classical/.test(named) && first === 'Cancel' && trapped, `shown ${shown}, title "${named}", focus "${first}", trapped ${trapped}`);
  // a native modal keeps focus inside by itself, so 'trapped' alone proves nothing: the component's own Tab handler must
  // run (it calls preventDefault; a synthetic Tab that the dialog does not handle is left unprevented)
  const ownTrap = await page.evaluate(() => { const ev = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }); document.querySelector('[data-testid=era-confirm]').dispatchEvent(ev); return ev.defaultPrevented; });
  check('new world: the era dialog runs its own Tab trap', ownTrap);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  const closed = (await dlg.count()) === 0 || !(await dlg.isVisible());
  const back = await page.evaluate(() => document.activeElement?.textContent?.trim());
  check('new world: Escape cancels: no world, focus back on Create world', closed && (await page.locator('canvas.canvas:not(.gl)').count()) === 0 && back === 'Create world', `closed ${closed}, focus "${back}"`);
  await create.click();
  await dlg.getByRole('button', { name: /^Start in Iron & Classical/ }).click();
  await page.waitForSelector('canvas.canvas:not(.gl)', { timeout: 30000 });
  const skip = page.getByText('Skip');
  if (await skip.count()) await skip.click();
  const hud = await page.locator('.world-card').innerText().catch(() => ''); // a missing HUD fails the check below (the regex does not match)
  check('new world: confirming starts the world in the Iron & Classical era', /Iron & Classical/.test(hud), hud.replace(/\n/g, ' | '));
  // scenario worlds: five cards with their goals; the chosen one starts at once, whatever its era
  await page.goto(url);
  await page.getByRole('button', { name: 'Scenario worlds' }).click();
  await ready();
  const scen = page.getByRole('group', { name: 'Choose a scenario' }).getByRole('button');
  const goals = await scen.evaluateAll((els) => els.map((e) => e.querySelectorAll('li').length));
  check('scenarios: five cards, each with a goal, and no time slider', goals.length === 5 && goals.every((n) => n > 0) && (await page.locator('#wera').count()) === 0, goals.join(', '));
  await scen.nth(1).click();
  await page.getByRole('button', { name: 'Create world' }).click();
  await page.waitForSelector('canvas.canvas:not(.gl)', { timeout: 30000 });
  const isl = await page.locator('.world-card').innerText();
  check('scenarios: Island Realms starts in its own era without a question', /Bronze & Early Urban/.test(isl), isl.replace(/\n/g, ' | '));
  check('new world: no page errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  await browser.close();
}

/**
 * Round 10 second addendum (Task 7): realistic disease and eruption visuals through the real dock. The camera is on
 * the capital (followed earlier). A plague there shows the sickness pall (not a skull) and the sick-town marker; the
 * pall ends, and once time runs the town recovers and the marker goes. An eruption nearby animates (5 samples);
 * under Reduce motion both are still.
 */
async function diseaseAndEruption(page, label, reduced) {
  // still: nothing drawn changes or appears between samples; an unrelated effect (a nation's banner) may end meanwhile
  const still = (xs) => xs.at(-1) !== '' && xs.every((x) => x.split(/[;|]/).every((part) => xs[0].split(/[;|]/).includes(part)));
  const canvas = page.locator('canvas.canvas:not(.gl)');
  const vp = page.viewportSize();
  const attr = async (n) => (await canvas.getAttribute(n)) ?? '';
  // the Disasters tools may still be open from the earthquake
  const openDisasters = async () => { if (!(await page.getByRole('toolbar', { name: 'Disasters' }).count())) await page.getByRole('button', { name: 'Disasters' }).click(); };
  await openDisasters();
  await page.locator('.tool', { hasText: 'Plague' }).first().click();
  await page.mouse.click(vp.width / 2, vp.height / 2);
  await page.waitForTimeout(400);
  const fx0 = await attr('data-fx');
  const sick0 = Number(await attr('data-sick'));
  const plagued = (await attr('data-sick-ids')).split(',').filter(Boolean);
  const pulses = [];
  for (let k = 0; k < 5; k++) { pulses.push(`${await attr('data-fx-motion')}|${await attr('data-sick-pulse')}`); await page.waitForTimeout(250); }
  // the pall's frame ('f<n>;' in data-fx-motion); the ring radius is not compared, it changes as the ring grows
  check(`${label}: a plague shows the sickness pall and the sick-town marker (no skull)`, fx0.includes('fx.pall') && !fx0.includes('fx.skull') && sick0 >= 1, `fx "${fx0}", sick towns ${sick0}`);
  if (reduced) check(`${label}: under Reduce motion the pall and the marker are still`, still(pulses), pulses.join(' / '));
  else check(`${label}: the pall drifts and the marker pulses`, new Set(pulses.map((x) => (x.split('|')[0].match(/f\d+;/g) ?? []).join())).size >= 2 && new Set(pulses.map((x) => x.split('|')[1])).size >= 2, pulses.join(' / '));
  // effect time is frame time capped at 0.1 s a frame (Game.tsx), so on slow frames the 3 s pall outlasts 3 s of wall time: poll
  let fx1 = await attr('data-fx');
  for (let k = 0; k < 60 && fx1.includes('fx.pall'); k++) { await page.waitForTimeout(250); fx1 = await attr('data-fx'); }
  check(`${label}: the pall ends`, !fx1.includes('fx.pall'), `later "${fx1}"`);
  await page.getByLabel('Stop using this power').click().catch(() => {}); // cleanup: the sheet or power may already be closed, and no later check depends on it
  await page.keyboard.press('Escape').catch(() => {}); // cleanup: the sheet or power may already be closed, and no later check depends on it
  // let time run until the town recovers (a divine plague lasts about a year)
  await page.getByLabel('Max', { exact: true }).click();
  // follow the plagued towns only (natural outbreaks elsewhere also show the marker), and wait in sim time, not
  // wall time (WebKit runs fewer ticks per second): fail only if a plagued town is never seen unmarked in 2 full sim
  // years. Max runs up to 10 years a second, so look every 50 ms (at 500 ms CI got one look), the year before the marker
  const simYear = async () => Number((await page.locator('.world-card .year').innerText()).replace(/\D/g, ''));
  const yStart = await simYear();
  let left = plagued, yNow = yStart;
  for (let k = 0; k < 2400 && left.length && yNow < yStart + 3; k++) {
    await page.waitForTimeout(50);
    yNow = await simYear();
    const now = (await attr('data-sick-ids')).split(',');
    left = left.filter((id) => now.includes(id));
  }
  await page.getByLabel('Paused', { exact: true }).click();
  check(`${label}: the sick-town marker goes when the town recovers`, plagued.length > 0 && left.length === 0, `plagued towns [${plagued}] still marked [${left}] (year ${yStart} → ${yNow})`);
  // an eruption a little way off: the ash column rises (sprite frames and ring change), or one still under Reduce motion
  await openDisasters();
  await page.locator('.tool', { hasText: 'Eruption' }).first().click();
  // a headline is a tall card: over the phone's map it took the tap and opened the feed (Simple start). The years at Max bring news
  check(`${label}: no headline lies over the map while a power is chosen`, (await page.locator('.ticker').count()) === 0);
  await page.mouse.click(vp.width / 2 - Math.min(120, vp.width / 4), vp.height / 2 + 30);
  await page.waitForTimeout(200);
  const fxE = await attr('data-fx');
  const samples = [];
  for (let k = 0; k < 50 && !/p(\d+|-2);/.test(await attr('data-fx-motion')); k++) await page.waitForTimeout(100); // until its first picture is painted
  for (let k = 0; k < (reduced ? 5 : 25) && (k < 5 || new Set(samples).size < 4); k++) { samples.push(await attr('data-fx-motion')); await page.waitForTimeout(300); }
  const frames = new Set(samples.map((x) => (x.match(/p(\d+);/) ?? [])[1]));
  check(`${label}: an eruption plays the ash column`, fxE.includes('dis.eruption'), `fx "${fxE}"`);
  if (reduced) check(`${label}: under Reduce motion the eruption is one still`, still(samples), samples.join(' / '));
  else check(`${label}: the eruption animates`, new Set(samples).size >= 4 && frames.size >= 2, samples.join(' / '));
  await page.getByLabel('Stop using this power').click().catch(() => {}); // cleanup: the sheet or power may already be closed, and no later check depends on it
  await page.keyboard.press('Escape').catch(() => {}); // cleanup: the sheet or power may already be closed, and no later check depends on it
}

/** The first entry in the Nations list that has a settlement (tribes, listed too, have none). */
const firstNation = (page) => page.locator('.sheet-body ul.list li button', { hasText: /\d+ settlements? ·/ }).first();

/**
 * Fix round 2: the close-up cache on a big screen, in its own world. A big screen just past the close-up threshold
 * wants many chunks; the layer must settle (nothing pending) and redraw nothing in 2 s.
 * It used to run in the prehistoric world of the main run, where the only close-up chunk is one small village and
 * the earthquake fired just before it can level that village (3 of 6 fresh worlds in a probe): then "0 drawn"
 * whatever the zoom. Here the world starts in era 6 (established towns, no disaster), the capital is centred, and the
 * zoom is reached by measurement (the renderer's data-tile-px hook), not by counting wheel steps.
 */
async function cachePressure() {
  const label = 'desktop';
  const browser = await engine.launch();
  const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  await page.goto(url);
  await makeWorld(page, { era: 6 });
  if (await page.getByText('Skip').count()) await page.getByText('Skip').click();
  await page.getByLabel('Paused', { exact: true }).click();
  // centre the capital: open it from its nation and follow it once
  await page.getByLabel('Nations').click();
  await firstNation(page).click();
  await page.waitForTimeout(300);
  await page.locator('[data-testid=open-capital]').first().click();
  await page.locator('[data-testid=follow]').first().click();
  await page.waitForTimeout(300);
  await page.locator('[data-testid=follow]').first().click();
  await page.getByLabel('Close').first().click().catch(() => {}); // cleanup: the sheet or power may already be closed, and no later check depends on it
  const canvas = page.locator('canvas.canvas:not(.gl)');
  const attr = async (n) => (await canvas.getAttribute(n)) ?? '';
  const tilePx = async () => Number(await attr('data-tile-px'));
  // after each wheel step, wait for a frame drawn at the new zoom (the hook changes), up to 1 s
  const nextFrame = async (prev) => { for (let t = 0; t < 50; t++) { const v = await tilePx(); if (v !== prev) return v; await page.waitForTimeout(20); } return tilePx(); };
  await page.mouse.move(960, 540);
  let px = await tilePx();
  for (let k = 0; k < 80 && px > 20; k++) { await page.mouse.wheel(0, 120); px = await nextFrame(px); }
  // in small steps to just past the close tier's enter (22 px per tile, tiers.ts CLOSE_ENTER; was 20 before round 11 Task 4)
  for (let k = 0; k < 120 && px <= 22.5; k++) { await page.mouse.wheel(0, -40); px = await nextFrame(px); }
  // settle: chunks drawn, nothing pending and no effect playing (up to 15 s)
  for (let t = 0; t < 60; t++) {
    if (Number(await attr('data-city-chunks')) > 0 && (await attr('data-city-pending')) === '0' && !(await attr('data-fx'))) break;
    await page.waitForTimeout(250);
  }
  const r0 = await canvas.getAttribute('data-city-redraws');
  await page.waitForTimeout(2000);
  const r1 = await canvas.getAttribute('data-city-redraws');
  const drawnBig = Number(await attr('data-city-chunks'));
  const pendingBig = await attr('data-city-pending');
  // settled: chunks drawn within the cap, nothing pending, and no chunk redrawn in 2 s of a still view
  // the 48-chunk cap is a floor now: the cache holds 1.5 times the visible chunks (closeLayer.ts capacityFor, unit-tested)
  check(`${label}: close-up settles on a 1920x1080 screen (no thrash)`, drawnBig > 0 && pendingBig === '0' && r0 !== null && r0 === r1, `${drawnBig} drawn, ${pendingBig} pending, redraws ${r0} -> ${r1}, at ${px} px per tile`);
  await browser.close();
}

/**
 * Round 11 Foundations, Task 4: the tiers do not flicker. Pinch a few wheel steps around the close threshold (about 20 px
 * per tile) and around the far threshold (2.6, where the band is 2.4 to 2.8): the tier changes at most once per crossing.
 * Then pan for 5 s at close zoom and sample data-unpainted every 250 ms: it stays 0. This is a regression guard (no chunk
 * was counted unpainted in this run), not evidence that every pixel is painted correctly; the counter is 0 by construction
 * while the overview fallback paints.
 */
async function tiersNoFlicker() {
  const browser = await engine.launch();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await page.goto(url);
  await makeWorld(page, { era: 6 });
  if (await page.getByText('Skip').count()) await page.getByText('Skip').click();
  await page.getByLabel('Paused', { exact: true }).click();
  const canvas = page.locator('canvas.canvas:not(.gl)');
  const attr = async (n) => (await canvas.getAttribute(n)) ?? '';
  const tilePx = async () => Number(await attr('data-tile-px'));
  // one wheel step of the zoom factor exp(-dy * 0.0015): dy = ln(px / goal) / 0.0015 lands the next frame on goal px per tile
  const zoomTo = async (goal) => {
    for (let k = 0; k < 200; k++) {
      const px = await tilePx();
      if (Math.abs(px - goal) < 0.02) return;
      await page.mouse.wheel(0, Math.round(Math.log(px / goal) / 0.0015));
      for (let t = 0; t < 50 && (await tilePx()) === px; t++) await page.waitForTimeout(20);
    }
  };
  const pinch = async (centre, amp, steps) => {
    const tiers = [await attr('data-tier')];
    for (let i = 0; i < steps; i++) {
      const px = await tilePx();
      const goal = centre + (i % 2 ? amp : -amp);
      await page.mouse.wheel(0, Math.round(Math.log(px / goal) / 0.0015));
      for (let t = 0; t < 50 && (await tilePx()) === px; t++) await page.waitForTimeout(20);
      tiers.push(await attr('data-tier'));
    }
    return tiers.slice(1).reduce((n, t, i) => n + (t !== tiers[i] ? 1 : 0), 0);
  };
  await page.mouse.move(640, 400);
  await zoomTo(20);
  const close = await pinch(20, 0.3, 10);
  check('tiers: a ±0.3 px pinch at 20 px per tile changes data-tier at most once', close <= 1, `${close} changes, tier ${await attr('data-tier')}`);
  await zoomTo(2.6);
  // inside the far band (2.4 to 2.8): the tier holds
  const inBand = await pinch(2.6, 0.15, 10);
  check('tiers: a ±0.15 px pinch at 2.6 (inside the 2.4–2.8 band) changes data-tier at most once', inBand <= 1, `${inBand} changes`);
  // ±0.3 spans 2.3 to 2.9, across both far edges: every step crosses one, so every step changes the tier once
  const across = await pinch(2.6, 0.3, 10);
  check('tiers: a ±0.3 px pinch at 2.6 changes data-tier once per crossing (10 steps, 10 crossings)', across === 10, `${across} changes`);
  await zoomTo(24);
  const x0 = 640, y0 = 400;
  const samples = [];
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  const t0 = Date.now();
  while (Date.now() - t0 < 5000) {
    const phase = (Date.now() - t0) / 400;
    await page.mouse.move(x0 + 180 * Math.sin(phase), y0 + 90 * Math.cos(phase));
    samples.push(await attr('data-unpainted'));
    await page.waitForTimeout(250);
  }
  await page.mouse.up();
  const unpainted = samples.filter((s) => s !== '0');
  check('tiers: no unpainted chunk while panning 5 s at close zoom', samples.length >= 15 && unpainted.length === 0, `${samples.length} samples, non-zero ${unpainted.length}`);
  await browser.close();
}

/**
 * Round 11 Foundations, Task 7: the close layer draws every tile at 32 px (closeLayer.ts). In a developed world at close
 * zoom: chunks are drawn and the centre pixels differ from the mid tier; resizing the window keeps every chunk painted;
 * loading a save at close zoom draws nothing from the world before it (the canvas differs) and keeps painting; and an
 * eruption at the centre (through the real dock, no cheat) rebakes that chunk within 1 s. Emulation on desktop Chromium
 * or WebKit, not device testing.
 */
async function closeLayerChecks() {
  const label = 'close';
  const browser = await engine.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(url);
  // the pixel checks below read the 2D canvas, which holds the whole picture only on the Canvas backend (WebKit's Auto
  // picks WebGL, where the ground is on the GL canvas beneath): this block pins the Renderer pref to Canvas
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByText('Advanced').click();
  await page.locator('#graphics-renderer').selectOption('canvas');
  await page.getByRole('button', { name: 'Back' }).click();
  const startWorld = async () => {
    await makeWorld(page, { era: 6 });
    if (await page.getByText('Skip').count()) await page.getByText('Skip').click();
    await page.getByLabel('Paused', { exact: true }).click();
  };
  await startWorld();
  const canvas = page.locator('canvas.canvas:not(.gl)');
  const attr = async (n) => (await canvas.getAttribute(n)) ?? '';
  const tilePx = async () => Number(await attr('data-tile-px'));
  const zoomTo = async (goal) => {
    for (let k = 0; k < 200; k++) {
      const px = await tilePx();
      if (Math.abs(px - goal) < 0.02) return;
      await page.mouse.wheel(0, Math.round(Math.log(px / goal) / 0.0015));
      for (let t = 0; t < 50 && (await tilePx()) === px; t++) await page.waitForTimeout(20);
    }
  };
  // the chunks settle (a few per frame, nearest the centre first): wait until none is pending
  const settle = async () => { for (let t = 0; t < 60; t++) { if (Number(await attr('data-city-chunks')) > 0 && (await attr('data-city-pending')) === '0') return; await page.waitForTimeout(200); } };
  // the centre 9×9 pixels of the canvas, as a string (equal strings: the same picture there)
  const centreBlock = () => page.evaluate(() => {
    const c = document.querySelector('canvas.canvas:not(.gl)');
    return Array.from(c.getContext('2d').getImageData(Math.floor(c.width / 2) - 4, Math.floor(c.height / 2) - 4, 9, 9).data).join(',');
  });
  const pageHash = () => page.evaluate(() => {
    const c = document.querySelector('canvas.canvas:not(.gl)');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let h = 2166136261;
    for (let i = 0; i < d.length; i += 4) h = Math.imul(h ^ (d[i] | (d[i + 1] << 8) | (d[i + 2] << 16)), 16777619);
    return h >>> 0;
  });
  const unpaintedSamples = async (ms) => { const out = []; const t0 = Date.now(); while (Date.now() - t0 < ms) { out.push(await attr('data-unpainted')); await page.waitForTimeout(250); } return out; };

  // A: close zoom over the world: chunks drawn, and the centre differs from the mid tier at the same spot
  await page.mouse.move(640, 400);
  await zoomTo(24);
  await settle();
  const chunksClose = Number(await attr('data-city-chunks'));
  const closeCentre = await centreBlock();
  await zoomTo(8);
  await page.waitForTimeout(400);
  const midCentre = await centreBlock();
  check(`${label}: close layer draws chunks at close zoom`, chunksClose > 0, `${chunksClose} chunks`);
  check(`${label}: the close centre pixels differ from the mid tier`, closeCentre !== midCentre);
  await zoomTo(24);
  await settle();

  // B: resize at close zoom (portrait, then back): every chunk stays painted for 2 s
  await page.setViewportSize({ width: 800, height: 1280 });
  await page.waitForTimeout(400);
  const resized = await unpaintedSamples(2000);
  await settle();
  check(`${label}: resizing at close zoom leaves no chunk unpainted (2 s)`, resized.every((s) => s === '0') && Number(await attr('data-city-chunks')) > 0, `${resized.length} samples, non-zero ${resized.filter((s) => s !== '0').length}`);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(300);
  await zoomTo(24);
  await settle();

  // C: save this world, open a second one at close zoom, then load the save: nothing of the second world is drawn
  await page.getByLabel('Menu').click();
  const saveBtn = page.getByRole('button', { name: 'Save world' });
  if (await saveBtn.count()) { await saveBtn.click(); await page.waitForTimeout(800); }
  await page.getByText('Leave to title').click();
  await startWorld();
  await page.mouse.move(640, 400);
  await zoomTo(24);
  await settle();
  const second = await pageHash();
  await page.getByLabel('Menu').click();
  await page.getByText('Leave to title').click();
  await page.getByText(/^Load|Continue|Saved worlds/).first().click();
  await page.locator('.device-group').getByRole('button', { name: 'Load' }).first().click();
  await page.waitForSelector('canvas.canvas:not(.gl)', { timeout: 60000 });
  await page.waitForTimeout(500);
  await page.mouse.move(640, 400);
  await zoomTo(24);
  await settle();
  const loadedSamples = await unpaintedSamples(2000);
  const loaded = await pageHash();
  check(`${label}: loading a save at close zoom draws nothing of the world before it`, loaded !== second, `hash ${second} → ${loaded}`);
  check(`${label}: after the load, every chunk stays painted (2 s)`, loadedSamples.every((s) => s === '0'), `non-zero ${loadedSamples.filter((s) => s !== '0').length} of ${loadedSamples.length}`);

  // D: an eruption at the centre through the dock: its chunk is baked again within 1 s
  const redrawsBefore = Number(await attr('data-city-redraws'));
  const pixelBefore = await centreBlock();
  if (!(await page.getByRole('toolbar', { name: 'Disasters' }).count())) await page.getByRole('button', { name: 'Disasters' }).click();
  await page.locator('.tool', { hasText: 'Eruption' }).first().click();
  await page.mouse.click(640, 400);
  let rebaked = false, changed = false;
  for (let t = 0; t < 10 && !(rebaked && changed); t++) {
    await page.waitForTimeout(100);
    if (Number(await attr('data-city-redraws')) > redrawsBefore) rebaked = true;
    if ((await centreBlock()) !== pixelBefore) changed = true;
  }
  check(`${label}: an eruption at close zoom rebakes its chunk within 1 s`, rebaked, `redraws ${redrawsBefore} → ${await attr('data-city-redraws')}`);
  check(`${label}: the centre pixels change after the eruption`, changed);
  await page.getByLabel('Stop using this power').click().catch(() => {});
  await browser.close();
}

/** Round 10 addendum: pick Humans, check the hover hand, then tap until dry land takes the band; the hand plays. */
async function dropHand(page, label, reduced = false) {
  // paused: a band walks up to a tile a second, and a slow runner tapped where it had been (CI 51677971354)
  await page.getByLabel('Paused', { exact: true }).click();
  await page.locator('.tool', { hasText: 'Humans' }).first().click();
  const vp = page.viewportSize();
  await page.mouse.move(vp.width / 2, vp.height / 2);
  await page.waitForTimeout(150);
  const hover = await page.locator('canvas.canvas:not(.gl)').getAttribute('data-hand');
  check(`${label}: an open hand hovers under the pointer while placing`, hover === 'on', String(hover));
  // god hand task 2: Inspect (no tool) keeps the open hand over the map; the keyboard switch (no pointer move) changes its pose at once
  await page.locator('.tool', { hasText: 'Inspect' }).first().focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  const afterKey = await page.locator('canvas.canvas:not(.gl)').getAttribute('data-hand');
  const afterPose = await page.locator('canvas.canvas:not(.gl)').getAttribute('data-hand-pose');
  check(`${label}: switching to Inspect by keyboard keeps the open hand`, afterKey === 'on' && afterPose === 'open', `${afterKey} ${afterPose}`);
  await page.locator('.tool', { hasText: 'Humans' }).first().click();
  await page.mouse.move(vp.width / 2 + 3, vp.height / 2 + 3);
  await page.waitForTimeout(150);
  const canvas = page.locator('canvas.canvas:not(.gl)');
  let fx = '';
  let at = null;
  outer: for (const fy of [0.5, 0.4, 0.6, 0.3, 0.7]) for (const fxp of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8]) {
    await page.mouse.click(vp.width * fxp, vp.height * fy);
    await page.waitForTimeout(80);
    fx = (await canvas.getAttribute('data-fx')) ?? '';
    if (fx.includes('fx.hand')) { at = [vp.width * fxp, vp.height * fy]; break outer; }
  }
  // several samples while the hand plays: a slow runner can skip frames between two samples (CI #83, WebKit)
  const samples = [];
  for (let k = 0; k < 5; k++) { samples.push((await canvas.getAttribute('data-fx-motion')) ?? ''); await page.waitForTimeout(120); }
  // wait for its end, up to 10 s: the hand plays 1.6 s, longer on a loaded machine (a frame advances an effect 0.1 s at most)
  let later = (await canvas.getAttribute('data-fx')) ?? '';
  for (let k = 0; k < 50 && later.includes('fx.hand'); k++) { await page.waitForTimeout(200); later = (await canvas.getAttribute('data-fx')) ?? ''; }
  const hud = await page.locator('.world-card').innerText();
  check(`${label}: dropping humans plays the hand, which then ends`, fx.includes('fx.hand') && !later.includes('fx.hand'), `now "${fx}", later "${later}"`);
  // judge the hand's own segment: the motion string joins every live effect (CI 4bf2e34: another effect's ring ended
  // mid-sampling while the hand stayed still), and a slow runner can sample after the hand has gone
  const shown = samples.map((x) => (x.match(/hand[^;]*/) ?? [])[0]).filter(Boolean);
  if (reduced) check(`${label}: the hand is one still frame`, shown.length > 0 && shown.every((x) => x === 'hand-still'), samples.join(' / '));
  else check(`${label}: the hand moves (descends, opens, lifts)`, new Set(shown).size >= 2 && shown.every((x) => /^hand\d/.test(x)), samples.join(' / '));
  check(`${label}: the dropped band is on the map (1 tribe)`, /1\s+tribe/.test(hud), hud.replace(/\n/g, ' | '));
  await page.getByLabel('Stop using this power').click().catch(() => {}); // cleanup: the sheet or power may already be closed, and no later check depends on it
  // god hand task 3: with no tool, a tap on the band selects it and the hand grabs it (sampled until it shows and ends)
  if (!at) return;
  // recorded in the page, change by change: under Reduce motion the still lasts 0.5 s, and a slow runner can sample too late (CI 51528394212)
  await canvas.evaluate((c) => {
    const seen = (window.__grabs = []);
    new MutationObserver(() => { const g = (c.dataset.fxMotion ?? '').match(/grab[^;]*/)?.[0] ?? ''; if (g !== (seen.at(-1) ?? '')) seen.push(g); }).observe(c, { attributes: true, attributeFilter: ['data-fx-motion'] });
  });
  await page.mouse.click(...at);
  await page.waitForFunction(() => window.__grabs.length > 1 && window.__grabs.at(-1) === '', null, { timeout: 10000 }).catch(() => {});
  const grabs = await page.evaluate(() => window.__grabs);
  const played = grabs.filter(Boolean);
  const looks = reduced ? played.every((x) => x === 'grab-still') : new Set(played).size >= 2;
  check(`${label}: selecting the band plays the grab${reduced ? ' as one still' : ''}, which then ends`, played.length > 0 && looks && grabs.at(-1) === '', grabs.join(' / '));
  await page.getByLabel('Close').first().click().catch(() => {});
}

/** Founders (round 11): the Humans picker is keyboard operable; two people placed by mouse join one band of 2.
 *  Controller ruling R4: the map has no keyboard path for placing on a tile, so the taps are mouse clicks. */
async function founders() {
  const browser = await engine.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(url);
  await makeWorld(page, { start: 'Realistic' });
  const skip = page.getByText('Skip');
  if (await skip.count()) await skip.click();
  await page.getByLabel('Paused', { exact: true }).click(); // a lone person can die within weeks (CI 51815917640)
  await page.getByLabel('Peoples').click();
  await page.locator('.tool', { hasText: 'Humans' }).first().click();
  const who = page.getByRole('group', { name: 'Who to place' });
  const [one, tribe] = [who.getByRole('button', { name: /^One person/ }), who.getByRole('button', { name: /^A tribe/ })];
  check('placing: two choices, one person first', (await who.locator('.place').count()) === 2 && (await one.getAttribute('aria-pressed')) === 'true');
  await one.focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  check('placing: the keyboard chooses the tribe', (await tribe.getAttribute('aria-pressed')) === 'true');
  await one.click();
  const vp = page.viewportSize();
  const hud = () => page.locator('.world-card').innerText();
  // the people count in the HUD ("No people yet" is 0); a tap counts only when that number changes
  const count = (t) => { const m = t.match(/(\d+)\s+people/); return m ? Number(m[1]) : 0; };
  const live = () => who.locator('[aria-live=polite]').innerText();
  check('placing: the line says what to do before the first tap', (await live()) === 'Tap dry land on the map', await live());
  // stop at the first tap that changes the count: at most one person per search (a lagging HUD must not add more)
  let at = null;
  outer: for (const fy of [0.5, 0.4, 0.6, 0.3, 0.7]) for (const fxp of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8]) {
    const before = count(await hud());
    await page.mouse.click(vp.width * fxp, vp.height * fy);
    await page.waitForTimeout(300);
    if (count(await hud()) !== before) { at = [vp.width * fxp, vp.height * fy]; break outer; }
  }
  const h1 = (await hud()).replace(/\n/g, ' | ');
  check('founders: one tap places exactly one person (1 people, 1 tribe)', at !== null && count(h1) === 1 && /\b1\s+tribe\b/.test(h1), h1);
  check('placing: the line says who came', / starts a new tribe$/.test(await live()), await live());
  // the second click lands on the same tile, within the join radius: it joins the band
  if (at) await page.mouse.click(at[0], at[1]);
  await page.waitForTimeout(300);
  const h2 = (await hud()).replace(/\n/g, ' | ');
  check('founders: the join tap adds exactly one person to the band (2 people, 1 tribe)', at !== null && count(h2) === 2 && /\b1\s+tribe\b/.test(h2), h2);
  check('placing: the line says that somebody joined', / joined the tribe$/.test(await live()), await live());
  await page.getByLabel('Stop using this power').click().catch(() => {});
  await browser.close();
}

/**
 * Round 11 WebGL phase 1 (Task 6): the ground, the close chunks and the overlay composite on a WebGL2 canvas under the 2D
 * one. Headless Chromium's WebGL2 is SwiftShader (software), so Auto picks Canvas there: the Renderer pref is set to WebGL
 * in Settings. An engine without WebGL2 falls back to Canvas, and the WebGL checks skip with a logged reason. Emulation,
 * not a device test.
 */
/** Waits until the camera stops moving: the follow lerp converges and holds. Read from data-camera (renderer.ts), 100 ms apart. */
/** "x,y,id" of a real person on screen, or ''. People walk, so for a moment nobody named may be in view (CI 51528394212): wait for one. */
async function personSpot(p) {
  await p.waitForFunction(() => document.querySelector('canvas.canvas:not(.gl)')?.dataset.personAt, null, { timeout: 15000 }).catch(() => {});
  return p.locator('canvas.canvas:not(.gl)').getAttribute('data-person-at');
}

async function untilCameraSettles(p) {
  const cam = p.locator('canvas.canvas:not(.gl)');
  let last = null;
  for (let k = 0; k < 100; k++) {
    await p.waitForTimeout(100);
    const now = await cam.getAttribute('data-camera');
    if (now !== null && now === last) return;
    last = now;
  }
  throw new Error('the camera did not settle on the capital');
}

/** The capital, centred as the soak does: open it from its nation, follow it, unfollow, close the sheet. Land, not open ocean. */
async function centreOnCapital(p) {
  await p.getByLabel('Nations').click();
  await firstNation(p).click();
  await p.waitForTimeout(300);
  await p.locator('[data-testid=open-capital]').first().click();
  await p.locator('[data-testid=follow]').first().click();
  await untilCameraSettles(p);
  await p.locator('[data-testid=follow]').first().click();
  await p.getByLabel('Close').first().click().catch(() => {});
  await p.waitForTimeout(300);
  await p.mouse.move(640, 400); // the wheel must land on the map, not on a panel the centring just closed
}

/**
 * Reduce motion on WebGL: the same expectation as run('reduced') on Canvas (people drawn up close, data-people > 0), with the
 * same world and zoom procedure. The people stand still under Reduce motion (not changed here).
 */
async function glReducedCheck() {
  const label = 'webgl (Reduce motion)';
  const browser = await engine.launch();
  try {
    await glReducedBody(browser, label);
  } finally {
    await browser.close();
  }
}

async function glReducedBody(browser, label) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  if (!(await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2')))) {
    console.log(`SKIP  ${label}: this engine has no WebGL2`);
    return;
  }
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByText('Advanced').click();
  await page.locator('#graphics-renderer').selectOption('webgl');
  await page.getByRole('button', { name: 'Back' }).click();
  // the same start as the GL checks (era 6, a settled world): the default Realistic start is empty at year 0
  await makeWorld(page, { era: 6 });
  if (await page.getByText('Skip').count()) await page.getByText('Skip').click();
  await page.getByLabel('Paused', { exact: true }).click();
  // the capital, centred (as the Canvas expectation needs people in view), then zoomed in with the wheel
  await centreOnCapital(page);
  const canvas = page.locator('canvas.canvas:not(.gl)');
  // zoom to close (24 px a tile), as the close checks do
  for (let k = 0; k < 60; k++) {
    const px = Number(await canvas.getAttribute('data-tile-px'));
    if (Math.abs(px - 24) < 0.02) break;
    await page.mouse.wheel(0, Math.round(Math.log(px / 24) / 0.0015));
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(1500);
  const renderer = await canvas.getAttribute('data-renderer');
  const people = Number(await canvas.getAttribute('data-people'));
  check(`${label}: zoomed in, people are drawn up close (data-people > 0, as on Canvas)`, renderer === 'webgl' && people > 0, `renderer ${renderer}, ${people} people`);
  check(`${label}: no console errors`, errors.length === 0, errors.slice(0, 3).join(' | '));
}

// Settings → Show frame rate: the readout names the draw p50, p95, the renderer drawing the frame, and the quality
async function frameReadoutCheck() {
  const label = 'frame readout';
  const browser = await engine.launch();
  try {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(url);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByText('Advanced').click();
    await page.getByLabel('Show frame rate').check();
    await page.getByRole('button', { name: 'Back' }).click();
    await makeWorld(page, { era: 6 });
    if (await page.getByText('Skip').count()) await page.getByText('Skip').click();
    await page.waitForFunction(() => /\S/.test(document.querySelector('.frame-readout')?.textContent ?? ''), null, { timeout: 15000 });
    const text = (await page.locator('.frame-readout').textContent()) ?? '';
    const shape = /^\d+\.\d fps · draw p50 \d+\.\d ms, p95 \d+\.\d ms · (WebGL|Canvas) · quality /;
    check(`${label}: the readout shows fps, draw p50 and p95, the renderer and the quality`, shape.test(text), text);
    const word = text.match(/ · (WebGL|Canvas) · /)?.[1].toLowerCase();
    // equal here because this check never loses the GL context (data-renderer is the selected backend, the readout is what draws)
    const hook = await page.locator('canvas.canvas:not(.gl)').getAttribute('data-renderer');
    check(`${label}: the renderer word agrees with data-renderer`, !!word && word === hook, `readout ${word}, data-renderer ${hook}`);
    check(`${label}: no console errors`, errors.length === 0, errors.slice(0, 3).join(' | '));
  } finally {
    await browser.close();
  }
}

async function glChecks() {
  const label = 'webgl';
  const browser = await engine.launch();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  // WebKit: Playwright's own screenshot injects a stylesheet the page CSP refuses (reproduced without the game). Only that
  // exact message is ignored, once per screenshot taken here; any other error counts.
  const SHOT_CSS = "Refused to apply a stylesheet because its hash, its nonce, or 'unsafe-inline' does not appear in the style-src directive of the Content Security Policy.";
  let screenshotStyleRefusals = 0;
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    if (process.env.BROWSER === 'webkit' && m.text() === SHOT_CSS && screenshotStyleRefusals > 0) { screenshotStyleRefusals--; return; }
    errors.push(m.text());
  });
  await page.goto(url);
  const setRenderer = async (v) => {
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByText('Advanced').click();
    await page.locator('#graphics-renderer').selectOption(v);
    await page.getByRole('button', { name: 'Back' }).click();
  };
  const startWorld = async () => {
    await makeWorld(page, { era: 6 });
    if (await page.getByText('Skip').count()) await page.getByText('Skip').click();
    await page.getByLabel('Paused', { exact: true }).click();
  };
  // Canvas first: a world at 12 px per tile, saved; then Settings switches to WebGL and the save loads
  await setRenderer('canvas');
  await startWorld();
  await centreOnCapital(page); // the picture checks read land, not open sea
  const canvas = page.locator('canvas.canvas:not(.gl)');
  const attr = async (n) => (await canvas.getAttribute(n)) ?? '';
  const tilePx = async () => Number(await attr('data-tile-px'));
  // one wheel step of the zoom factor exp(-dy * 0.0015) lands the next frame on goal px per tile (as in tiersNoFlicker)
  const zoomTo = async (goal) => {
    for (let k = 0; k < 60; k++) {
      const px = await tilePx();
      if (Math.abs(px - goal) < 0.02) return;
      await page.mouse.wheel(0, Math.round(Math.log(px / goal) / 0.0015));
      for (let t = 0; t < 50 && (await tilePx()) === px; t++) await page.waitForTimeout(20);
    }
  };
  const sampleUnpainted = async (ms) => { const out = []; const t0 = Date.now(); while (Date.now() - t0 < ms) { out.push(await attr('data-unpainted')); await page.waitForTimeout(200); } return out; };
  await page.mouse.move(640, 400);
  await zoomTo(12);
  const before = await tilePx();
  await page.getByLabel('Menu').click();
  const saveBtn = page.getByRole('button', { name: 'Save world' });
  if (await saveBtn.count()) { await saveBtn.click(); await page.waitForTimeout(800); }
  await page.getByText('Leave to title').click();
  await setRenderer('webgl');
  await page.getByText(/^Load|Continue|Saved worlds/).first().click();
  await page.locator('.device-group').getByRole('button', { name: 'Load' }).first().click();
  await page.waitForSelector('canvas.canvas:not(.gl)', { timeout: 60000 });
  await page.waitForTimeout(500);
  const after = await tilePx();
  check(`${label}: switching Renderer Canvas → WebGL in Settings keeps data-tilePx within 0.1`, Math.abs(after - before) <= 0.1, `${before} → ${after}`);
  const hasGL2 = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
  if (!hasGL2) {
    console.log(`SKIP  ${label}: this engine has no WebGL2, so the WebGL checks are skipped (the Canvas fallback is checked)`);
    check(`${label}: a WebGL pref without WebGL2 falls back to Canvas`, (await attr('data-renderer')) === 'canvas', await attr('data-renderer'));
  } else {
    check(`${label}: the WebGL backend draws the map (data-renderer webgl, one GL canvas)`, (await attr('data-renderer')) === 'webgl' && (await page.locator('canvas.canvas.gl').count()) === 1, await attr('data-renderer'));
    // the picture of the map (below the top HUD, above the dock), both canvases composited: a page screenshot, decoded in the page (a blob, so the
    // app's img-src CSP does not apply). Colours are counted at 4 bits a channel; hash is FNV over the pixels.
    const picture = async () => {
      if (process.env.BROWSER === 'webkit') screenshotStyleRefusals++;
      const png = await page.screenshot({ clip: { x: 0, y: 110, width: 1280, height: 520 } });
      return page.evaluate(async (b64) => {
        const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
        const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        const c = document.createElement('canvas');
        c.width = bmp.width; c.height = bmp.height;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(bmp, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        const seen = new Map();
        let h = 2166136261, sum = 0, sum2 = 0, n = 0;
        const grid = [];
        for (let i = 0; i < d.length; i += 4) {
          const p = i >> 2;
          if (((p % c.width) & 3) === 0 && (Math.floor(p / c.width) & 3) === 0) grid.push(Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]));
          const q = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4); seen.set(q, (seen.get(q) ?? 0) + 1);
          const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          sum += l; sum2 += l * l; n++;
          h = Math.imul(h ^ (d[i] | (d[i + 1] << 8) | (d[i + 2] << 16)), 16777619);
        }
        const mean = sum / n;
        let top = 0; for (const v of seen.values()) top = Math.max(top, v);
        return { colours: seen.size, top: top / n, sd: Math.sqrt(Math.max(0, sum2 / n - mean * mean)), hash: h >>> 0, grid };
      }, png.toString('base64'));
    };
    // far, mid and close: no chunk unpainted for 1 s, the GL canvas issued draw calls, and the picture is not blank
    for (const [name, goal] of [['far', 2.0], ['mid', 8], ['close', 24]]) {
      await centreOnCapital(page); // every tier is read on the capital (land), so a random world's open sea cannot decide it
      await zoomTo(goal);
      await page.waitForTimeout(400);
      const samples = await sampleUnpainted(1000);
      const calls = Number(await attr('data-gl-draw-calls'));
      check(`${label}: ${name} tier: no unpainted chunk on WebGL (1 s), GL draws`, samples.length >= 3 && samples.every((s) => s === '0') && calls > 0, `tier ${await attr('data-tier')}, ${samples.length} samples, ${calls} GL draw calls`);
      const pic = await picture();
      // a blank or black GL canvas shows one colour (the #0d1424 clear or black): at least 16 colours and some spread
      check(`${label}: ${name} tier: the WebGL picture is not blank (screenshot)`, pic.colours >= 16 && pic.top < 0.85 && pic.sd > 10, `${pic.colours} colours, top colour ${pic.top.toFixed(2)}, sd ${pic.sd.toFixed(1)}`);
      if (name === 'close') {
        // the sprite layers (animated, details, walkers, traffic, agents, armies, monsters) issue at most 16 draw calls at close
        // zoom, with people drawn. Draws are texture-page switches in draw order, so the count depends on world state
        // (4, 5 and 11 were seen; Task 10 ruling: the cap was 8, now 16). The total (chunks included) is recorded, not capped.
        const people = Number(await attr('data-people'));
        // a missing or non-numeric hook fails the check (Number('') is 0, which would pass the cap)
        const spriteRaw = await canvas.getAttribute('data-gl-sprite-draws');
        const spriteCalls = spriteRaw === null || spriteRaw.trim() === '' ? NaN : Number(spriteRaw);
        const closeCalls = Number(await attr('data-gl-draw-calls'));
        check(`${label}: close tier: people are drawn on WebGL and the sprite layers issue ≤ 16 draw calls`, people > 0 && Number.isFinite(spriteCalls) && spriteCalls <= 16, `${people} people, ${spriteCalls} sprite draw calls, ${closeCalls} GL draw calls in total`);
      }
    }
    // resize: the GL canvas follows the 2D canvas (the same backing size), and the map stays painted at the new size
    await page.setViewportSize({ width: 900, height: 700 });
    await page.waitForTimeout(800);
    const sizes = await page.evaluate(() => { const g = document.querySelector('canvas.gl'); const c = document.querySelector('canvas.canvas:not(.gl)'); return [g.width, g.height, c.width, c.height]; });
    const resizedSamples = await sampleUnpainted(600);
    check(`${label}: resizing the window keeps the GL canvas the size of the 2D canvas and the map painted`, sizes[0] === sizes[2] && sizes[1] === sizes[3] && resizedSamples.every((s) => s === '0'), `GL ${sizes[0]}x${sizes[1]}, 2D ${sizes[2]}x${sizes[3]}, ${resizedSamples.filter((s) => s !== '0').length} unpainted samples of ${resizedSamples.length}`);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForTimeout(800);
    // a branch timeline made in WebGL mode (Branch is a save that adds a slot, unlike Save world, which overwrites this
    // world's slot): the Load list gains a slot, and the newest slot's card has a drawn image. The slot image comes from the
    // WebGL renderer's thumbnail(), which builds it from the overview, not from the GL canvas.
    const openLoad = async () => {
      await page.getByLabel('Menu').click();
      await page.getByText('Leave to title').click();
      await page.getByText(/^Load|Continue|Saved worlds/).first().click();
      await page.locator('.device-group .slot').first().waitFor({ timeout: 30000 });
    };
    await openLoad();
    const slotsBefore = await page.locator('.device-group .slot').count();
    await page.locator('.device-group').getByRole('button', { name: 'Load' }).first().click(); // the newest save, on WebGL
    await page.waitForSelector('canvas.gl', { timeout: 60000 });
    await page.waitForTimeout(500);
    await page.getByLabel('Menu').click();
    await page.getByRole('button', { name: 'Branch timeline here' }).click();
    await page.getByRole('complementary', { name: 'Game menu' }).waitFor({ state: 'hidden' }); // the menu closes once the branch is saved
    await openLoad();
    const slotsAfter = await page.locator('.device-group .slot').count();
    const newest = page.locator('.device-group .slot').first();
    const thumb = (await newest.locator('img').getAttribute('src').catch(() => '')) ?? '';
    check(`${label}: a branch made in WebGL mode adds a slot whose card has a drawn image`, slotsAfter === slotsBefore + 1 && thumb.startsWith('data:image/png') && thumb.length > 2000, `slots ${slotsBefore} → ${slotsAfter}, newest thumbnail ${thumb.length} characters`);
    await page.locator('.device-group').getByRole('button', { name: 'Load' }).first().click(); // back on the WebGL map (the branch)
    await page.waitForSelector('canvas.gl', { timeout: 60000 });
    await page.waitForTimeout(500);
    // context loss: the 2D canvas carries the ground while lost (never blank), and the restore is handled within 1 s
    await page.evaluate(() => {
      // the frame stats publish about once a second (renderer.ts), and only values that changed are written: watch them all
      // (one value alone can stay the same for seconds)
      window.__statPublishes = 0;
      new MutationObserver(() => { window.__statPublishes++; }).observe(document.querySelector('canvas.canvas:not(.gl)'), { attributes: true, attributeFilter: ['data-frame-p50', 'data-frame-p95', 'data-frame-max', 'data-fps', 'data-pass-ms'] });
      const c = document.querySelector('canvas.gl');
      const g = c?.getContext('webgl2');
      window.__glRestored = 0;
      c?.addEventListener('webglcontextrestored', () => { window.__glRestored++; });
      // keep the extension object: getExtension returns null once the context is lost
      window.__glExt = g?.getExtension('WEBGL_lose_context') ?? null;
      window.__glExt?.loseContext();
    });
    const lostSamples = await sampleUnpainted(500);
    await page.evaluate(() => { window.__glExt?.restoreContext(); });
    const restoredSamples = await sampleUnpainted(1000);
    const restored = await page.evaluate(() => window.__glRestored);
    // a slow machine can take over 2 s between two publishes, so wait for one after the restore instead of counting in a fixed time
    const publishesAt = await page.evaluate(() => window.__statPublishes);
    const publishedAgain = await page.waitForFunction((n) => window.__statPublishes > n, publishesAt, { timeout: 5000 }).then(() => true, () => false);
    check(`${label}: a lost WebGL context keeps the map painted, and the restore is handled within 1 s`, restored === 1 && [...lostSamples, ...restoredSamples].every((s) => s === '0'), `restored ${restored}, ${lostSamples.length + restoredSamples.length} samples`);
    check(`${label}: the frame stats publish again within 5 s of a restored WebGL context`, publishedAgain, `${publishesAt} publishes during the loss and the restore`);
    // the GL canvas alone: every element is hidden except the GL canvas, over the page background. A <style> element would be
    // refused by the app's style-src 'self', so each element gets an inline visibility (CSSOM, allowed) and the old values return in finally
    const glOnlyPicture = async () => {
      await page.evaluate(() => {
        window.__glOnlySaved = [...document.querySelectorAll('body *')].map((el) => {
          const saved = [el, el.style.getPropertyValue('visibility'), el.style.getPropertyPriority('visibility')];
          el.style.setProperty('visibility', el.matches('canvas.gl') ? 'visible' : 'hidden', 'important');
          return saved;
        });
      });
      try { return await picture(); } finally {
        await page.evaluate(() => { for (const [el, v, p] of window.__glOnlySaved) el.style.setProperty('visibility', v, p); window.__glOnlySaved = null; });
      }
    };
    // the sim clock as the DOM shows it, for the Branch check: is the sim paused, and at which year and month
    const clock = () => page.evaluate(() => ({ paused: document.querySelector('.playback button[aria-label="Paused"]')?.getAttribute('aria-pressed'), dial: document.querySelector('.world-card .dial')?.textContent }));
    // Leave→Load on WebGL: a second world is drawn, then the saved world is loaded at close zoom. Leave→Load remounts the canvas
    // and GL context, so this proves the loaded GL ground is drawn and differs from the previous world (it is not a stale-texture guard)
    await page.getByLabel('Menu').click();
    await page.getByText('Leave to title').click();
    await startWorld();
    await centreOnCapital(page);
    await zoomTo(24);
    await page.waitForTimeout(800);
    const second = await glOnlyPicture();
    await page.getByLabel('Menu').click();
    await page.getByText('Leave to title').click();
    await page.getByText(/^Load|Continue|Saved worlds/).first().click();
    await page.locator('.device-group').getByRole('button', { name: 'Load' }).first().click();
    await page.waitForSelector('canvas.canvas:not(.gl)', { timeout: 60000 });
    await page.waitForTimeout(500);
    await centreOnCapital(page);
    await zoomTo(24);
    await page.waitForTimeout(800);
    const loadedSamples = await sampleUnpainted(1500);
    const loaded = await glOnlyPicture();
    check(`${label}: WebGL: the loaded save's GL ground is drawn and differs from the previous world (screenshot)`, loaded.hash !== second.hash && loaded.colours >= 16, `hash ${second.hash} → ${loaded.hash}, ${loaded.colours} colours`);
    check(`${label}: WebGL: after the load, every chunk stays painted (1.5 s)`, loadedSamples.every((s) => s === '0'), `non-zero ${loadedSamples.filter((s) => s !== '0').length} of ${loadedSamples.length}`);
    // in-game Branch timeline: replaceSim builds a new Renderer, which resets the camera to the whole-world view, so two branches
    // are taken at the same default view and their GL ground must match. The sim is paused BEFORE each branch, so each copy is taken
    // at the same tick (paused before the copy, the new sim stays paused). Pausing after the toast let the sim run between the two
    // copies, which made the worlds differ. The clock (pause button and dial) is checked before each read.
    const branchOnce = async () => {
      await page.getByLabel('Paused', { exact: true }).click();
      await page.waitForTimeout(300);
      await page.getByLabel('Menu').click();
      await page.getByRole('button', { name: 'Branch timeline here' }).click();
      const toastText = page.getByText('You are now in an alternate timeline');
      await toastText.waitFor({ timeout: 15000 });
      await toastText.waitFor({ state: 'hidden', timeout: 10000 });
      await page.waitForTimeout(800);
      const at = await clock();
      return { ...(await glOnlyPicture()), at };
    };
    const branchA = await branchOnce();
    const branchB = await branchOnce();
    // cells are 4x4 pixel luminance samples; at most 5 % may differ (a stale or blank ground would differ far more)
    const diffCells = branchA.grid.filter((v, k) => Math.abs(v - branchB.grid[k]) > 16).length;
    const diffFrac = diffCells / branchA.grid.length;
    const sameClock = branchA.at.paused === 'true' && branchB.at.paused === 'true' && branchA.at.dial === branchB.at.dial;
    check(`${label}: WebGL: Branch timeline repaints the GL ground (screenshot, two paused branches at the default view, ≤ 5 % of cells differ)`, sameClock && branchA.colours >= 16 && branchB.colours >= 16 && diffFrac <= 0.05, `${(diffFrac * 100).toFixed(2)} % of cells differ (${diffCells} of ${branchA.grid.length}), colours ${branchA.colours} / ${branchB.colours}, clock ${JSON.stringify(branchA.at)} / ${JSON.stringify(branchB.at)}, hash ${branchA.hash} → ${branchB.hash}`);
  }
  // tap parity: input is sim-side, so a tap on data-person-at must open that person under Canvas and under WebGL.
  // The same save is loaded twice; the camera is carried over the Settings round trip (the backend changes), so both taps see one view
  if (!hasGL2) console.log(`SKIP  ${label}: tap parity needs WebGL2`);
  else {
    const tapTarget = async () => {
      const spot = await personSpot(page);
      if (!spot) return { spot, kind: null, id: null, people: await attr('data-people'), tile: await attr('data-tile-px'), tier: await attr('data-tier') };
      const [px, py, who] = spot.split(',').map(Number);
      await page.mouse.click(px, py);
      await page.waitForTimeout(400);
      const sheet = page.locator('aside.sheet').first();
      const kind = await sheet.getAttribute('data-kind').catch(() => null);
      const id = await sheet.getAttribute('data-id').catch(() => null);
      await page.getByLabel('Close').first().click().catch(() => {});
      await page.waitForTimeout(300);
      return { spot, kind, id, opened: kind === 'person' && Number(id) === who, people: await attr('data-people'), tile: await attr('data-tile-px') };
    };
    await page.getByLabel('Menu').click();
    await page.getByText('Leave to title').click();
    await setRenderer('canvas');
    await startWorld();
    await centreOnCapital(page);
    await zoomTo(24);
    await page.waitForTimeout(500);
    await page.getByLabel('Menu').click();
    const saveNow = page.getByRole('button', { name: 'Save world' });
    if (await saveNow.count()) { await saveNow.click(); await page.waitForTimeout(800); }
    await page.getByText('Leave to title').click();
    await page.getByText(/^Load|Continue|Saved worlds/).first().click();
    await page.locator('.device-group').getByRole('button', { name: 'Load' }).first().click();
    await page.waitForSelector('canvas.canvas:not(.gl)', { timeout: 60000 });
    await page.waitForTimeout(500);
    await centreOnCapital(page);
    await zoomTo(24);
    await page.waitForTimeout(800);
    const tapCanvas = await tapTarget();
    await page.getByLabel('Menu').click();
    await page.getByText('Leave to title').click();
    await setRenderer('webgl');
    await page.getByText(/^Load|Continue|Saved worlds/).first().click();
    await page.locator('.device-group').getByRole('button', { name: 'Load' }).first().click();
    await page.waitForSelector('canvas.canvas:not(.gl)', { timeout: 60000 });
    await page.waitForTimeout(800);
    const tapGL = await tapTarget();
    check(`${label}: tap parity: a tap on a person opens that person under Canvas and WebGL`, tapCanvas.opened && tapGL.opened, `Canvas ${JSON.stringify(tapCanvas)}, WebGL ${JSON.stringify(tapGL)}`);
  }
  check(`${label}: no console errors`, errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
}

// ONLY=<section>[,<section>] runs part of the suite (sections share nothing, so parts can run side by side)
const sections = {
  start: startScreen,
  realistic,
  founders,
  narrow,
  phone: () => run('phone', { ...devices['iPhone 13'] }),
  desktop: () => run('desktop', { viewport: { width: 1280, height: 800 } }),
  cache: cachePressure,
  close: closeLayerChecks,
  tiers: tiersNoFlicker,
  gl: async () => { await glChecks(); await glReducedCheck(); },
  readout: frameReadoutCheck,
  reduced: () => run('reduced', { viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' }),
};
const only = process.env.ONLY ? process.env.ONLY.split(',') : Object.keys(sections);
for (const name of only) {
  if (!sections[name]) throw new Error(`ONLY: no section "${name}" (have ${Object.keys(sections).join(', ')})`);
  await sections[name]();
}
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
