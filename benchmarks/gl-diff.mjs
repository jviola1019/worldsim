// Pixel diff, Canvas against WebGL: the same save, the same camera, the same renderer clock, at far (2 px a tile),
// mid (8) and close (24), and with the northern lights on (a Solar storm; at far, where the cold ends of the map show). Counted per screenshot: the share of
// pixels whose largest channel difference is above 8/255. The gate is 0.5 % per shot.
//   URL=http://localhost:4197/ node benchmarks/gl-diff.mjs
// Emulation: headless Chromium (SwiftShader). It is not a device.
//
// How the sessions line up. One setup session makes a fixed-seed world and saves it. Then three sessions load that
// save: Canvas, WebGL, and a second Canvas (the control, which measures the noise of the same pipeline). The page clock
// is paused at a time on the 16 ms rAF grid before each load, so every session mounts at the same renderer time and its
// frames are 16 ms each (runFor(16)). The renderer's time drives the animation phase (herds, walkers), so the phase has
// to match for the pixels to match. Reduce motion is on. The sim is paused before the shots: the far overview is painted
// from the sim state, and a sub-tick difference in the sim between sessions moved its south-west land (the Canvas control
// differed by 0.27 % at far before the pause, 0.000 % after). The aurora shot is taken paused too.
import { makeWorld } from '../tools/lib/newWorld.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { desktop } from './lib/profiles.mjs';
import { openPage, URL_BASE } from './lib/session.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const SEED = 'epoch-gl-diff';
/** The start era (ERA=3 or ERA=6 for other worlds; default 10, the modern world). Output names carry `era<N>-` when set. */
const ERA = process.env.ERA ?? '10';
const TAG = process.env.ERA ? `era${ERA}-` : '';
const TIERS = [['far', 2], ['mid', 8], ['close', 24]];
const CHANNEL_DIFF = 8;   // a pixel differs when its largest channel difference is above this (8/255)
const GATE = 0.5;         // % of pixels: a shot fails above this
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'tools', 'output');
const FRAME_MS = 16;
const SHOTS_FROM = 240;   // the clock step at which every session starts its shots
const cx = desktop.viewport.width / 2, cy = desktop.viewport.height / 2;

const log = (...a) => console.log(...a);

/** Run n frames: each runFor(16) fires one renderer frame on the paused page clock. */
let steps = 0; // clock steps this page has run (diagnostic: the sim advances per step)
async function frames(page, n) {
  for (let k = 0; k < n; k++) { await page.clock.runFor(FRAME_MS); steps++; }
}

const attr = async (page, name) => (await page.locator('canvas.canvas:not(.gl)').first().getAttribute(name)) ?? '';

/**
 * Pauses the clock so that performance.now() sits on the 16 ms rAF grid (the fake rAF fires on that grid). A session
 * mounted here draws its first frame 16 ms later, the same as every other session that mounts here.
 */
async function pauseAligned(page) {
  const [d, p] = await page.evaluate(() => [Date.now(), performance.now()]);
  const ahead = 1000 + ((16 - ((p + 1000) % 16)) % 16);
  await page.clock.pauseAt(d + ahead);
}

/** Frames until the close chunks and ground are painted (data-unpainted 0 for 8 frames in a row). */
async function settle(page) {
  let calm = 0;
  for (let k = 0; k < 900 && calm < 8; k++) {
    await page.clock.runFor(FRAME_MS);
    steps++;
    calm = (await attr(page, 'data-unpainted')) === '0' ? calm + 1 : 0;
  }
  if (calm < 8) throw new Error('the map did not settle (data-unpainted never stayed 0)');
}

/** Zoom to goal tile px by one wheel step (exp(-dy * 0.0015) lands on the goal), about the view centre. */
async function zoomTo(page, goal) {
  await page.mouse.move(cx, cy);
  for (let k = 0; k < 40; k++) {
    const px = Number(await attr(page, 'data-tile-px'));
    if (Math.abs(px - goal) < 0.02) return px;
    await page.mouse.wheel(0, Math.round(Math.log(px / goal) / 0.0015));
    await frames(page, 2);
  }
  throw new Error(`zoom to ${goal} px did not converge (at ${await attr(page, 'data-tile-px')})`);
}

async function setRenderer(page, value) {
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByText('Advanced').click();
  await page.locator('#graphics-renderer').selectOption(value);
  await page.getByRole('button', { name: 'Back' }).click();
}

