// Soak: a Large world in era 10 at Fast speed, the camera cycling far, mid, close (capital), then a
// pan 3 chunk-widths right and 3 down at close zoom, one step every 20 s. Heap is sampled every minute
// after a forced GC (HeapProfiler.collectGarbage, Runtime.getHeapUsage).
//   npm run build && npx vite preview --port 4196 --strictPort &   node benchmarks/soak.mjs --minutes 30 [--profile desktop] [--paused] [--gpu]
// --paused is the control: the same world and camera cycle, but the sim is paused before the cycle starts,
// so only rendering runs. Comparing it with an unpaused run separates renderer growth from world growth.
// Every minute the HUD's population and nation count are logged as a world-size proxy (no sim state is read).
// Gates (up to 30 minutes), plus no pageerror or crash. Controller ruling, pending owner confirmation:
//   --paused (leak gate): mean(last 5 minutes) < 1.10 × mean(first 5) of heapMB.
//   unpaused (per-person gate): the same ratio on heapMB per million people (the HUD population).
// Both ratios are printed in every run with a readable population proxy; raw heap is always printed.
// Runs under 10 minutes skip the leak check (logged). Longer runs (e.g. --minutes 120) check only the crash and pageerror conditions.
// Exit 1 on fail.
import os from 'node:os';
import { createRequire } from 'node:module';
import { desktop, phone } from './lib/profiles.mjs';
import { openPage, startWorld, zoomTo, tilePx } from './lib/session.mjs';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const { chromium } = pw;

const arg = (name, dflt) => { const k = process.argv.indexOf(`--${name}`); return k > 0 ? process.argv[k + 1] : dflt; };
const minutes = Number(arg('minutes', 30));
const profileName = arg('profile', 'desktop');
const paused = process.argv.includes('--paused');
if (!Number.isInteger(minutes) || minutes < 1 || !['desktop', 'phone'].includes(profileName)) {
  console.error('usage: soak.mjs --minutes N [--profile desktop|phone] [--paused] [--gpu]');
  process.exit(2);
}
const profile = profileName === 'phone' ? phone : desktop;
const STEP_MS = 20000;
const CHUNK_TILES = 16; // sim/context CHUNK, the map chunk the close cache is keyed on

