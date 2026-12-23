// God hand evidence shots (2026-12-23; replaces the round-10 drop capture). A fake clock steps the game, so the strips hold
// exact animation frames. One grown capital, paused; sand, sea and snow are painted beside it with the game's own brushes.
//   npm run build && npx vite preview --port 4197
//   URL=http://localhost:4197/ node tools/hand-capture.mjs            (writes docs/images/art/hand/ingame-*.png)
// Env: OUT=<folder>, TAG=<file prefix, default ingame>.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { openPage, URL_BASE, tilePx } from '../benchmarks/lib/session.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const OUT = process.env.OUT ?? 'docs/images/art/hand';
const TAG = process.env.TAG ?? 'ingame';
mkdirSync(OUT, { recursive: true });
const FAKE_CLOCK = `(() => {
  let fake = 1000, nextId = 1;
  const queue = new Map();
  performance.now = () => fake;
  window.requestAnimationFrame = (cb) => { const id = nextId++; queue.set(id, cb); return id; };
  window.cancelAnimationFrame = (id) => { queue.delete(id); };
  window.__step = (n, ms) => { for (let i = 0; i < n; i++) { fake += ms; const due = [...queue.values()]; queue.clear(); for (const cb of due) cb(fake); } };
})();`;
const W = 210, H = 190; // one cell of a sheet, CSS px
const spots = { Grassland: [330, 200], Desert: [330, 460], Ocean: [950, 200], Snow: [950, 460] }; // painted at 12 px a tile

const browser = await chromium.launch();
async function world(reducedMotion) {
  const { context, page, errors } = await openPage(browser, { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion });
  await context.addInitScript(FAKE_CLOCK);
  const step = (n = 1, ms = 1000 / 60) => page.evaluate(([n, ms]) => window.__step(n, ms), [n, ms]);
  const attr = (n) => page.locator('canvas.canvas:not(.gl)').getAttribute(n);
  await page.goto(URL_BASE);
  await page.getByText('New world').first().click();
  await page.getByRole('slider', { name: 'Start in era' }).fill('3');
  await page.locator('#wseed').fill('city-blocks');
  await page.getByRole('button', { name: 'Medium', exact: true }).click();
  await page.getByText('Create world').click();
  await page.getByRole('dialog', { name: /^Start in the/ }).getByRole('button', { name: /^Start in / }).click();
  await page.waitForSelector('canvas.canvas', { timeout: 60000 });
  const skip = page.getByText('Skip');
  if (await skip.count()) await skip.click();
  await page.locator('.playback button').last().click(); // Fast
  const year = async () => Number((await page.locator('.year').first().textContent()).replace(/\D+/g, ''));
  for (let k = 0; k < 2000 && (await year()) < 20; k++) await step(60);
  await page.locator('.playback button').first().click(); // pause
  await step(2);
  await page.getByLabel('Nations').click(); await step(2);
  await page.locator('.sheet-body ul.list li button').first().click(); await step(2);
  await page.getByText('Show capital').click(); await step(2);
  await page.getByLabel('Close').first().click(); await step(2);
  const zoomTo = async (px, x = 640, y = 330) => {
    await page.mouse.move(x, y);
    for (let k = 0; k < 80; k++) {
      const tp = await tilePx(page);
      if (Math.abs(tp - px) / px < 0.02) break;
      await page.mouse.wheel(0, Math.round(Math.log(tp / px) / 0.0015));
      await step(2);
    }
    await step(10);
  };
  /** Picks a tool by its label ('Inspect' for none) with the dock, and closes nothing else. */
  const pick = async (cat, label) => {
    const b = page.getByRole('navigation', { name: 'Power categories' }).getByLabel(cat, { exact: true });
    if ((await b.getAttribute('aria-pressed')) !== 'true') await b.click();
    await step(1);
    const t = page.locator('.tool', { has: page.getByText(label, { exact: true }) }).first();
    if ((await t.getAttribute('aria-pressed')) !== 'true') await t.click();
    await step(1);
  };
  /** The canvas around a point as a data URL (the DOM and the OS cursor are not in it). */
  const cell = (x, y) => page.evaluate(([x, y, w, h]) => {
    const c = document.querySelector('canvas.canvas:not(.gl)');
    const o = document.createElement('canvas'); o.width = w; o.height = h;
    o.getContext('2d').drawImage(c, Math.round(x - w / 2), Math.round(y - h * 0.62), w, h, 0, 0, w, h);
    return o.toDataURL();
  }, [x, y, W, H]);
  /** Lays rows of [caption, dataURL] cells out on one sheet and writes it. */
  const sheet = async (name, rows) => {
    const png = await page.evaluate(async ([rows, w, h]) => {
      const cols = Math.max(...rows.map((r) => r.length)), cap = 18;
      const o = document.createElement('canvas'); o.width = cols * (w + 4); o.height = rows.length * (h + cap + 4);
      const g = o.getContext('2d'); g.fillStyle = '#141c30'; g.fillRect(0, 0, o.width, o.height); g.font = '12px monospace';
      for (let r = 0; r < rows.length; r++) for (let c = 0; c < rows[r].length; c++) {
        const im = new Image(); im.src = rows[r][c][1]; await im.decode();
        g.drawImage(im, c * (w + 4), r * (h + cap + 4) + cap);
        g.fillStyle = '#ece2c8'; g.fillText(rows[r][c][0], c * (w + 4) + 3, r * (h + cap + 4) + 13);
      }
      return o.toDataURL();
    }, [rows, W, H]);
    const file = join(OUT, `${TAG}-${name}.png`);
    writeFileSync(file, Buffer.from(png.split(',')[1], 'base64'));
    console.log(file);
  };
  return { page, errors, step, attr, zoomTo, pick, cell, sheet };
}

