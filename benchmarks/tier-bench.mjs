// Frame-time bench per zoom tier (far, mid, close) on a Large (256²) world in era 10, Fast speed then normal.
// Presented frames are measured by in-page requestAnimationFrame deltas (independent of renderer code).
//   npm run build && npx vite preview --port 4196 --strictPort &   node benchmarks/tier-bench.mjs [desktop|phone] [--gpu] [--close-floor]
// --close-floor samples the close tier at the floor (~18.5 px per tile, the worst case: most chunks visible) instead of 40 px.
// --hand samples mid and close with the hover hand on and off in turn (3 pairs, one world): the pointer is on the map or on the HUD.
// --storm samples mid with a storm raging in the middle of the view and without one, in turn (3 pairs, one world).
// BENCH_QUALITY=low forces the Graphics quality Low (a stored pref, the same one the Settings select writes).
// BENCH_RENDERER=webgl|canvas forces the renderer pref and fails the run if another backend drew the frames.
// --gpu launches Chromium with the D3D11 ANGLE flags so the page uses the GPU. Without it, headless Chromium
// may draw with SwiftShader (software GL); the renderer line on stdout says which one ran.
// The phone profile is emulated (412×823, DPR 1.75, touch, CDP CPU ×4): label it that way, not "phone".
import os from 'node:os';
import { createRequire } from 'node:module';
import { desktop, phone } from './lib/profiles.mjs';
import { openPage, startWorld, zoomTo, tilePx, sampleRaf } from './lib/session.mjs';
const require = createRequire(import.meta.url);
const pw = require('playwright');
const { chromium } = pw;

const gpu = process.argv.includes('--gpu');
const closeFloor = process.argv.includes('--close-floor');
const handAB = process.argv.includes('--hand');
const stormAB = process.argv.includes('--storm');
const CLOSE_FLOOR_PX = 18.5; // close holds down to CLOSE_LEAVE (18, tiers.ts); the sample sits just above it
const profileName = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'desktop';
if (!['desktop', 'phone'].includes(profileName)) { console.error('usage: tier-bench.mjs [desktop|phone] [--gpu] [--close-floor] [--hand] [--storm]'); process.exit(2); }
const profile = profileName === 'phone' ? phone : desktop;
const MS = 10000;

/** nearest rank, the same as FrameStats in src/rendering/frameStats.ts */
function rank(sorted, p) {
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)] : 0;
}

