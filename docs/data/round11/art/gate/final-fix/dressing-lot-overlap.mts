// Final-fix I2 follow-up: does any placed dressing BODY (every opaque cell but the soft cast, all rows) overlap a lot of its
// own block? Same 3,200 block contexts as tests/rendering/cityBlocks.test.ts (compose-microbench). Run from the repo root:
//   npx tsx docs/data/round11/art/gate/final-fix/dressing-lot-overlap.mts
import { composeBlock, type BlockContext, type NeighbourKind } from '../../../../../../src/rendering/cityBlocks';
import { B } from '../../../../../../src/civilizations/buildingTypes';
import { DRESSING_SPRITES } from '../../../../../../src/rendering/art/dressing';
import { SHADOW_SOFT_KEY } from '../../../../../../src/rendering/art/palette';
const GROUPS = ['wild', 'farmland', 'classical', 'medieval', 'industrial', 'modern', 'digital', 'future'] as const;
const ALL: NeighbourKind[] = ['built', 'built', 'built', 'built', 'built', 'built', 'built', 'built'];
let placed = 0, bodies = 0, overlapping = 0, cells = 0;
const byKind: Record<string, number> = {};
for (const b of [B.HOUSE, B.MARKET]) for (let tier = 0; tier <= 7; tier++) for (let k = 0; k < 200; k++) {
  const c: BlockContext = { b, tier, band: 'city', nb: [...ALL], road: 0, h: k * 7919 + 3, group: GROUPS[(tier + k) % 8], x: k % 16, y: tier };
  const p = composeBlock(c);
  for (const d of p.dressing) {
    placed++;
    const def = DRESSING_SPRITES[d.id];
    const ax = d.x + (d.w > 1 ? d.w >> 1 : 0), ay = d.y + (d.h > 1 ? d.h - 1 : 0);
    const left = ax - (def.ax ?? Math.floor(def.w / 2)), top = ay - (def.ay ?? def.h - 1);
    let hit = 0;
    const rows = def.frames[0];
    rows.forEach((row, r) => [...row].forEach((ch, col) => {
      if (ch === '.' || ch === SHADOW_SOFT_KEY) return;
      bodies++;
      const x = left + col, y = top + r;
      if (p.lots.some((l) => x >= l.x && x < l.x + l.w && y >= l.y && y < l.y + l.h)) { hit++; }
    }));
    if (hit) { overlapping++; cells += hit; byKind[d.id] = (byKind[d.id] ?? 0) + 1; }
  }
}
console.log(JSON.stringify({ placed, overlappingPlacements: overlapping, overlappingBodyCells: cells, bodyCellsChecked: bodies, byId: byKind }));
