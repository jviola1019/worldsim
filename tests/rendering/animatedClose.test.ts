// The animated layer draws the old small sprites of working buildings (mill, wind turbine, oil well, data centre). Up close
// the hand-drawn building is baked into the chunk, so the old sprite must not be painted over it.
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { B } from '../../src/civilizations/buildingTypes';
import { T } from '../../src/world/terrain';
import { AnimatedLayer } from '../../src/rendering/layers/animated';
import { ALL_SPRITES } from '../../src/rendering/art';
import type { Atlas } from '../../src/rendering/atlas';
import type { DrawSink } from '../../src/rendering/layers/sink';
import type { View } from '../../src/rendering/layers/types';

describe('animated buildings up close', () => {
  it('a mill turns in the mid view; up close its hand-drawn building is left in sight, in town and outside', () => {
    const sim = makeSim('animated-close', 64);
    const m = sim.w.map;
    m.terrain.fill(T.GRASS);
    m.bld.fill(0);
    m.hazard.fill(0);
    const inTown = 9 * m.w + 9, outside = 12 * m.w + 12;
    for (const i of [inTown, outside]) { m.bld[i] = B.MILL; m.bldFlags[i] = 5; }
    m.settle[inTown] = 1;
    m.settle[outside] = 0;
    const atlas = {
      has: (id: string) => id in ALL_SPRITES,
      get: (id: string) => { const d = ALL_SPRITES[id]; return d && { frames: d.frames.length, fps: d.fps ?? 4 }; },
      buildingId: (key: string, tier: number) => { for (let t = tier; t >= 0; t--) if (`bld.${key}.${t}` in ALL_SPRITES) return `bld.${key}.${t}`; return undefined; },
    } as unknown as Atlas;
    const drawn = (closeAlpha: number) => {
      const ids: string[] = [];
      new AnimatedLayer(sim, atlas).draw({ sprite: (id: string) => ids.push(id) } as unknown as DrawSink, { vis: [8, 8, 14, 14], closeAlpha, t: 0, quality: 'high' } as unknown as View);
      return ids.filter((id) => id.startsWith('bld.'));
    };
    expect(drawn(0)).toHaveLength(2);
    expect(drawn(1)).toEqual([]);
  });
});
