// Paired A/B summary: work p95 per tier from tier-bench output; head minus base per run; mean, sd, 95% CI (t(n-1)).
import { readFileSync, writeFileSync } from 'node:fs';
const D = 'docs/data/round11/art/style/era-swaps';
const T = { 7: 2.365, 6: 2.447, 5: 2.571, 4: 2.776, 3: 3.182, 2: 4.303 };
const work = (file) => {
  const out = {};
  for (const line of readFileSync(`${D}/${file}`, 'utf8').split('\n')) {
    const m = line.match(/^tier=(far|mid|close) work p95=([\d.]+)/);
    if (m) out[m[1]] = Number(m[2]);
  }
  return out;
};
const lines = [];
for (const tier of ['mid', 'close']) {
  const diffs = [], base = [], head = [];
  for (let i = 1; i <= 8; i++) {
    let b, h;
    try { b = work(`ab-run${i}-base.txt`)[tier]; h = work(`ab-run${i}-head.txt`)[tier]; } catch { continue; }
    if (b === undefined || h === undefined) continue;
    base.push(b); head.push(h); diffs.push(h - b);
    lines.push(`${tier} run${i} base=${b} head=${h} diff=${(h - b).toFixed(2)}`);
  }
  const n = diffs.length;
  const mean = diffs.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(diffs.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1));
  const t = T[n - 1] ?? 2.0;
  const half = (t * sd) / Math.sqrt(n);
  const med = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  lines.push(`${tier} n=${n} work p95 base median=${med(base)} head median=${med(head)}`);
  lines.push(`${tier} head-base mean=${mean.toFixed(2)} sd=${sd.toFixed(2)} 95% CI [${(mean - half).toFixed(2)}, ${(mean + half).toFixed(2)}] (t=${t})`);
}
console.log(lines.join('\n'));
writeFileSync(`${D}/ab-summary.txt`, lines.join('\n') + '\n');
