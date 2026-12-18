// Final-fix I2 sweep: how many dressing placements, and how many whose body rises above its block's row 0, does composeBlock
// produce over the 3,200 compose-microbench contexts (2 types x 8 tiers x 200 hashes)? Run once per source tree:
//   npx tsx docs/data/round11/art/gate/final-fix/dressing-rise-sweep.mts <tree root>
// The rule-on tree is the repo. The rule-off tree is a scratch copy of src/ with `&& bottom - rise >= 0` removed from dressFits
// (src/rendering/cityBlocks.ts), so the repo is not edited. Body rise = anchor row minus the topmost opaque row, over all frames.
import { pathToFileURL } from 'node:url';
import { DRESSING_SPRITES } from '../../../../../../src/rendering/art/dressing';
const root = process.argv[2];
if (!root) throw new Error('usage: <tree root>');
const cb = await import(pathToFileURL(`${root}/src/rendering/cityBlocks.ts`).href);
const dress = await import(pathToFileURL(`${root}/src/rendering/art/dressing.ts`).href);
const { SHADOW_SOFT_KEY } = await import(pathToFileURL(`${root}/src/rendering/art/palette.ts`).href);
const { B } = await import(pathToFileURL(`${root}/src/civilizations/buildingTypes.ts`).href);
const sprites = dress.DRESSING_SPRITES ?? DRESSING_SPRITES;
const GROUPS = ['wild', 'farmland', 'classical', 'medieval', 'industrial', 'modern', 'digital', 'future'];
const ALL = ['built', 'built', 'built', 'built', 'built', 'built', 'built', 'built'];
const rise = (id: string) => {
  const def = sprites[id];
  return Math.max(...def.frames.map((f: string[]) => (def.ay ?? def.h - 1) - f.findIndex((r) => [...r].some((c) => c !== '.' && c !== SHADOW_SOFT_KEY))));
};
let blocks = 0, placed = 0, rising = 0, risingCells = 0;
for (const b of [B.HOUSE, B.MARKET]) for (let tier = 0; tier <= 7; tier++) for (let k = 0; k < 200; k++) {
  const c = { b, tier, band: 'city', nb: [...ALL], road: 0, h: k * 7919 + 3, group: GROUPS[(tier + k) % 8], x: k % 16, y: tier };
  const p = cb.composeBlock(c);
  blocks++;
  for (const d of p.dressing ?? []) {
    placed++;
    const ay = d.y + (d.h > 1 ? d.h - 1 : 0);
    const top = ay - rise(d.id);
    if (top < 0) { rising++; risingCells += -top; }
  }
}
console.log(JSON.stringify({ root, blocks, placed, risingAboveRow0: rising, sumRiseRows: risingCells }));
