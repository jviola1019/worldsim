// How square is the street pattern? node tsx shape.mts <v> <seed> <era> <worlds dir>; v = live | t5 | now
const [v, seed, era, dir] = [process.argv[2], process.argv[3], Number(process.argv[4]), process.argv[5]];
const base = v === 'now' ? '..' : `./cmp/${v}`;
const { loadCheckpoint, checkpointPath } = await import(`${base}/scripts/lib/checkpoint.ts`);
const { blockContext, composeBlock } = await import(`${base}/src/rendering/cityBlocks.ts`);
const { isComposedBlock } = await import(`${base}/src/rendering/cityLayer.ts`);
const { sim } = loadCheckpoint(checkpointPath(dir, 'town', [seed, era, '40y']))!, m = sim.w.map;
const E = new Uint8Array(m.n), S = new Uint8Array(m.n), blk = new Uint8Array(m.n); let bent = 0, segs = 0;
for (let i = 0; i < m.n; i++) if (isComposedBlock(m, i)) {
  blk[i] = 1; const c = blockContext(sim, i); if (!c) continue; const p = composeBlock(c);
  const vs = p.streets.filter((s: any) => s.axis === 'v'), hs = p.streets.filter((s: any) => s.axis === 'h');
  E[i] = vs.length ? 1 : 0; S[i] = hs.length ? 1 : 0;
  for (const q of [vs, hs]) if (q.length) { segs++; if (new Set(q.map((s: any) => (s.axis === 'v' ? `${s.x},${s.w}` : `${s.y},${s.h}`))).size > 1) bent++; }
}
// groups of blocks with no street between them
const seen = new Uint8Array(m.n), sizes: number[] = [];
for (let i = 0; i < m.n; i++) if (blk[i] && !seen[i]) { let n = 0; const todo = [i]; seen[i] = 1; while (todo.length) { const j = todo.pop()!; n++; for (const [k, st] of [[j + 1, E[j]], [j - 1, E[j - 1]], [j + m.w, S[j]], [j - m.w, S[j - m.w]]] as const) if (!st && blk[k] && !seen[k]) { seen[k] = 1; todo.push(k); } } sizes.push(n); }
const all = sizes.reduce((a, b) => a + b, 0), one = sizes.filter((n) => n === 1).length;
let four = 0, blocks = 0; for (let i = m.w; i < m.n; i++) if (blk[i]) { blocks++; if (E[i] && S[i] && E[i - 1] && S[i - m.w]) four++; }
let cross = 0, tee = 0; for (let i = 0; i < m.n - m.w; i++) { if (![i, i + 1, i + m.w, i + m.w + 1].every((j) => blk[j])) continue; const n = E[i] + E[i + m.w] + S[i] + S[i + 1]; if (n === 4) cross++; else if (n === 3) tee++; }
console.log(`${v.padEnd(5)} ${seed.padEnd(12)} era ${era}: ${(100 * four / blocks).toFixed(0)} % of blocks have a street on all four sides; blocks of 1/2/3/4+ tiles: ${[1, 2, 3].map((k) => sizes.filter((n) => n === k).length).join('/')}/${sizes.filter((n) => n > 3).length}; crossings ${cross} four-way, ${tee} T; bent street pieces ${(100 * bent / segs).toFixed(0)} %`);
