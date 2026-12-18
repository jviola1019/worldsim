import { readFileSync } from 'node:fs';
const D = 'docs/data/round11/art/style/nature';
const T = { 7: 2.365 };
const val = (f, tier) => { for (const l of readFileSync(f, 'utf8').split('\n')) { const m = l.match(new RegExp(`^tier=${tier} work p95=([\\d.]+)`)); if (m) return Number(m[1]); } return undefined; };
for (const tier of ['mid', 'close']) {
  const d = [], b = [], h = [];
  for (let i = 1; i <= 8; i++) {
    const x = val(`${D}/ab5-run${i}-base.txt`, tier), y = val(`${D}/ab5-run${i}-head.txt`, tier);
    if (x === undefined || y === undefined) continue;
    b.push(x); h.push(y); d.push(y - x);
  }
  const n = d.length, mean = d.reduce((a, c) => a + c, 0) / n;
  const sd = Math.sqrt(d.reduce((a, c) => a + (c - mean) ** 2, 0) / (n - 1));
  const half = 2.365 * sd / Math.sqrt(n);
  console.log(`${tier} n=${n} base mean ${(b.reduce((a,c)=>a+c,0)/n).toFixed(2)} head mean ${(h.reduce((a,c)=>a+c,0)/n).toFixed(2)} diff mean ${mean.toFixed(2)} sd ${sd.toFixed(2)} 95% CI [${(mean-half).toFixed(2)}, ${(mean+half).toFixed(2)}]`);
}
