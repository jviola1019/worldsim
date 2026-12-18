// Palette before/after shots for the style pass, layer 1 (2026-12-16). One grown town per run, at the mid and close tiers,
// then a night overlay, a fire and an earthquake on the capital. The same seed and steps give the same town on both builds
// (render-only work does not touch the sim), so run once per build, each served on its own port:
//   LABEL=before URL=http://localhost:4198/ ERA=3 node tools/style-palette-shots.mjs
//   LABEL=after  URL=http://localhost:4197/ ERA=3 node tools/style-palette-shots.mjs
// Writes docs/images/art/style/<OUT>/<LABEL>-era<ERA>-<shot>.png (OUT=palette unless set) for shot = mid, close, night, fire, damaged, and
// prints one `shot=<name> tile=<px> sha256=<hash of the canvas RGBA> file=<path>` line per shot.
// The night shot is NOT a game feature: the game has no time-of-day tint yet (TINTS.night has no consumer). The tool
// composites TINTS.night over the canvas with the same alpha, so it shows what the tint does to this town.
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
if (!label || !era) { console.error('usage: LABEL=<before|after> ERA=<3|6|10> [SEED=city-blocks] URL=... node tools/style-palette-shots.mjs'); process.exit(2); }
const SEED = process.env.SEED ?? 'city-blocks';
const here = dirname(fileURLToPath(import.meta.url));
// OUT names the evidence folder (default palette; the civic slice uses OUT=shade-civic).
const OUT = process.env.OUT ?? 'palette';
const outDir = join(here, '..', 'docs', 'images', 'art', 'style', OUT);
mkdirSync(outDir, { recursive: true });
const FRAME_MS = 1000 / 60;
// night overlay: the TINTS.night entry (r, g, b, a) as the game would composite it
const NIGHT = [20, 30, 70, 0.4];

// Runs before the game: the clock the tool moves (dt is FRAME_MS per step), as in tools/city-block-shots.mjs.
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

const results = [];
const grab = async (shot) => {
  const tile = (await tilePx(page)).toFixed(1);
  const sha = await page.evaluate(async () => {
    const c = document.querySelector('canvas.canvas');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    const buf = await crypto.subtle.digest('SHA-256', d);
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  });
  const png = await page.evaluate(() => document.querySelector('canvas.canvas').toDataURL('image/png'));
  const file = join(outDir, `${label}-era${era}-${shot}.png`);
  writeFileSync(file, Buffer.from(png.split(',')[1], 'base64'));
  results.push(`shot=${shot} tile=${tile} sha256=${sha} file=${file}`);
  console.log(results.at(-1));
};
const nightPng = async () => {
  const [r, g, b, a] = NIGHT;
  const png = await page.evaluate(([r, g, b, a]) => {
    const c = document.querySelector('canvas.canvas');
    const o = document.createElement('canvas');
    o.width = c.width; o.height = c.height;
    const x = o.getContext('2d');
    x.drawImage(c, 0, 0);
    x.fillStyle = `rgba(${r},${g},${b},${a})`;
    x.fillRect(0, 0, o.width, o.height);
    return o.toDataURL('image/png');
  }, [r, g, b, a]);
  const file = join(outDir, `${label}-era${era}-night.png`);
  writeFileSync(file, Buffer.from(png.split(',')[1], 'base64'));
  results.push(`shot=night file=${file} (TINTS.night composited, not a game feature)`);
  console.log(results.at(-1));
};

await page.goto(URL_BASE);
await page.getByText('New world').first().click();
await page.getByRole('slider', { name: 'Start in era' }).fill(era);
await page.locator('#wseed').fill(SEED);
await page.getByRole('button', { name: 'Medium', exact: true }).click();
await page.getByText('Create world').click();
// starting after Prehistoric asks "Are you sure?" (round 10); era 1 has no such dialog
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

// centre on the first nation's capital (the same steps as city-block-shots.mjs)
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
const zoomTo = async (px) => {
  for (let k = 0; k < 80; k++) {
    const tp = await tilePx(page);
    if (Math.abs(tp - px) / px < 0.05) break;
    await page.mouse.wheel(0, tp < px ? -120 : 120);
    await step(2);
  }
  await step(2);
};

await zoomTo(8);
await grab('mid');
await zoomTo(24);
await grab('close');
await nightPng();

// fire: the Disasters category, then the Fire brush on the capital (the centre of the view)
await page.getByRole('button', { name: 'Disasters' }).first().click();
await page.locator('button.tool[title="Set the land ablaze."]').click();
await step(2);
await page.mouse.click(vp.width / 2, vp.height / 2);
await step(240);
await grab('fire');

// damage: an earthquake on the same spot
await page.locator('button.tool').filter({ hasText: 'Earthquake' }).first().click();
await step(2);
await page.mouse.click(vp.width / 2, vp.height / 2);
await step(240);
await grab('damaged');

const dataDir = join(here, '..', 'docs', 'data', 'round11', 'art', 'style', OUT);
mkdirSync(dataDir, { recursive: true });
writeFileSync(join(dataDir, `shots-${label}-era${era}.txt`), results.join('\n') + '\n');
console.log(`year=${y}`);
if (errors.length) console.log('page errors:', errors.join(' | '));
await browser.close();
