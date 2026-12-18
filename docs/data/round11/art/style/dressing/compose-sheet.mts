// Composed (not in-game) block sheet for style pass layer 3b, fix round 2: one composed city block per era group, at 4x.
// Streets and lots come from composeBlock's real plan; the dressing sprites are rasterized by the game's own DOM-free
// rasterizer (src/rendering/art/raster.ts) and placed with the atlas draw point and anchor. drawPlan itself needs a DOM canvas
// and is not run here. Run from the repo root:  npx tsx docs/data/round11/art/style/dressing/compose-sheet.mts <out.png>
import { writeFileSync } from 'node:fs';
import { composeBlock, type BlockContext } from '../../../../../../src/rendering/cityBlocks.ts';
import { rasterizeSprite } from '../../../../../../src/rendering/art/raster.ts';
import { DRESSING_SPRITES } from '../../../../../../src/rendering/art/dressing.ts';
import { B } from '../../../../../../src/civilizations/buildingTypes.ts';
import { encodePng } from '../../../../../../tools/png.ts';
import { drawText } from '../../../../../../tools/pixel-font.ts';

const out = process.argv[2];
if (!out) throw new Error('usage: <out.png>');
const GROUPS = ['wild', 'farmland', 'classical', 'medieval', 'industrial', 'modern', 'digital', 'future'] as const;
const ALL = ['built', 'built', 'built', 'built', 'built', 'built', 'built', 'built'] as const;
const BLOCK = 32, Z = 4, PANEL = BLOCK * Z, GAP = 8, LABEL_H = 14;
const TEAM = { T: '#c0392b', U: '#f1c40f', V: '#2c3e50' };
const hex = (h: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
const COL = { grass: hex('#5d7f44'), street: hex('#8b7d68'), lot: hex('#c8b898'), lotEdge: hex('#6e6150') };

/** The real plan with the most dressing pieces for the group, over tiers 1-7 and 400 hashes (the wild group has none by design). */
function pick(group: (typeof GROUPS)[number]) {
  let best: { plan: ReturnType<typeof composeBlock>; tier: number; k: number } | null = null;
  for (let tier = 1; tier <= 7; tier++) for (let k = 0; k < 400; k++) {
    const c: BlockContext = { b: B.HOUSE, tier, band: 'city', nb: [...ALL] as any, road: 0, h: k * 7919 + 3, group, x: k % 16, y: tier } as any;
    const plan = composeBlock(c);
    if (!best || plan.dressing.length > best.plan.dressing.length) best = { plan, tier, k };
    if (group === 'wild') return best;
  }
  return best!;
}

const COLS = 4, ROWS = 2, HEAD = 12;
const W = COLS * PANEL + (COLS - 1) * GAP, H = HEAD + ROWS * (PANEL + LABEL_H + GAP);
const px = new Uint8Array(W * H * 4);
const put = (x: number, y: number, c: [number, number, number], a = 255) => {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 4;
  for (let i = 0; i < 3; i++) px[o + i] = Math.round(px[o + i] * (1 - a / 255) + c[i] * (a / 255));
  px[o + 3] = 255;
};
for (let i = 0; i < W * H; i++) { px[i * 4] = 24; px[i * 4 + 1] = 24; px[i * 4 + 2] = 28; px[i * 4 + 3] = 255; }

GROUPS.forEach((group, gi) => {
  const { plan, tier, k } = pick(group);
  const ox = (gi % COLS) * (PANEL + GAP), oy = HEAD + Math.floor(gi / COLS) * (PANEL + LABEL_H + GAP);
  // the block in tile pixels (BLOCK x BLOCK), then scaled by Z
  const tile = new Array<[number, number, number] | null>(BLOCK * BLOCK).fill(null);
  const fill = (r: { x: number; y: number; w: number; h: number }, c: [number, number, number]) => {
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (x >= 0 && y >= 0 && x < BLOCK && y < BLOCK) tile[y * BLOCK + x] = c;
  };
  fill({ x: 0, y: 0, w: BLOCK, h: BLOCK }, COL.grass);
  for (const s of plan.streets) fill(s, COL.street);
  for (const l of plan.lots) { fill(l, COL.lotEdge); fill({ x: l.x + 1, y: l.y + 1, w: l.w - 2, h: l.h - 2 }, COL.lot); }
  for (const d of plan.dressing) {
    const def = (DRESSING_SPRITES as any)[d.id];
    const img = rasterizeSprite(def, TEAM);
    const ax = d.x + (d.w > 1 ? d.w >> 1 : 0), ay = d.y + (d.h > 1 ? d.h - 1 : 0);
    const left = ax - (def.ax ?? Math.floor(def.w / 2)), top = ay - (def.ay ?? def.h - 1);
    for (let r = 0; r < def.h; r++) for (let c = 0; c < def.w; c++) {
      const o = (r * img.width + c) * 4;
      if (!img.data[o + 3]) continue;
      const x = left + c, y = top + r;
      if (x < 0 || y < 0 || x >= BLOCK || y >= BLOCK) continue;
      tile[y * BLOCK + x] = [img.data[o], img.data[o + 1], img.data[o + 2]];
    }
  }
  for (let y = 0; y < BLOCK; y++) for (let x = 0; x < BLOCK; x++) {
    const c = tile[y * BLOCK + x] ?? COL.grass;
    for (let j = 0; j < Z; j++) for (let i = 0; i < Z; i++) put(ox + x * Z + i, oy + y * Z + j, c);
  }
  drawText(px, W, H, `${group} t${tier} n${plan.dressing.length}`, ox + 2, oy + PANEL + 4, 1, [230, 230, 230]);
});
drawText(px, W, H, 'COMPOSED, NOT IN-GAME: composeBlock plans, 4x', 2, 3, 1, [230, 230, 230]);
writeFileSync(out, encodePng(W, H, px));
console.log(`wrote ${out} ${W}x${H}`);
