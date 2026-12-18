/**
 * Housing (slice 1) and civic (slice 2) sprite sheets for the hand-shading evidence (style pass layer 1b). Node only:
 *
 *   LABEL=before npx tsx tools/housing-sheets.ts          -> docs/images/art/style/shade-housing/<LABEL>-housing-3x.png, -6x.png
 *   SET=civic LABEL=after npx tsx tools/housing-sheets.ts -> docs/images/art/style/shade-civic/<LABEL>-civic-3x.png, -6x.png
 *   SET=industry LABEL=after npx tsx tools/housing-sheets.ts -> docs/images/art/style/shade-industry/<LABEL>-industry-3x.png, -6x.png
 *   SET=vegetation LABEL=after npx tsx tools/housing-sheets.ts -> docs/images/art/style/shade-vegetation/<LABEL>-vegetation-3x.png, -6x.png
 *   SET=nature LABEL=after npx tsx tools/housing-sheets.ts -> docs/images/art/style/nature/<LABEL>-nature-3x.png, -6x.png (six across)
 *   FROM=<sprites.json> draws the sprites in that dump (a sprite dump of an earlier commit) instead of the current registry.
 *
 * Every housing sprite (the 34 home lots of close_housing.ts, front and back, plus the arcology) is drawn on a grass
 * ground at 3x and at 6x, labelled with its id. Ground grass shows the see-through cast. Same rasteriser as the game atlas.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_SPRITES } from '../src/rendering/art/index';
import { CLOSE_CIVIC_SPRITES } from '../src/rendering/art/close_civic';
import { CLOSE_INDUSTRY_SPRITES } from '../src/rendering/art/close_industry';
import { hexToRgb } from '../src/rendering/art/palette';
import { rasterizeSprite } from '../src/rendering/art/raster';
import type { SpriteDef } from '../src/rendering/art/types';
import { drawText, textWidth, FONT_H } from './pixel-font';
import { encodePng } from './png';

const label = process.env.LABEL;
if (!label) { console.error('usage: LABEL=<before|after> npx tsx tools/housing-sheets.ts'); process.exit(2); }
const here = dirname(fileURLToPath(import.meta.url));
// SET=civic draws the civic and commerce sprites (close_civic.ts) into shade-civic; SET=industry the industry sprites
// (close_industry.ts) into shade-industry; the default is the housing set.
const SET = process.env.SET ?? 'housing';
if (!['housing', 'civic', 'industry', 'vegetation', 'nature'].includes(SET)) { console.error('SET must be housing, civic, industry, vegetation or nature'); process.exit(2); }
const outDir = join(here, '..', 'docs', 'images', 'art', 'style', { housing: 'shade-housing', civic: 'shade-civic', industry: 'shade-industry', vegetation: 'shade-vegetation', nature: 'nature' }[SET]!);
mkdirSync(outDir, { recursive: true });

const HOUSING = /^(lot\.(hut|house|rowhouse|apartment|tower)\.[abcd]\.\d+\.(front|back)|bld32\.ARCOLOGY\.7\.(front|back))$/;
const sprites: Record<string, SpriteDef> = process.env.FROM
  ? JSON.parse(readFileSync(process.env.FROM, 'utf8'))
  : ALL_SPRITES as Record<string, SpriteDef>;
// IDS=a,b,c draws only those ids (a crop); TAG names the file (crop).
const pick = process.env.IDS ? process.env.IDS.split(',') : null;
const ids = pick ?? (SET === 'civic' ? Object.keys(CLOSE_CIVIC_SPRITES).sort() : SET === 'industry' ? Object.keys(CLOSE_INDUSTRY_SPRITES).sort() : SET === 'vegetation' ? Object.keys(sprites).filter((id) => id.startsWith('veg.')).sort() : SET === 'nature' ? Object.keys(sprites).filter((id) => id.startsWith('nat.')).sort() : Object.keys(sprites).filter((id) => HOUSING.test(id)).sort());
if (ids.length === 0) { console.error('no housing sprites found'); process.exit(1); }

const COLS = SET === 'nature' ? 6 : 7; // the nature kit sheet is six across
const PAD = 6;
const GROUND: [number, number, number] = hexToRgb('#4a9a2c');

for (const scale of [3, 6]) {
  const maxW = Math.max(...ids.map((id) => sprites[id].w));
  const maxH = Math.max(...ids.map((id) => sprites[id].h));
  const labelH = FONT_H + 4;
  const longest = Math.max(...ids.map((id) => textWidth(id.replace(/^lot\./, '').replace(/^bld32\./, ''))));
  const cellW = Math.max(maxW * scale, longest) + PAD * 2;
  const cellH = maxH * scale + PAD + labelH;
  const rows = Math.ceil(ids.length / COLS);
  const W = COLS * cellW, H = rows * cellH;
  const px = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    px[i * 4] = GROUND[0]; px[i * 4 + 1] = GROUND[1]; px[i * 4 + 2] = GROUND[2]; px[i * 4 + 3] = 255;
  }
  ids.forEach((id, n) => {
    const def = sprites[id];
    const img = rasterizeSprite(def);
    const cx = (n % COLS) * cellW, cy = Math.floor(n / COLS) * cellH;
    const ox = cx + PAD + Math.floor((maxW * scale - def.w * scale) / 2);
    const oy = cy + PAD + (maxH - def.h) * scale;
    for (let y = 0; y < def.h; y++)
      for (let x = 0; x < def.w; x++) {
        const s = (y * img.width + x) * 4;
        const a = img.data[s + 3] / 255;
        if (a === 0) continue;
        for (let dy = 0; dy < scale; dy++)
          for (let dx = 0; dx < scale; dx++) {
            const X = ox + x * scale + dx, Y = oy + y * scale + dy;
            if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
            const o = (Y * W + X) * 4;
            for (let c = 0; c < 3; c++) px[o + c] = Math.round(img.data[s + c] * a + px[o + c] * (1 - a));
          }
      }
    const text = id.replace(/^lot\./, '').replace(/^bld32\./, '');
    drawText(px, W, H, text, cx + Math.floor((cellW - textWidth(text)) / 2), cy + cellH - labelH, 1, [245, 240, 225]);
  });
  const file = join(outDir, SET === 'housing' ? `${label}-housing-${scale}x.png` : SET === 'vegetation' ? `${label}-vegetation${process.env.TAG ?? ''}-${scale}x.png` : SET === 'industry' ? `${label}-industry${process.env.TAG ?? ''}-${scale}x.png` : SET === 'nature' ? `${label}-nature${process.env.TAG ?? ''}-${scale}x.png` : `${label}-civic${process.env.TAG ?? ''}-${scale}x.png`);
  writeFileSync(file, encodePng(W, H, px));
  console.log(`${file} ${ids.length} sprites ${W}x${H}`);
}
