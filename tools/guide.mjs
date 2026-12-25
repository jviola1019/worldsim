// Annotated "what's on the screen" guide images: numbered callouts drawn over the live game at the real
// positions of each control (Chromium; desktop + iPhone 13 emulation).  → docs/images/guide-*.png
import { makeWorld } from './lib/newWorld.mjs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let pw;
pw = require('playwright');
const { chromium, devices } = pw;
const url = process.env.URL ?? 'http://localhost:4173/';
const browser = await chromium.launch();
const callouts = [
  ['.world-card', '1', 'World, year, era, people'],
  ['.playback', '2', 'Pause / speed'],
  ['[title="Map layers"]', '3', 'Map layers'],
  ['[title="Nations"]', '4', 'Nations & flags'],
  ['[title="History"]', '5', 'History'],
  ['[title="News feed"]', '6', 'News'],
  ['[title="Statistics"]', '7', 'Charts'],
  ['[title="Save, load and settings"]', '8', 'Save / load / settings'],
  ['.cat-row', '9', 'God powers (10 kinds)'],
];
for (const [name, ctxOpts] of [['desktop', { viewport: { width: 1280, height: 800 } }], ['iphone', { ...devices['iPhone 13'] }]]) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  await page.goto(url);
  // step pictures: title → new world → game
  await page.waitForTimeout(800);
  await page.screenshot({ path: `docs/images/step1-${name}.png` });
  await page.getByText('New world').first().click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `docs/images/step2-${name}.png` });
  await page.getByText('Back').click();
  await makeWorld(page);
  const skip = page.getByText('Skip');
  if (await skip.count()) await skip.click();
  await page.locator('.playback button').last().click();
  await page.waitForTimeout(12000);
  await page.locator('.playback button').first().click();
  await page.evaluate((list) => {
    const layer = document.createElement('div');
    layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9999;font:600 14px "Pixelify Sans",sans-serif';
    const gold = 'position:fixed;background:#d8a548;color:#141c30;border-radius:6px;white-space:nowrap;padding:';
    const found = list.map(([sel, num, label]) => ({ el: document.querySelector(sel), num, label }));
    const missing = found.filter((f) => !f.el).map((f) => f.label);
    if (missing.length) throw new Error(`no such control: ${missing}`);
    const taken = found.map((f) => f.el.getBoundingClientRect()); // labels stay clear of the controls and of each other
    document.body.append(layer);
    for (const { el, num, label } of found) {
      const r = el.getBoundingClientRect();
      const box = document.createElement('div');
      box.style.cssText = `position:fixed;left:${r.left - 3}px;top:${r.top - 3}px;width:${r.width + 6}px;height:${r.height + 6}px;border:3px solid #d8a548;border-radius:8px;box-shadow:0 0 0 2px #141c30`;
      const badge = document.createElement('div');
      badge.style.cssText = `${gold}0 4px;font-size:12px;left:${r.left - 3}px;top:${r.top - 3}px`;
      badge.textContent = num;
      const tag = document.createElement('div');
      tag.style.cssText = `${gold}3px 8px`;
      tag.textContent = `${num} ${label}`;
      layer.append(box, badge, tag);
      const step = r.top < innerHeight / 2 ? 4 : -4;
      const { width, height } = tag.getBoundingClientRect();
      const left = Math.min(Math.max(4, r.left), innerWidth - width - 6);
      let top = step > 0 ? r.bottom + 8 : r.top - height - 8;
      const covers = (t) => left < t.right + 2 && left + width > t.left - 2 && top < t.bottom + 4 && top + height > t.top - 4;
      while (taken.some(covers)) top += step;
      tag.style.left = `${left}px`;
      tag.style.top = `${top}px`;
      taken.push(tag.getBoundingClientRect());
    }
  }, callouts);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `docs/images/guide-${name}.png` });
  await ctx.close();
}
await browser.close();
console.log('guide images written');
