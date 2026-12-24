import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const root = 'C:/Users/jviol/Downloads/worldsim/';
const pw = createRequire(root + 'package.json')('playwright');
const { openPage } = await import(pathToFileURL(root + 'benchmarks/lib/' + process.argv[2]).href);
const { startWorld } = await import(pathToFileURL(root + 'benchmarks/lib/' + process.argv[2]).href);
const b = await pw.webkit.launch();
const { page } = await openPage(b, { viewport: { width: 1280, height: 800 } });
await startWorld(page);
const r = await page.evaluate(() => new Promise((res) => {
  const c = document.querySelector('canvas.canvas:not(.gl)'); const t0 = performance.now();
  const any = [], p95 = [];
  new MutationObserver((ms) => { const t = Math.round(performance.now() - t0); any.push(t); if (ms.some((m) => m.attributeName === 'data-frame-p95')) p95.push(t); })
    .observe(c, { attributes: true, attributeFilter: ['data-frame-p50', 'data-frame-p95', 'data-frame-max', 'data-fps', 'data-pass-ms'] });
  setTimeout(() => res({ any, p95, last: { ...c.dataset } }), 30000);
}));
const gaps = (a) => a.slice(1).map((t, i) => t - a[i]);
console.log(JSON.stringify({ publishes: r.any.length, p95Changes: r.p95.length, maxGapAny: Math.max(...gaps(r.any)), maxGapP95: Math.max(...gaps(r.p95), 0), p95Times: r.p95, frameP95: r.last.frameP95, fps: r.last.fps }));
await b.close();
