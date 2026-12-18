// Close-zoom city shots for the varied city blocks evidence (round 11 art, city-blocks task).
// The same grown world on two builds: the sim is unchanged by render-only work, so the same seed, start era and
// years give the same city in both. Run once per build, with that build served on URL:
//   LABEL=before URL=http://localhost:4198/ ERA=3 node tools/city-block-shots.mjs
//   LABEL=after  URL=http://localhost:4197/ ERA=3 node tools/city-block-shots.mjs
// Writes docs/images/art/city-blocks/<LABEL>-era<ERA>-zoom<z>.png (the canvas at that tile size) and prints one line:
// `zoom=<z> sha256=<hash of the canvas RGBA>`. Steps follow tools/render-shots.mjs (a fake frame clock, Reduce motion,
// the world run to year 30 at Fast, paused, centred on the first nation's capital, then wheel-zoomed to the tile size).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { desktop } from '../benchmarks/lib/profiles.mjs';
import { openPage, URL_BASE, tilePx } from '../benchmarks/lib/session.mjs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const label = process.env.LABEL;
const era = process.env.ERA;
if (!label || !era) { console.error('usage: LABEL=<before|after> ERA=<3|6> [ZOOM=24] [SEED=city-blocks] URL=... node tools/city-block-shots.mjs'); process.exit(2); }
const ZOOM = Number(process.env.ZOOM ?? 24); // tile px: the close tier of benchmarks/gl-diff.mjs
const SEED = process.env.SEED ?? 'city-blocks';
const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, '..', 'docs', 'images', 'art', 'city-blocks');
mkdirSync(outDir, { recursive: true });
const FRAME_MS = 1000 / 60;

// Runs before the game: the clock the tool moves (dt is FRAME_MS per step).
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
const { context, page, errors } = await openPage(browser, { ...desktop, reducedMotion: 'reduce' });
await context.addInitScript(FAKE_CLOCK);
const step = (n = 1) => page.evaluate((n) => window.__step(n), n);
const year = async () => Number((await page.locator('.year').first().textContent()).replace(/\D+/g, ''));

await page.goto(URL_BASE);
await page.getByText('New world').first().click();
await page.getByRole('slider', { name: 'Start in era' }).fill(era);
await page.locator('#wseed').fill(SEED);
await page.getByRole('button', { name: 'Medium', exact: true }).click();
await page.getByText('Create world').click();
// The "Are you sure?" confirm only appears for starts after Prehistoric (ConfirmEra.tsx).
if (Number(era) > 1) await page.getByRole('dialog', { name: /^Start in the/ }).getByRole('button', { name: /^Start in / }).click();
await page.waitForSelector('canvas.canvas', { timeout: 60000 });
const skip = page.getByText('Skip');
if (await skip.count()) await skip.click();
await page.locator('.playback button').last().click(); // Fast
for (let k = 0; k < 4000 && (await year()) < 30; k++) await step(60);
const y = await year();
if (y < 30) throw new Error(`world reached only year ${y}`);
await page.locator('.playback button').first().click(); // pause
await step(2);

// centre on the first nation's capital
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
for (let k = 0; k < 80; k++) {
  const tp = await tilePx(page);
  if (Math.abs(tp - ZOOM) / ZOOM < 0.05) break;
  await page.mouse.wheel(0, tp < ZOOM ? -120 : 120);
  await step(2);
}
await step(2);
const z = (await tilePx(page)).toFixed(1);
const sha = await page.evaluate(async () => {
  const c = document.querySelector('canvas.canvas');
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  const buf = await crypto.subtle.digest('SHA-256', d);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
});
const png = await page.evaluate(() => document.querySelector('canvas.canvas').toDataURL('image/png'));
const file = join(outDir, `${label}-era${era}-zoom${z}.png`);
writeFileSync(file, Buffer.from(png.split(',')[1], 'base64'));
console.log(`zoom=${z} sha256=${sha} year=${y} file=${file}`);
if (errors.length) console.log('page errors:', errors.join(' | '));
await browser.close();
