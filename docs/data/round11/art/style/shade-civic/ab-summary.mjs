// Paired close-tier A/B summary: work p95 and closeTier.draw p95, head minus base, 95 % t-interval (df = n - 1).
import { readFileSync, writeFileSync } from 'node:fs';
const dir = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const T975 = { 7: 2.365, 3: 3.182, 5: 2.571 };
const pick = (file, re) => { const m = re.exec(readFileSync(file, 'utf8')); if (!m) throw new Error(`no ${re} in ${file}`); return Number(m[1]); };
const metrics = {
  'work p95': (f) => pick(f, /tier=close work p95=([\d.]+)/),
  'closeTier.draw p95': (f) => pick(f, /tier=close pass=closeTier\.draw p95=([\d.]+)/),
};
const out = [];
for (const [name, get] of Object.entries(metrics)) {
  const pairs = [];
  for (let p = 1; p <= 8; p++) {
    const base = get(`${dir}tier-bench-base-p${p}.txt`), head = get(`${dir}tier-bench-head-p${p}.txt`);
    pairs.push({ p, base, head, diff: +(head - base).toFixed(2) });
  }
  const d = pairs.map((x) => x.diff), n = d.length;
  const mean = d.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(d.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1));
  const half = T975[n - 1] * sd / Math.sqrt(n);
  const bs = pairs.map((x) => x.base), hs = pairs.map((x) => x.head);
  const mn = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const sdOf = (a) => { const m = mn(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)); };
  out.push(`== ${name} (n = ${n})`);
  out.push('pair  base  head  head-base');
  for (const x of pairs) out.push(`p${x.p}    ${x.base.toFixed(1).padStart(5)} ${x.head.toFixed(1).padStart(5)}  ${(x.diff >= 0 ? '+' : '') + x.diff.toFixed(2)}`);
  out.push(`paired mean ${(mean >= 0 ? '+' : '') + mean.toFixed(2)} ms, sd ${sd.toFixed(2)}, 95% t-interval ${(mean - half).toFixed(2)} to ${(mean + half).toFixed(2)} (df ${n - 1}); head higher in ${d.filter((x) => x > 0).length} of ${n}`);
  out.push(`base mean ${mn(bs).toFixed(2)} (sd ${sdOf(bs).toFixed(2)}, range ${Math.min(...bs)}-${Math.max(...bs)}); head mean ${mn(hs).toFixed(2)} (sd ${sdOf(hs).toFixed(2)}, range ${Math.min(...hs)}-${Math.max(...hs)})`);
  out.push('');
}
writeFileSync(`${dir}ab-summary.txt`, out.join('\n') + '\n');
console.log(out.join('\n'));
