/**
 * Owner 2026-12-23, "C. House scale": one pixel size up close. No building on the map may fall back to the old map sprite
 * drawn at four times its size, and the volcano has its own close drawing.
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { B, BUILDING_KEYS, type BuildingKey } from '../../src/civilizations/buildingTypes';
import { BUILDINGS } from '../../src/civilizations/buildings';
import { T } from '../../src/world/terrain';
import { BLDF, HAZARD } from '../../src/world/tilemap';
import { ALL_SPRITES } from '../../src/rendering/art';
import { closeBuildingId } from '../../src/rendering/art/closeArt';
import { CloseLayer } from '../../src/rendering/closeLayer';
import { DCHUNK, DPAD } from '../../src/rendering/cityLayer';
import { AnimatedLayer } from '../../src/rendering/layers/animated';
import type { Atlas } from '../../src/rendering/atlas';
import type { DrawSink } from '../../src/rendering/layers/sink';
import type { View } from '../../src/rendering/layers/types';

const PX = 32;
const has = (id: string) => id in ALL_SPRITES;

/** A canvas whose context ignores everything; the atlas records what is drawn and where. */
const stubCanvas = (): HTMLCanvasElement => {
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (t, p) => p === 'createImageData' ? (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) : p in t ? t[p as string] : () => undefined,
    set: (t, p, v) => { t[p as string] = v; return true; },
  });
  return { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement;
};
function bake(sim: ReturnType<typeof makeSim>, chunk: number): { hand: [string, number, number][]; old: string[] } {
  const hand: [string, number, number][] = [], old: string[] = [];
  const atlas = {
    has,
    draw: (_: unknown, id: string, x: number, y: number) => { if (id.startsWith('bld32.')) hand.push([id, x, y]); },
    get: (id: string) => { old.push(id); return undefined; },
  } as unknown as Atlas;
  new CloseLayer(sim, atlas, () => 'bld.OLD', stubCanvas).refresh([chunk], 1);
  return { hand, old: old.filter((id) => id === 'bld.OLD') };
}
function grass(): ReturnType<typeof makeSim> {
  const sim = makeSim('close-coverage', 64), m = sim.w.map;
  m.terrain.fill(T.GRASS); m.bld.fill(0); m.settle.fill(0); m.hazard.fill(0); m.veg.fill(0);
  return sim;
}

describe('one pixel size up close: every building has its own close drawing', () => {
  it('every type at every tier, both facings (homes are drawn as lots)', () => {
    const missing: string[] = [];
    for (const key of BUILDING_KEYS as BuildingKey[]) {
      const def = BUILDINGS[B[key]];
      if (key === 'NONE' || (def.category === 'residential' && def.footprint === 1)) continue;
      for (let tier = 0; tier <= 7; tier++) for (const f of ['front', 'back'] as const) if (!closeBuildingId({ has }, key, tier, f)) missing.push(`${key}.${tier}.${f}`);
    }
    expect(missing).toEqual([]);
  });

  it('ruins, a crater and a building site are drawn from the close art, on the tile\'s bottom centre', () => {
    const sim = grass(), m = sim.w.map;
    for (const [x, b] of [[9, B.RUINS], [11, B.CRATER], [13, B.CONSTRUCTION]]) { m.bld[9 * m.w + x] = b; m.settle[9 * m.w + x] = 1; }
    const { hand, old } = bake(sim, 9);
    expect(old).toEqual([]);
    expect(hand).toEqual([['bld32.RUINS.0.front', 1.5 * PX, 2 * PX + DPAD - 1], ['bld32.CRATER.0.front', 3.5 * PX, 2 * PX + DPAD - 1], ['bld32.CONSTRUCTION.0.front', 5.5 * PX, 2 * PX + DPAD - 1]]);
  });

  it('an airport (transport, two tiles wide and deep) stands on the bottom centre of its four tiles, across a chunk edge too', () => {
    const sim = grass(), m = sim.w.map;
    const x = 2 * DCHUNK - 1, y = 9; // its right half is in the next chunk
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const i = (y + dy) * m.w + x + dx;
      m.bld[i] = B.AIRPORT; m.settle[i] = 1; m.bldFlags[i] = 6 | (dx || dy ? BLDF.PART : 0);
    }
    const cx = m.w / DCHUNK, here = bake(sim, cx + 1), next = bake(sim, cx + 2);
    const at = (chunkX: number): [string, number, number][] => [['bld32.AIRPORT.6.front', (x + 1 - chunkX * DCHUNK) * PX, (y + 2 - DCHUNK) * PX + DPAD - 1]];
    expect(here).toEqual({ hand: at(1), old: [] });
    expect(next).toEqual({ hand: at(2), old: [] });
  });
});

describe('the volcano', () => {
  const drawn = (closeAlpha: number) => {
    const sim = grass(), m = sim.w.map, out: [string, number][] = [];
    m.terrain[9 * m.w + 9] = T.MOUNTAIN; m.hazard[9 * m.w + 9] = HAZARD.VENT;
    const sink = { sprite: (id: string) => out.push([id, 1]), spriteScaled: (id: string, _x: number, _y: number, _f: number, _t: unknown, _l: boolean, k: number) => out.push([id, k]) } as unknown as DrawSink;
    new AnimatedLayer(sim, { has } as unknown as Atlas).draw(sink, { vis: [8, 8, 12, 12], closeAlpha, t: 0, quality: 'high' } as unknown as View);
    return out;
  };
  it('keeps its map drawing in the mid view and has a finer one up close, one house pixel (1/32 tile) per cell', () => {
    expect(drawn(0)).toEqual([['mtn.volcano', 1]]);
    expect(drawn(1)).toEqual([['close.volcano', 0.25]]);
  });
  it('the close drawing smokes and glows: three different frames, larger than one tile', () => {
    const d = ALL_SPRITES['close.volcano'];
    expect(new Set(d.frames.map((f) => f.join('\n'))).size).toBe(3);
    expect(d.w).toBeGreaterThan(PX);
    expect(d.h).toBeGreaterThan(PX);
  });
});
