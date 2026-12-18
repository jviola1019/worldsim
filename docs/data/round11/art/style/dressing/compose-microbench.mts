// Deterministic Node microbench of composeBlock (style pass layer 3b): the same 12,800 block contexts (2 types x 8 tiers x
// 200 hashes, each with the era group cycling through the 8 groups), timed on one source tree. Run once per tree:
//   npx tsx docs/data/round11/art/style/dressing/compose-microbench.mts <tree root>
// The base tree (1750399) has no group field, so it composes the same streets and lots with no dressing: the difference is the
// cost of the dressing pass. Also prints the dressing items per block and the old street-lamp draws the base made.
import { pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';
const root = process.argv[2];
if (!root) throw new Error('usage: <tree root>');
const cb = await import(pathToFileURL(`${root}/src/rendering/cityBlocks.ts`).href);
const { B } = await import(pathToFileURL(`${root}/src/civilizations/buildingTypes.ts`).href);
const GROUPS = ['wild', 'farmland', 'classical', 'medieval', 'industrial', 'modern', 'digital', 'future'];
const ALL = ['built', 'built', 'built', 'built', 'built', 'built', 'built', 'built'];
const ctxs: unknown[] = [];
for (const b of [B.HOUSE, B.MARKET]) for (let tier = 0; tier <= 7; tier++) for (let k = 0; k < 200; k++)
  ctxs.push({ b, tier, band: 'city', nb: [...ALL], road: 0, h: k * 7919 + 3, group: GROUPS[(tier + k) % 8], x: k % 16, y: tier });
const run = () => { let items = 0, streets = 0; for (const c of ctxs) { const p = cb.composeBlock(c); items += (p.dressing ?? []).length; streets += p.streets.length; } return { items, streets }; };
run(); run(); // warm up
const times: number[] = [];
let last = { items: 0, streets: 0 };
for (let r = 0; r < 21; r++) { const t0 = performance.now(); last = run(); times.push(performance.now() - t0); }
times.sort((a, b) => a - b);
const median = times[10];
console.log(JSON.stringify({ tree: root, contexts: ctxs.length, reps: 21, medianMs: +median.toFixed(3), minMs: +times[0].toFixed(3), maxMs: +times[20].toFixed(3), msPerBlockUs: +((median * 1000) / ctxs.length).toFixed(3), dressingItems: last.items, dressingPerBlock: +(last.items / ctxs.length).toFixed(3), streets: last.streets }));
