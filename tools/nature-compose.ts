/**
 * Composed nature sheets for the era groups a start cannot reach (style pass layer 2). Not an in-game shot: it places the
 * nature kit with natureScatter on a grass patch, for one era group, the way the chunk bake does (1:1 sprites at the
 * decorAnchor, 32 px tiles, scaled 2x for viewing). Node only:
 *
 *   npx tsx tools/nature-compose.ts   -> docs/images/art/style/nature/composed-<group>-not-in-game-2x.png (digital, future)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_SPRITES } from '../src/rendering/art/index';
import { hexToRgb } from '../src/rendering/art/palette';
import { rasterizeSprite } from '../src/rendering/art/raster';
import type { SpriteDef } from '../src/rendering/art/types';
import { decorAnchor, natureScatter } from '../src/rendering/natureScatter';
import { T } from '../src/world/terrain';
import type { EraGroup } from '../src/rendering/art/eraTheme';
import { encodePng } from './png';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, '..', 'docs', 'images', 'art', 'style', 'nature');
mkdirSync(outDir, { recursive: true });
const sprites = ALL_SPRITES as Record<string, SpriteDef>;
const GRASS = hexToRgb('#4a9a2c');
const TILES_W = 6, TILES_H = 4, TILE = 32, SCALE = 2;

for (const group of ['digital', 'future'] as EraGroup[]) {
  const W = TILES_W * TILE * SCALE, H = TILES_H * TILE * SCALE;
  const px = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) { px[i * 4] = GRASS[0]; px[i * 4 + 1] = GRASS[1]; px[i * 4 + 2] = GRASS[2]; px[i * 4 + 3] = 255; }
  for (let ty = 0; ty < TILES_H; ty++)
    for (let tx = 0; tx < TILES_W; tx++) {
      const h = ((tx * 73856093) ^ (ty * 19349663)) >>> 0;
      for (const d of natureScatter(T.GRASS, 205, group, true, h, () => false)) {
        const def = sprites[d.id];
        const img = rasterizeSprite(def);
        const a = decorAnchor(d);
        const left = tx * TILE + a.x - Math.floor(def.w / 2), top = ty * TILE + a.y - (def.h - 1);
        for (let y = 0; y < def.h; y++)
          for (let x = 0; x < def.w; x++) {
            const s = (y * img.width + x) * 4;
            const al = img.data[s + 3] / 255;
            if (al === 0) continue;
            for (let dy = 0; dy < SCALE; dy++)
              for (let dx = 0; dx < SCALE; dx++) {
                const X = (left + x) * SCALE + dx, Y = (top + y) * SCALE + dy;
                if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
                const o = (Y * W + X) * 4;
                for (let c = 0; c < 3; c++) px[o + c] = Math.round(img.data[s + c] * al + px[o + c] * (1 - al));
              }
          }
      }
    }
  const file = join(outDir, `composed-${group}-not-in-game-2x.png`);
  writeFileSync(file, encodePng(W, H, px));
  console.log(file, `${W}x${H}`);
}
