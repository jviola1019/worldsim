// Pixel-identity shots for the renderer split (round 11 Foundations, Task 3).
//   node tools/render-shots.mjs before        -> docs/data/round11/perf/shots-before/*.png
//   node tools/render-shots.mjs after         -> docs/data/round11/perf/shots-after/*.png
// Prints one `zoom=<z> sha256=<hash>` line per zoom: the hash is of the canvas's raw RGBA pixels, not of the PNG bytes.
// A fixed world (seed `shots`, era 7, Medium), run to year 30 at Fast, then paused, centred on the first nation's capital.
// Determinism is made from the tool side only: a fake clock (performance.now and requestAnimationFrame) advances by
// exactly one 60 Hz frame per step, so every frame gets the same dt; Reduce motion comes from the browser context.
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { desktop } from '../benchmarks/lib/profiles.mjs';
import { openPage, URL_BASE, tilePx } from '../benchmarks/lib/session.mjs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const { chromium } = pw;

const label = process.argv[2];
if (!label) { console.error('usage: render-shots.mjs <before|after|label>'); process.exit(2); }
const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, '..', 'docs', 'data', 'round11', 'perf', `shots-${label}`);
mkdirSync(outDir, { recursive: true });

// FAR=1: a 640x400 viewport (the camera minimum comes from the fit at world creation), one far-tier shot at 2 px per tile
const FAR = process.env.FAR === '1';
// ZOOMS=8,23,40,96 overrides the list: a like-for-like comparison of two builds needs the same wheel path (Task 4)
const ZOOMS = FAR ? [2] : process.env.ZOOMS ? process.env.ZOOMS.split(',').map(Number) : [2, 8, 23, 40, 96];
const FRAME_MS = 1000 / 60;

// Runs before the game: a clock the tool moves. The game's loop reads performance.now() for dt, so dt is FRAME_MS per step.
const FAKE_CLOCK = `(() => {
  let fake = 1000;
  let nextId = 1;
  const queue = new Map();
  performance.now = () => fake;
  window.requestAnimationFrame = (cb) => { const id = nextId++; queue.set(id, cb); return id; };
  window.cancelAnimationFrame = (id) => { queue.delete(id); };
  window.__step = (n) => {
    for (let i = 0; i < n; i++) {
      fake += ${FRAME_MS};
      const due = [...queue.entries()];
      queue.clear();
      for (const [, cb] of due) cb(fake);
    }
    return fake;
  };
})();`;

const browser = await chromium.launch();
const { context, page, errors } = await openPage(browser, { ...desktop, ...(FAR ? { viewport: { width: 640, height: 400 } } : {}), reducedMotion: 'reduce' });
await context.addInitScript(FAKE_CLOCK);
const step = (n = 1) => page.evaluate((n) => window.__step(n), n);
const year = async () => Number((await page.locator('.year').first().textContent()).replace(/\D+/g, ''));

await page.goto(URL_BASE);
await page.getByText('New world').first().click();
await page.getByRole('slider', { name: 'Start in era' }).fill('7');
await page.locator('#wseed').fill('shots');
await page.getByRole('button', { name: 'Medium', exact: true }).click();
await page.getByText('Create world').click();
await page.getByRole('dialog', { name: /^Start in the/ }).getByRole('button', { name: /^Start in / }).click();
await page.waitForSelector('canvas.canvas', { timeout: 60000 });
const skip = page.getByText('Skip');
if (await skip.count()) await skip.click();
await page.locator('.playback button').last().click(); // Fast
for (let k = 0; k < 4000 && (await year()) < 30; k++) await step(60);
const y = await year();
if (y < 30) throw new Error(`world reached only year ${y}`);
await page.locator('.playback button').first().click(); // pause
await step(2);

// centre on the first nation's capital (the same clicks as tools/perf-closeup.mjs)
await page.getByLabel('Nations').click();
await step(2);
await page.locator('.sheet-body ul.list li button').first().click();
await step(2);
await page.getByText('Show capital').click();
await step(2);
await page.getByLabel('Close').first().click();
await step(2);

const vp = page.viewportSize();
await page.mouse.move(vp.width / 2, vp.height / 2);
// the small viewport: a dock covers the centre, so wheel over the first free point of the canvas
if (FAR) {
  const [fx, fy] = await page.evaluate(() => {
    for (let y = 40; y < innerHeight; y += 10) for (let x = 20; x < innerWidth; x += 10) if (document.elementFromPoint(x, y)?.tagName === 'CANVAS') return [x, y];
    return [innerWidth / 2, innerHeight / 2];
  });
  await page.mouse.move(fx, fy);
}
const lines = [];
const pixels = () => page.evaluate(() => {
  const c = document.querySelector("canvas.canvas");
  const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
  let s = "";
  for (let i = 0; i < d.length; i += 8192) s += String.fromCharCode(...d.subarray(i, i + 8192));
  return btoa(s);
});
for (const target of ZOOMS) {
  // wheel steps toward the target tile size (the same sequence every run), then one frame drawn at that zoom
  for (let k = 0; k < 80; k++) {
    const tp = await tilePx(page);
    if (Math.abs(tp - target) / target < 0.05) break;
    await page.mouse.wheel(0, tp < target ? -120 : 120);
    await step(2);
  }
  await step(2);
  const z = (await tilePx(page)).toFixed(1);
  const sha = createHash("sha256").update(Buffer.from(await pixels(), "base64")).digest("hex");
  const png = await page.evaluate(() => document.querySelector("canvas.canvas").toDataURL("image/png"));
  writeFileSync(join(outDir, `zoom-${z}.png`), Buffer.from(png.split(",")[1], "base64"));
  const line = `zoom=${z} sha256=${sha}`;
  lines.push(line);
  console.log(line);
}
writeFileSync(join(outDir, 'hashes.txt'), lines.join('\n') + '\n');
if (errors.length) console.log('page errors:', errors.join(' | '));
await browser.close();