/** Centre the camera on the capital (follow, then unfollow). The follow lerp is exponential: 200 frames converge. */
async function centreOnCapital(page) {
  await page.getByLabel('Nations').click();
  await page.locator('.sheet-body ul.list li button', { hasText: /\d+ settlements? ·/ }).first().click();
  await frames(page, 2);
  await page.locator('[data-testid=open-capital]').first().click();
  await page.locator('[data-testid=follow]').first().click();
  await frames(page, 200);
  await page.locator('[data-testid=follow]').first().click();
  await page.getByLabel('Close').first().click().catch(() => {});
  await frames(page, 4);
  await page.mouse.move(cx, cy);
}

/**
 * A screenshot of the two map canvases only. The HUD, dock, toasts and focus rings are DOM, not the layers under test,
 * and their state depends on each session's history (a toast, a focused button), so they are hidden for the shot in
 * all sessions and restored straight after.
 */
async function mapShot(page) {
  await page.evaluate(() => {
    window.__glSaved = [...document.querySelectorAll('body *')].map((el) => [el, el.style.getPropertyValue('visibility'), el.style.getPropertyPriority('visibility')]);
    for (const [el] of window.__glSaved) el.style.setProperty('visibility', el.matches('canvas.canvas') ? 'visible' : 'hidden', 'important');
  });
  try {
    return await page.screenshot({ type: 'png' });
  } finally {
    await page.evaluate(() => {
      for (const [el, v, p] of window.__glSaved) el.style.setProperty('visibility', v, p);
      delete window.__glSaved;
    });
  }
}

/** One session's shots: far, mid, close (settled), then the northern lights at far. */
async function shoot(page, label) {
  const shots = {};
  await frames(page, 2); // the first frame after a mount writes the camera hooks (data-tile-px)
  // the sim is paused for the shots: every session shows the same loaded state (the overview depends on sim state, and
  // a sub-tick difference in the sim changes its far pixels)
  await page.getByLabel('Paused', { exact: true }).click();
  for (const [tier, goal] of TIERS) {
    await zoomTo(page, goal);
    await settle(page);
    shots[tier] = await mapShot(page);
    writeFileSync(path.join(OUT, `${TAG}gl-shot-${label}-${tier}.png`), shots[tier]);
    log(`  ${label} ${tier}: steps ${steps}, tilePx ${await attr(page, 'data-tile-px')}, tier ${await attr(page, 'data-tier')}, renderer ${await attr(page, 'data-renderer')}, overview repaints ${await attr(page, 'data-overview-repaints')}, dial "${(await page.locator('.hud-top .dial').first().textContent().catch(() => '')).trim()}"`);
  }
  // the northern lights: the Solar storm (the emp, which the lights follow), tapped at the view centre with the whole map in view
  await zoomTo(page, TIERS[0][1]);
  await page.getByRole('button', { name: 'Modern & future' }).click();
  await page.locator('.tool', { hasText: 'Solar storm' }).first().click();
  await page.mouse.click(cx, cy);
  let aurora = false;
  for (let k = 0; k < 400 && !aurora; k++) {
    await page.clock.runFor(FRAME_MS);
    aurora = (await attr(page, 'data-fx')).includes('dis.aurora');
  }
  if (!aurora) throw new Error(`${label}: no aurora (data-fx "${await attr(page, 'data-fx')}")`);
  await settle(page);
  shots.aurora = await mapShot(page);
  writeFileSync(path.join(OUT, `${TAG}gl-shot-${label}-aurora.png`), shots.aurora);
  log(`  ${label} aurora: data-fx "${await attr(page, 'data-fx')}"`);
  await page.getByLabel('Stop using this power').click().catch(() => {});
  await page.keyboard.press('Escape').catch(() => {});
  return shots;
}

/** Decode two screenshots in the page and count the pixels that differ; returns a diff image as a base64 PNG. */
async function diff(page, a, b) {
  return page.evaluate(async ([A, B, ch]) => {
    const load = async (b64) => {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      return createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    };
    const [ba, bb] = [await load(A), await load(B)];
    if (ba.width !== bb.width || ba.height !== bb.height) throw new Error('screenshot sizes differ');
    const w = ba.width, h = ba.height;
    const read = (bmp) => {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(bmp, 0, 0);
      return g.getImageData(0, 0, w, h);
    };
    const da = read(ba).data, db = read(bb).data;
    const out = new ImageData(w, h);
    let n = 0;
    for (let i = 0; i < da.length; i += 4) {
      const d = Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2]));
      if (d > ch) {
        n++;
        out.data[i] = 255; out.data[i + 1] = 0; out.data[i + 2] = 0; out.data[i + 3] = 255;
      } else {
        const l = (0.299 * da[i] + 0.587 * da[i + 1] + 0.114 * da[i + 2]) * 0.35 + 150;
        out.data[i] = l; out.data[i + 1] = l; out.data[i + 2] = l; out.data[i + 3] = 255;
      }
    }
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').putImageData(out, 0, 0);
    return { count: n, total: w * h, png: c.toDataURL('image/png').split(',')[1] };
  }, [a.toString('base64'), b.toString('base64'), CHANNEL_DIFF]);
}

