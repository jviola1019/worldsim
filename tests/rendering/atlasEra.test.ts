/**
 * Style pass layer 3a: the atlas keys a building variant by (sprite, owner colour, era group). Node has no canvas, so
 * a minimal document stub records the pixels the atlas puts on each canvas; the atlas logic under test is the real one.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { Atlas } from '../../src/rendering/atlas';
import { ALL_SPRITES } from '../../src/rendering/art/index';
import { rasterizeSprite } from '../../src/rendering/art/raster';
import * as ET from '../../src/rendering/art/eraTheme';

const SWAPS = ((ET as any).ERA_SWAPS ?? {}) as Record<string, Record<string, string>>;

beforeAll(() => {
  (globalThis as any).document = {
    createElement: () => {
      const c: any = { width: 0, height: 0 };
      c.getContext = () => ({
        createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
        putImageData: (img: any) => { c.px = img.data; },
      });
      return c;
    },
  };
});

/** A building sprite with team keys (so a nation colour tints it), found by its id, not hard-coded. */
function teamBuilding(): string {
  const id = Object.keys(ALL_SPRITES).find((k) => (k.startsWith('bld.') || k.startsWith('bld32.')) && ALL_SPRITES[k].frames.some((f) => f.some((r) => /[TUV]/.test(r))));
  if (!id) throw new Error('no team building sprite');
  return id;
}

describe('rasterizeSprite with a group swap (layer 3a)', () => {
  it('uses the swapped hex for a swapped key and leaves the other keys alone', () => {
    const id = 'bld.HOUSE.1';
    const base = rasterizeSprite(ALL_SPRITES[id]);
    const future = rasterizeSprite(ALL_SPRITES[id], undefined, SWAPS.future);
    expect(future.data).not.toEqual(base.data);
    expect(rasterizeSprite(ALL_SPRITES[id], undefined, SWAPS.wild).data).toEqual(base.data);
  });
});

describe('Atlas.get keyed by era group (layer 3a)', () => {
  it('gives a building a different raster for wild and future', () => {
    const atlas = new Atlas();
    const id = 'bld.HOUSE.1';
    const wild = atlas.get(id, undefined, false, 'wild')!;
    const future = atlas.get(id, undefined, false, 'future')!;
    expect(future.canvas).not.toBe(wild.canvas);
    expect((future.canvas as any).px).not.toEqual((wild.canvas as any).px);
  });

  it('keeps the variant cache bounded: 8 groups x 3 colours give 24 entries, and repeats add none', () => {
    const atlas = new Atlas();
    const id = teamBuilding();
    const colours = ['#c9463d', '#2b6cb0', '#23592f'];
    const groups = ET.ERA_GROUPS;
    const pass = () => { for (const c of colours) for (const g of groups) atlas.get(id, c, true, g); };
    pass();
    const first = (atlas as any).tinted.size;
    pass();
    expect((atlas as any).tinted.size).toBe(first);
    expect(first).toBeLessThanOrEqual(24);
    expect(first).toBe(24);
  });

  it('leaves non-building sprites on one variant whatever the group', () => {
    const atlas = new Atlas();
    const id = 'fx.fire';
    expect(atlas.get(id, undefined, false, 'future')).toBe(atlas.get(id, undefined, false, 'wild'));
  });
});
