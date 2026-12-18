// Paired A/B summary for the style-pass dressing: work p95 per tier from tier-bench output; head minus base per run; mean, sd and
// 95% CI (t, df n-1). Base = 1750399 on 4198, head = layer 3b on 4197 (both WebGL, see each file's command line).
import { readFileSync } from 'node:fs';
const D = 'docs/data/round11/art/style/dressing';
const T = { 7: 2.365 };
const work = (f) => { const o = {}; for (const l of readFileSync(`${D}/${f}`, 'utf8').split('\n')) { const m = l.match(/^tier=(far|mid|close) work p95=([\d.]+)/); if (m) o[m[1]] = Number(m[2]); } return o; };
const out = [];
for (const tier of ['close', 'mid', 'far']) {
  const b = [], h = [], d = [];
  for (let i = 1; i <= 8; i++) {
    const x = work(`ab-run${i}-base.txt`)[tier], y = work(`ab-run${i}-head.txt`)[tier];
    if (x === undefined || y === undefined) continue;
    b.push(x); h.push(y); d.push(y - x);
    out.push(`${tier} run${i} base=${x} head=${y} diff=${(y - x).toFixed(2)}`);
  }
  const n = d.length, mean = d.reduce((a, c) => a + c, 0) / n;
  const sd = Math.sqrt(d.reduce((a, c) => a + (c - mean) ** 2, 0) / (n - 1));
  const half = T[n - 1] * sd / Math.sqrt(n);
  const avg = (xs) => xs.reduce((a, c) => a + c, 0) / xs.length;
  out.push(`${tier} n=${n} base mean ${avg(b).toFixed(2)} head mean ${avg(h).toFixed(2)} | head-base mean ${mean.toFixed(2)} sd ${sd.toFixed(2)} 95% CI [${(mean - half).toFixed(2)}, ${(mean + half).toFixed(2)}] (t=${T[n - 1]}, df ${n - 1})`);
}
console.log(out.join('\n'));
