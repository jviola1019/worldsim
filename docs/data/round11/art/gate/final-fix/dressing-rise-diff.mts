// Final-fix I2 follow-up: which placements differ between the rule-on tree (the repo) and the rule-off scratch copy, over the
// same 3,200 compose-microbench contexts as dressing-rise-sweep.mts? Run from the repo root:
//   npx tsx docs/data/round11/art/gate/final-fix/dressing-rise-diff.mts <rule-off tree root>
// The rule-off tree is made as in dressing-rise-sweep.mts. Keys are id@x,y,w,h, so a changed street shows as one on-only and one off-only.
import { pathToFileURL } from 'node:url';
const offRoot = process.argv[2];
if (!offRoot) throw new Error('usage: <rule-off tree root>');
const on = await import(pathToFileURL(`${process.cwd()}/src/rendering/cityBlocks.ts`).href);
const off = await import(pathToFileURL(`${offRoot}/src/rendering/cityBlocks.ts`).href);
const { B } = await import(pathToFileURL(`${process.cwd()}/src/civilizations/buildingTypes.ts`).href);
const G = ['wild', 'farmland', 'classical', 'medieval', 'industrial', 'modern', 'digital', 'future'];
const ALL = ['built', 'built', 'built', 'built', 'built', 'built', 'built', 'built'];
let onOnly = 0, offOnly = 0, blocksDiff = 0;
const key = (d: { id: string; x: number; y: number; w: number; h: number }) => `${d.id}@${d.x},${d.y},${d.w},${d.h}`;
for (const b of [B.HOUSE, B.MARKET]) for (let tier = 0; tier <= 7; tier++) for (let k = 0; k < 200; k++) {
  const c = { b, tier, band: 'city', nb: [...ALL], road: 0, h: k * 7919 + 3, group: G[(tier + k) % 8], x: k % 16, y: tier };
  const a = new Set((on.composeBlock(c).dressing ?? []).map(key));
  const z = new Set((off.composeBlock(c).dressing ?? []).map(key));
  const oo = [...a].filter((x) => !z.has(x)).length, ff = [...z].filter((x) => !a.has(x)).length;
  onOnly += oo; offOnly += ff; if (oo || ff) blocksDiff++;
}
console.log(JSON.stringify({ onOnly, offOnly, blocksDiff }));