const gpu = process.argv.includes('--gpu'); // D3D11 ANGLE flags, as in tier-bench: without them headless draws with SwiftShader
const browser = await chromium.launch(gpu ? { headless: true, args: ['--use-angle=d3d11', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'] } : {});
const { context, page, errors } = await openPage(browser, profile);
const cdp = await context.newCDPSession(page);
const vp = page.viewportSize();
const cx = vp.width / 2, cy = vp.height / 2;
try {
  await startWorld(page);
  await page.mouse.move(cx, cy);
  if (paused) {
    await page.getByLabel('Paused').click();
    await page.waitForTimeout(1000);
    if ((await page.getByLabel('Paused').getAttribute('aria-pressed')) !== 'true') throw new Error('could not pause the sim');
  }
} catch (e) {
  console.log(`RESULT fail reason=setup: ${String(e.message).split(String.fromCharCode(10))[0]}`);
  await browser.close();
  process.exit(1);
}
console.log(`machine=${os.cpus()[0].model} cores=${os.cpus().length} profile=${profileName} minutes=${minutes} sim=${paused ? 'paused' : 'running'} launch=${gpu ? 'gpu (d3d11 flags)' : 'default'}`);

/** Left-drag pans the map at the inspect tool, in drags of at most 400 px. dx/dy are the camera moves. */
async function panCamera(dx, dy) {
  const parts = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 400));
  const sx = dx / parts, sy = dy / parts;
  for (let p = 0; p < parts; p++) {
    await page.mouse.move(cx + sx / 2, cy + sy / 2);
    await page.mouse.down();
    await page.mouse.move(cx - sx / 2, cy - sy / 2, { steps: 8 });
    await page.mouse.up();
  }
}

async function capitalAtClose() {
  await page.getByLabel('Nations').click();
  await page.waitForTimeout(300);
  // the most populous nation with settlements: landless civs (bands, independent space colonies) have no capital
  await page.locator('.sheet-body ul.list li button', { hasText: /people\s·\s\d+\ssettlements?/ }).first().click();
  await page.waitForTimeout(300);
  await page.getByText('Show capital').click();
  await page.waitForTimeout(500);
  await page.getByLabel('Close').first().click();
  await page.mouse.move(cx, cy);
}

const STEPS = ['far', 'mid', 'close', 'pan', 'pan'];
let k = 0;
async function step() {
  const name = STEPS[k % STEPS.length];
  k++;
  if (name === 'far') await zoomTo(page, 0, 'out', 60);
  else if (name === 'mid') await zoomTo(page, 8, 'in', 80);
  else if (name === 'close') { await capitalAtClose(); await zoomTo(page, 40, 'in', 80); }
  else {
    const chunkPx = CHUNK_TILES * (await tilePx(page));
    if (name === 'pan') await panCamera(3 * chunkPx, 0); // right, 3 chunk-widths
    else await panCamera(0, 3 * chunkPx); // down, 3 chunk-widths
  }
  return name;
}

const heapSamples = []; // { heapMB, peopleM } per minute
/** HUD population text ("8.6M", "950K", "12,345") in millions; null when unreadable */
function millions(str) {
  const m = /^([\d.,]+)([KkMB]?)$/.exec(str ?? '');
  if (!m) return null;
  const v = Number(m[1].replace(/,/g, ''));
  return { '': v / 1e6, K: v / 1e3, k: v / 1e3, M: v, B: v * 1e3 }[m[2]];
}
const t0 = Date.now();
let failReason = '';
let tier = '';
try {
  for (let m = 1; m <= minutes; m++) {
    for (let j = 0; j < 3; j++) {
      tier = await step();
      if (errors.length) throw new Error(`pageerror: ${errors[0]}`);
      const due = t0 + (3 * (m - 1) + j + 1) * STEP_MS;
      const wait = due - Date.now();
      if (wait > 0) await page.waitForTimeout(wait);
    }
    await cdp.send('HeapProfiler.collectGarbage');
    const { usedSize } = await cdp.send('Runtime.getHeapUsage');
    const heapMB = usedSize / 1048576;
    // world-size proxy from the HUD text ("Atomic & Space · 8.0M people · 10 nations", with non-breaking spaces); a save-size proxy is not reachable from the page
    const hud = await page.locator('.world-card').innerText().catch(() => '');
    const people = (hud.match(/([\d.,]+[MBKk]?)\s+people/) ?? [])[1] ?? '?';
    const nations = (hud.match(/(\d+)\s+nations?/) ?? [])[1] ?? '?';
    const year = (hud.match(/Year\s+(-?\d+)/) ?? [])[1] ?? '?';
    // main-thread responsiveness: a round trip through the page's event loop
    const e0 = Date.now();
    await page.evaluate(() => 0);
    const evalMs = Date.now() - e0;
    heapSamples.push({ heapMB, peopleM: millions(people) });
    console.log(`minute=${m} heapMB=${heapMB.toFixed(1)} tier=${tier} people=${people} nations=${nations} year=${year} evalMs=${evalMs}`);
    if (errors.length) throw new Error(`pageerror: ${errors[0]}`);
  }
} catch (e) {
  failReason = `crash or exception: ${e.message.split('\n')[0]}`;
  // diagnostics: the full message carries Playwright's call log (which locator, what it waited for)
  console.log(`failed at step=${STEPS[(k - 1) % STEPS.length]} after ${((Date.now() - t0) / 60000).toFixed(1)} min`);
  console.log(`error detail:\n${e.message}`);
  const hud = await page.locator('.world-card').innerText({ timeout: 5000 }).catch(() => '(unreadable)');
  console.log(`hud at failure: ${hud.replace(/\s+/g, ' ')}`);
  const shot = process.env.SOAK_SHOT;
  if (shot) await page.screenshot({ path: shot, timeout: 10000 }).then(() => console.log(`screenshot: ${shot}`), () => console.log('screenshot failed'));
}

if (!failReason && errors.length) failReason = `pageerror: ${errors[0]}`;
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const ratio = (xs) => mean(xs.slice(-5)) / mean(xs.slice(0, 5));
let gateName = '';
if (!failReason && minutes < 10) {
  console.log(`leak check skipped: ${minutes} min run (needs 10 minute samples); pass on crash and pageerror only`);
} else if (!failReason && minutes <= 30) {
  if (heapSamples.length < 10) {
    failReason = `only ${heapSamples.length} heap samples (need 10 for the leak check)`;
  } else {
    // raw heap is always printed; the gate is the paused leak check, or the per-million-people gate when the sim runs
    const heap = heapSamples.map((x) => x.heapMB);
    const hr = ratio(heap);
    console.log(`heap first5=${mean(heap.slice(0, 5)).toFixed(1)} MB last5=${mean(heap.slice(-5)).toFixed(1)} MB ratio=${hr.toFixed(3)}`);
    const readable = heapSamples.every((x) => x.peopleM !== null && x.peopleM > 0);
    let pr = NaN;
    if (readable) {
      const per = heapSamples.map((x) => x.heapMB / x.peopleM);
      pr = ratio(per);
      console.log(`heap per million people first5=${mean(per.slice(0, 5)).toFixed(3)} last5=${mean(per.slice(-5)).toFixed(3)} ratio=${pr.toFixed(3)}`);
    } else {
      console.log('population proxy unreadable in some minutes: per-million-people ratio not computed');
    }
    if (paused) {
      gateName = 'paused leak gate: heap mean(last 5) < 1.10 x mean(first 5)';
      if (!(hr < 1.1)) failReason = `heap grew: mean last 5 ${mean(heap.slice(-5)).toFixed(1)} MB >= 1.10 x mean first 5 ${mean(heap.slice(0, 5)).toFixed(1)} MB`;
    } else {
      gateName = 'unpaused gate: heap per million people mean(last 5) < 1.10 x mean(first 5)';
      if (!readable) failReason = 'population proxy unreadable; per-million-people gate cannot run';
      else if (!(pr < 1.1)) failReason = `heap per million people grew: ratio ${pr.toFixed(3)} >= 1.10`;
    }
  }
}

const passReason = minutes < 10 ? 'no pageerror or crash (leak check skipped under 10 min)' : minutes <= 30 ? `no pageerror or crash; ${gateName}` : 'no pageerror or crash (leak check off above 30 min)';
console.log(failReason ? `RESULT fail reason=${failReason}` : `RESULT pass reason=${passReason}`);
await context.close();
await browser.close();
process.exit(failReason ? 1 : 0);
