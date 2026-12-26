/**
 * Style pass 1b-T: the far tier's overview pin. A fixed synthetic map (every terrain, relief, river, building, fire and
 * vegetation pattern) is painted whole by paintOverview; the SHA-256 of the RGBA buffer must not change. The far tier
 * is not touched by the close-tier sprites or the mid-tier borders, so this pin guards that split.
 */
import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { TileMap } from '../../src/world/tilemap';
import { TERRAIN_COUNT } from '../../src/world/terrain';
import { paintOverview } from '../../src/rendering/pixelCache';

// re-pinned 2026-12-23 (calm grass): only GRASS has a new overview colour. The old value was 4c5c5c057ad0b88ea54d2995e47fd2e56ca619d72c1e52ce9444fc5f6bc0d00a
// re-pinned 2026-12-26 (one sea colour): only the four kinds of water moved; with their old colours put back the hash was
// 6c80f0fa0b5a9e9b4eeaa84574bbb03f6214f728ad7767574a53fea2c50bb68b again, the value of 2026-12-23
const FAR_PIN = '5bf405cf226d2f3245b73ae09d2aa9a42d013c4ef8a72d5ca5b5dca8cf9632eb';

describe('far tier overview pin', () => {
  it('paintOverview over the fixed 96x80 synthetic TileMap hashes to the pinned value', () => {
    const W = 96, H = 80;
    const m = new TileMap(W, H);
    const veg = new Uint8Array(W * H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const h = (x * 73856093) ^ (y * 19349663);
        const hh = (h >>> 0) % 1000;
        m.terrain[i] = (x * 3 + y * 5 + (hh % 7)) % TERRAIN_COUNT;
        m.elev[i] = ((hh * 37) % 100) / 50 - 1;
        m.river[i] = hh % 11 === 0 ? 1 + (hh % 5) : 0;
        m.bld[i] = hh % 23 === 0 ? 1 + (hh % 9) : 0;
        m.fire[i] = hh % 97 === 0 ? 1 : 0;
        veg[i] = hh % 5;
      }
    const d = new Uint8ClampedArray(W * H * 4);
    paintOverview(m, d, { x0: 0, y0: 0, x1: W, y1: H }, veg);
    expect(createHash('sha256').update(Buffer.from(d.buffer)).digest('hex')).toBe(FAR_PIN);
  });
});
