// Shared setup for the tier bench and the soak: a new 256² world in era 10, Fast speed, the tutorial skipped.
// Mirrors tools/perf-closeup.mjs. Playwright resolves through the node_modules junction (see browser-bench.mjs).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }

export const URL_BASE = process.env.URL ?? 'http://localhost:4173/';

/** Open a browser context for a profile. A phone profile gets touch and the CDP CPU slowdown. */
export async function openPage(browser, profile) {
  const { cpuSlowdown, ...ctxOpts } = profile;
  const context = await browser.newContext(ctxOpts);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('crash', () => errors.push('page crashed'));
  if (cpuSlowdown) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpuSlowdown });
  }
  return { context, page, errors };
}

export async function startWorld(page) {
  await page.goto(URL_BASE);
  await page.getByText('New world').first().click();
  await page.getByRole('slider', { name: 'Start in era' }).fill('10');
  await page.getByRole('button', { name: 'Large', exact: true }).click();
  await page.getByText('Create world').click();
  await page.getByRole('dialog', { name: /^Start in the/ }).getByRole('button', { name: /^Start in / }).click();
  await page.waitForSelector('canvas.canvas', { timeout: 60000 });
  const skip = page.getByText('Skip');
  if (await skip.count()) await skip.click();
  await page.locator('.playback button').last().click(); // Fast
  await page.waitForTimeout(6000);
  await page.locator('.playback button').nth(1).click(); // normal speed
}

/** Camera read-outs from the canvas hooks. */
// The renderer sets dataset.tilePx, which is the attribute data-tile-px (getAttribute lowercases, so data-tilePx finds nothing).
export async function tilePx(page) {
  const v = await page.locator('canvas.canvas').getAttribute('data-tile-px');
  if (v === null) throw new Error('canvas has no data-tile-px');
  return Number(v);
}

/** Zoom to a tile size by wheel steps (a wheel tick zooms by a fixed factor). Returns the final tile size. */
export async function zoomTo(page, target, direction /* 'in' | 'out' */, maxSteps = 80) {
  const sign = direction === 'in' ? -1 : 1;
  for (let k = 0; k < maxSteps; k++) {
    const tp = await tilePx(page);
    if (direction === 'in' ? tp >= target : tp <= target) break;
    await page.mouse.wheel(0, sign * 120);
    await page.waitForTimeout(60);
  }
  return tilePx(page);
}

/** Sample presented-frame deltas (rAF) in the page for `ms` milliseconds. */
export const sampleRaf = (page, ms) => page.evaluate((ms) => new Promise((res) => {
  const d = [];
  let last = performance.now();
  const end = last + ms;
  const f = (t) => {
    d.push(t - last);
    last = t;
    if (t < end) requestAnimationFrame(f);
    else res(d);
  };
  requestAnimationFrame(f);
}), ms);