/** Setup only: pumps the paused clock in 16 ms steps until the map canvas mounts (world generation uses timers). */
async function untilMounted(page) {
  for (let k = 0; k < 60000; k++) {
    if (await page.locator('canvas.canvas:not(.gl)').count()) return;
    await page.clock.runFor(FRAME_MS);
  }
  throw new Error('the map canvas did not mount');
}

/** Setup: a fixed-seed world (era 10, God start, Canvas), paused, saved, then left for the title screen. */
async function makeSave(page) {
  await page.goto(URL_BASE);
  await setRenderer(page, 'canvas');
  await makeWorld(page, { era: Number(ERA), seed: SEED });
  await untilMounted(page);
  if (await page.getByText('Skip').count()) await page.getByText('Skip').click();
  await page.getByLabel('Paused', { exact: true }).click();
  await page.getByLabel('Menu').click();
  const saveBtn = page.getByRole('button', { name: 'Save world' });
  if (!(await saveBtn.count())) throw new Error('no Save world button');
  await saveBtn.click();
  await page.waitForTimeout(800); // the IndexedDB write runs in real time (the clock does not move it)
  await page.getByLabel('Close').first().click().catch(() => {});
  await page.getByLabel('Menu').click();
  await page.getByText('Leave to title').click();
  await page.clock.resume();
}

/** One session: pick the renderer on the title screen, load the save at an aligned pause, shoot, and leave. */
async function session(page, label, renderer) {
  await setRenderer(page, renderer);
  await page.getByText(/^Load|Continue|Saved worlds/).first().click();
  const load = page.locator('.device-group').getByRole('button', { name: 'Load' }).first();
  await load.waitFor({ timeout: 30000 });
  await pauseAligned(page);
  await load.click();
  await page.waitForSelector('canvas.canvas:not(.gl)', { timeout: 60000 });
  await frames(page, 2);
  steps = 0;
  const got = await attr(page, 'data-renderer');
  log(`${label}: data-renderer "${got}"`);
  if (got !== renderer) throw new Error(`${label}: expected renderer ${renderer}, got "${got}"`);
  // every session starts from the same zoom (far), so the chunks baked while centring are the same in each session
  await zoomTo(page, 2);
  await centreOnCapital(page);
  // one more zoom step in one session would put its walkers 32 ms ahead of the others: all start the shots at the same step
  if (steps > SHOTS_FROM) throw new Error(`${label}: ${steps} steps before the shots, more than ${SHOTS_FROM}`);
  await frames(page, SHOTS_FROM - steps);
  const shots = await shoot(page, label);
  await page.getByLabel('Menu').click();
  await page.getByText('Leave to title').click();
  await page.clock.resume();
  return shots;
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const { context, page, errors } = await openPage(browser, { ...desktop, reducedMotion: 'reduce' });
  log(`gl-diff against ${URL_BASE}, seed "${SEED}", viewport ${desktop.viewport.width}x${desktop.viewport.height}, Reduce motion on`);
  await page.clock.install({ time: new Date('2026-12-15T12:00:00Z') });
  await makeSave(page);
  const canvas = await session(page, 'canvas', 'canvas');
  const webgl = await session(page, 'webgl', 'webgl');
  const control = await session(page, 'control', 'canvas');

  const pairs = [['canvas vs webgl (the gate)', canvas, webgl], ['control: canvas vs canvas', canvas, control]];
  let fails = 0;
  for (const [name, a, b] of pairs) {
    log(name);
    for (const k of ['far', 'mid', 'close', 'aurora']) {
      const r = await diff(page, a[k], b[k]);
      const pct = (100 * r.count) / r.total;
      const gate = name.startsWith('canvas vs');
      writeFileSync(path.join(OUT, `${TAG}${gate ? 'gl-diff' : 'control-diff'}-${k}.png`), Buffer.from(r.png, 'base64'));
      if (gate && pct > GATE) fails++;
      log(`  ${k.padEnd(6)} ${pct.toFixed(3)} % of pixels differ by more than ${CHANNEL_DIFF}/255 (${r.count} of ${r.total}) ${gate ? (pct <= GATE ? 'PASS' : 'FAIL') : 'info'}`);
    }
  }
  if (errors.length) log(`page errors: ${errors.slice(0, 5).join(' | ')}`);
  await context.close();
  await browser.close();
  log(fails ? `FAILED: ${fails} shot(s) above ${GATE} %` : `all 4 shots at or under ${GATE} %`);
  process.exit(fails ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