const GPU_ARGS = ['--use-angle=d3d11', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'];
const browser = await chromium.launch(gpu ? { headless: true, args: GPU_ARGS } : {});
const { context, page, errors } = await openPage(browser, profile);
// Graphics quality for the run: BENCH_QUALITY=low|high|auto writes the stored pref (the one the Settings select sets) before load.
// BENCH_RENDERER=webgl|canvas writes the renderer pref the same way; the run then fails unless the selected backend matches.
// `selected` is data-renderer, set once at construction: it checks the launch choice, not per-frame backend changes
// (a mid-run context loss that falls back to Canvas is not detected here).
const quality = process.env.BENCH_QUALITY;
const rendererPref = process.env.BENCH_RENDERER;
if (rendererPref && !['webgl', 'canvas'].includes(rendererPref)) { console.error('BENCH_RENDERER must be webgl or canvas'); process.exit(2); }
const storedPrefs = { ...(quality ? { quality } : {}), ...(rendererPref ? { renderer: rendererPref } : {}) };
if (Object.keys(storedPrefs).length) await context.addInitScript((p) => localStorage.setItem('epoch-prefs', JSON.stringify(p)), storedPrefs);
await startWorld(page);
const drawn = await page.locator('canvas.canvas:not(.gl)').getAttribute('data-renderer');
console.error(`renderer requested=${rendererPref ?? 'default'} selected=${drawn}`);
if (rendererPref && drawn !== rendererPref) { console.error(`renderer mismatch: requested ${rendererPref}, selected ${drawn}`); await browser.close(); process.exit(1); }
// the GL renderer of a fresh WebGL context (not the game canvas): shows whether this browser has a GPU or SwiftShader
const renderer = await page.evaluate(() => {
  const g = document.createElement('canvas').getContext('webgl2');
  const ext = g?.getExtension('WEBGL_debug_renderer_info');
  return ext ? g.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'no WebGL';
});
console.error(`quality pref=${quality ?? 'default'} data-quality=${await page.evaluate(() => document.querySelector('canvas.canvas:not(.gl)')?.dataset.quality ?? 'none')}`);
const vp = page.viewportSize();
await page.mouse.move(vp.width / 2, vp.height / 2);

async function measure(tier) {
  await page.waitForTimeout(2000);
  console.error(`tier=${tier} data-tile-px=${await tilePx(page)}`); // diagnostics on stderr; stdout keeps the one-line format
  const deltas = (await sampleRaf(page, MS)).filter((d) => d < 1000); // a hidden-tab gap is not a frame (GAP_MS)
  const sorted = [...deltas].sort((a, b) => a - b);
  const p50 = rank(sorted, 50), p95 = rank(sorted, 95), max = sorted.at(-1) ?? 0;
  const fps = deltas.length / (MS / 1000);
  console.log(`tier=${tier} p50=${p50.toFixed(1)} p95=${p95.toFixed(1)} max=${max.toFixed(1)} fps=${fps.toFixed(1)} frames=${deltas.length}`);
  // renderer side at the end of the sample: work time p95 (renderer frame function, last 600 frames), chunk bake p95
  // (close only; the value sticks once set), the Auto guard's quality and the renderer's tier
  const hooks = await page.locator('canvas.canvas:not(.gl)').evaluate((c) => ({ work: c.dataset.frameP95, bake: c.dataset.bakeP95 ?? 'n/a', quality: c.dataset.quality, tier: c.dataset.tier }));
  console.log(`tier=${tier} work p95=${hooks.work} bake p95=${hooks.bake} quality=${hooks.quality} rendererTier=${hooks.tier}`);
  // per-pass work p95 (Task 12, the data-pass-ms hook), slowest first: the breakdown the cuts were ranked on
  const passMs = JSON.parse((await page.locator('canvas.canvas:not(.gl)').getAttribute('data-pass-ms')) || '{}');
  for (const [name, ms] of Object.entries(passMs).sort((x, y) => y[1] - x[1])) console.log(`tier=${tier} pass=${name} p95=${ms.toFixed(1)}`);
}

/** Zoom out to the close floor in small wheel steps (zoomAt factor exp(-deltaY * 0.0015)), so it lands on the target. */
async function zoomToFloor(target) {
  for (let k = 0; k < 40; k++) {
    const tp = await tilePx(page);
    if (tp <= target) break;
    await page.mouse.wheel(0, Math.min(120, Math.log(tp / target) / 0.0015));
    await page.waitForTimeout(60);
  }
  return tilePx(page);
}

/** The same tier with the hand on and off, 3 times each, alternating so drift hits both sides alike. */
async function measureHand(tier) {
  for (let k = 1; k <= 3; k++) for (const on of k % 2 ? [true, false] : [false, true]) {
    if (on) await page.mouse.move(vp.width / 2, vp.height / 2);
    else await page.locator('.world-card').first().hover();
    await page.waitForTimeout(200);
    const seen = await page.locator('canvas.canvas:not(.gl)').getAttribute('data-hand');
    if (seen !== (on ? 'on' : 'off')) throw new Error(`the hand is ${seen}, wanted ${on ? 'on' : 'off'}`);
    await measure(`${tier}-hand-${on ? 'on' : 'off'}-${k}`);
  }
}

/** The same tier with a storm in the middle of the view and without, 3 times each. A storm is cast again when its picture ends (6 s). */
async function measureStorm(tier) {
  await page.getByLabel('Disasters').click();
  await page.locator('.tool', { hasText: 'Storm' }).first().click();
  const cast = async () => { await page.mouse.click(vp.width / 2, vp.height / 2); await page.waitForTimeout(400); };
  for (let k = 1; k <= 3; k++) for (const on of k % 2 ? [true, false] : [false, true]) {
    await page.waitForTimeout(6500); // the last storm is over
    let raging = on;
    const storms = (async () => { while (raging) { await cast(); await page.waitForTimeout(5300); } })();
    if (on) { await page.waitForTimeout(1000); console.log(`effects: ${await page.locator('canvas.canvas:not(.gl)').getAttribute('data-fx')}`); }
    await measure(`${tier}-storm-${on ? 'on' : 'off'}-${k}`);
    raging = false;
    await storms;
  }
}

// far: zoom out fully
if (!handAB && !stormAB) {
  await zoomTo(page, 0, 'out', 60);
  await measure('far');
}

// mid: about 8 px per tile
await zoomTo(page, 8, 'in', 80);
const midPx = await tilePx(page);
if (midPx < 6 || midPx > 10) throw new Error(`mid tier missed: data-tile-px=${midPx}`);
await (stormAB ? measureStorm : handAB ? measureHand : measure)('mid');

// close: the capital, then zoom in past 40 px per tile
if (!stormAB) {
await page.getByLabel('Nations').click();
await page.waitForTimeout(300);
await page.locator('.sheet-body ul.list li button').first().click();
await page.waitForTimeout(300);
await page.getByText('Show capital').click();
await page.waitForTimeout(500);
await page.getByLabel('Close').first().click();
await page.mouse.move(vp.width / 2, vp.height / 2);
await zoomTo(page, 40, 'in', 80);
if (closeFloor) await zoomToFloor(CLOSE_FLOOR_PX);
const closePx = await tilePx(page);
if (closeFloor ? closePx < 18 || closePx > 19.5 : closePx < 40) throw new Error(`close tier missed: data-tile-px=${closePx}`);
await (handAB ? measureHand : measure)(closeFloor ? 'close-floor' : 'close');
}

const bake = await page.locator('canvas.canvas:not(.gl)').getAttribute('data-bake-p95'); // Task 7 hook; absent before it
const cpus = os.cpus();
console.log(`machine=${cpus[0].model} cores=${cpus.length}`);
console.log(`renderer=${renderer} launch=${gpu ? 'gpu (d3d11 flags)' : 'default'} requested=${rendererPref ?? 'default'} selected=${drawn}`);
if (bake !== null) console.log(`bake p95=${bake} ms`);
if (errors.length) console.log(`pageerrors=${errors.length} ${errors.slice(0, 3).join(' | ')}`);
console.log(`profile=${profileName} ${profileName === 'phone' ? 'emulated (412×823, ×4 CPU)' : 'emulated desktop 1920×1080'}`);
await context.close();
await browser.close();
process.exitCode = errors.length ? 1 : 0;