/** Plays an fx after a click at (x, y): one cell every `every` ms until the fx is gone. */
async function strip(w, x, y, kind, every, max = 14) {
  await w.page.mouse.click(x, y);
  const out = [];
  for (let k = 0; k < max; k++) {
    await w.step(1, every);
    if (!((await w.attr('data-fx')) ?? '').includes(kind)) break;
    const m = ((await w.attr('data-fx-motion')) ?? '').match(/(?:hand|grab)[^;]*/);
    out.push([`${(k + 1) * every} ms ${m ? m[0] : ''}`, await w.cell(x, y)]);
  }
  return out;
}

/** Paints the ground patches around the capital at mid zoom; the capital itself is the city shot. */
async function paint(w) {
  await w.zoomTo(12);
  for (const [g, at] of Object.entries(spots)) {
    await w.pick('Terrain', g);
    await w.page.getByLabel('Brush size').fill('5');
    await w.step(1);
    await w.page.mouse.click(...at);
    await w.step(30);
  }
  await w.zoomTo(12);
}
const [w, r] = await Promise.all([world('no-preference'), world('reduce')]);
await Promise.all([paint(w), paint(r)]);
const POSES = [['open', 'Terrain', 'Inspect'], ['point', 'Disasters', 'Lightning'], ['palm', 'Terrain', 'Raise land']];
const hover = async (pts, name) => {
  const rows = [];
  for (const [pose, cat, tool] of POSES) {
    await w.pick(cat, tool);
    if (pose === 'palm') { await w.page.getByLabel('Brush size').fill('1'); await w.step(1); }
    const row = [];
    for (const [g, at] of pts) {
      await w.page.mouse.move(at[0] + 1, at[1]); await w.page.mouse.move(...at); await w.step(1);
      const drawn = await w.attr('data-hand-pose');
      if (drawn !== pose) throw new Error(`${tool} shows ${drawn}, not ${pose}`);
      row.push([`${pose} ${g}`, await w.cell(...at)]);
    }
    rows.push(row);
  }
  await w.sheet(name, rows);
};
await hover([...Object.entries(spots), ['city', [640, 400]]], 'hover-mid');
// close (24 px a tile): zoom about each patch in turn, so each fills its cell
const closeRows = [[], [], []];
for (const [g, at] of [...Object.entries(spots), ['city', [640, 400]]]) {
  await w.zoomTo(24, ...at);
  for (let i = 0; i < POSES.length; i++) {
    const [pose, cat, tool] = POSES[i];
    await w.pick(cat, tool);
    if (pose === 'palm') { await w.page.getByLabel('Brush size').fill('1'); await w.step(1); }
    await w.page.mouse.move(at[0] + 1, at[1]); await w.page.mouse.move(...at); await w.step(1);
    closeRows[i].push([`${pose} ${g}`, await w.cell(...at)]);
  }
  await w.zoomTo(12, ...at);
}
await w.sheet('hover-close', closeRows);

/** The drop, then the grab on who was dropped (24 px a tile) and on the town (12 px). */
async function actions(w, suffix, every) {
  const G = spots.Grassland;
  const kind = () => w.page.locator('aside.sheet').first().getAttribute('data-kind');
  await w.zoomTo(24, ...G);
  await w.pick('Peoples', 'Humans');
  await w.page.getByRole('button', { name: /^Band of about/ }).click(); await w.step(1);
  const drop = await strip(w, ...G, 'fx.hand', every);
  await w.step(40);
  await w.pick('Peoples', 'Inspect');
  const band = await strip(w, ...G, 'fx.grab', every); // up close this opens one of the band's people
  const bandKind = await kind();
  await w.page.getByLabel('Close').first().click().catch(() => {}); await w.step(2);
  await w.zoomTo(12, ...G);
  const town = await strip(w, 640, 400, 'fx.grab', every);
  const townKind = await kind();
  await w.page.getByLabel('Close').first().click().catch(() => {}); await w.step(2);
  if (!drop.length || !band.length || !town.length) throw new Error(`${suffix}: a strip is empty (drop ${drop.length}, band ${band.length}, town ${town.length})`);
  await w.sheet(`drop${suffix}`, [drop]);
  band[0][0] = `${bandKind}: ${band[0][0]}`; town[0][0] = `${townKind}: ${town[0][0]}`;
  await w.sheet(`grab${suffix}`, [band, town]);
  console.log(`${suffix || 'motion'}: drop ${drop.map((c) => c[0]).join(' | ')}`);
  console.log(`${suffix || 'motion'}: grab ${bandKind} ${band.map((c) => c[0]).join(' | ')}`);
  console.log(`${suffix || 'motion'}: grab ${townKind} ${town.map((c) => c[0]).join(' | ')}`);
}
await Promise.all([actions(w, '', 100), actions(r, '-reduced', 100)]);
for (const [n, x] of [['motion', w], ['reduced', r]]) if (x.errors.length) { console.log(`${n} page errors: ${x.errors.slice(0, 3).join(' | ')}`); process.exitCode = 1; }
await browser.close();
