// Frame-time bench per zoom tier (far, mid, close) on a Large (256²) world in era 10, Fast speed then normal.
// Presented frames are measured by in-page requestAnimationFrame deltas (independent of renderer code).
//   npm run build && npx vite preview --port 4196 --strictPort &   node benchmarks/tier-bench.mjs [desktop|phone]
// The phone profile is emulated (412×823, DPR 1.75, touch, CDP CPU ×4): label it that way, not "phone".
import os from 'node:os';
import { createRequire } from 'node:module';
import { desktop, phone } from './lib/profiles.mjs';
import { openPage, startWorld, zoomTo, tilePx, sampleRaf } from './lib/session.mjs';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const { chromium } = pw;

const profileName = process.argv[2] ?? 'desktop';
if (!['desktop', 'phone'].includes(profileName)) { console.error('usage: tier-bench.mjs [desktop|phone]'); process.exit(2); }
const profile = profileName === 'phone' ? phone : desktop;
const MS = 10000;

/** nearest rank, the same as FrameStats in src/rendering/frameStats.ts */
function rank(sorted, p) {
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)] : 0;
}

const browser = await chromium.launch();
const { context, page, errors } = await openPage(browser, profile);
await startWorld(page);
const vp = page.viewportSize();
await page.mouse.move(vp.width / 2, vp.height / 2);

async function measure(tier) {
  await page.waitForTimeout(2000);
  console.error(`tier=${tier} data-tilePx=${await tilePx(page)}`); // diagnostics on stderr; stdout keeps the one-line format
  const deltas = (await sampleRaf(page, MS)).filter((d) => d < 1000); // a hidden-tab gap is not a frame (GAP_MS)
  const sorted = [...deltas].sort((a, b) => a - b);
  const p50 = rank(sorted, 50), p95 = rank(sorted, 95), max = sorted.at(-1) ?? 0;
  const fps = deltas.length / (MS / 1000);
  console.log(`tier=${tier} p50=${p50.toFixed(1)} p95=${p95.toFixed(1)} max=${max.toFixed(1)} fps=${fps.toFixed(1)} frames=${deltas.length}`);
}

// far: zoom out fully
await zoomTo(page, 0, 'out', 60);
await measure('far');

// mid: about 8 px per tile
await zoomTo(page, 8, 'in', 80);
const midPx = await tilePx(page);
if (midPx < 6 || midPx > 10) throw new Error(`mid tier missed: data-tilePx=${midPx}`);
await measure('mid');

// close: the capital, then zoom in past 40 px per tile
await page.getByLabel('Nations').click();
await page.waitForTimeout(300);
await page.locator('.sheet-body ul.list li button').first().click();
await page.waitForTimeout(300);
await page.getByText('Show capital').click();
await page.waitForTimeout(500);
await page.getByLabel('Close').first().click();
await page.mouse.move(vp.width / 2, vp.height / 2);
await zoomTo(page, 40, 'in', 80);
const closePx = await tilePx(page);
if (closePx < 40) throw new Error(`close tier missed: data-tilePx=${closePx}`);
await measure('close');

const bake = await page.locator('canvas.canvas').getAttribute('data-bake-p95'); // Task 7 hook; absent before it
const cpus = os.cpus();
console.log(`machine=${cpus[0].model} cores=${cpus.length}`);
if (bake !== null) console.log(`bake p95=${bake} ms`);
if (errors.length) console.log(`pageerrors=${errors.length} ${errors.slice(0, 3).join(' | ')}`);
console.log(`profile=${profileName} ${profileName === 'phone' ? 'emulated (412×823, ×4 CPU)' : 'emulated desktop 1920×1080'}`);
await context.close();
await browser.close();
process.exitCode = errors.length ? 1 : 0;
