/** The map on the New World screen is the map of the world you get, and an older picture is never used. */
import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS, toConfig } from '../../src/config/options';
import { overviewRgb } from '../../src/rendering/pixelCache';
import { previewPixels } from '../../src/rendering/preview';
import { createWorldAsync, generateMap, mapKey } from '../../src/ui/worldFactory';
import { TileMap } from '../../src/world/tilemap';
import { generateWorld } from '../../src/world/worldgen';
import type { TerrainId } from '../../src/world/terrain';

const cfg = (seed: string, more = {}) => {
  const c = toConfig({ ...DEFAULT_OPTIONS, start: 'god', seed, ...more });
  c.gen.width = c.gen.height = 64;
  return c;
};
const state = (s: Awaited<ReturnType<typeof createWorldAsync>>) => JSON.stringify([
  TileMap.FIELDS.map((f) => Array.from(s.w.map[f] as unknown as ArrayLike<number>)), [...s.w.bands.values()], [...s.w.herds.values()], s.w.meta.settings,
]);

describe('the map on the New World screen', () => {
  it('a world made from the shown map equals a world made from the choices alone, ten years on', async () => {
    const c = cfg('shown-1');
    const a = await createWorldAsync(c, await generateMap(c)), b = await createWorldAsync(c);
    expect(state(a)).toBe(state(b));
    a.runYears(10);
    b.runYears(10);
    expect(state(a)).toBe(state(b));
  }, 60000);

  it('a map of other choices is not used', async () => {
    const old = await generateMap(cfg('older-roll'));
    const s = await createWorldAsync(cfg('newest-roll'), old);
    expect(Array.from(s.w.map.elev)).toEqual(Array.from(generateWorld(cfg('newest-roll').gen).map.elev));
    expect(s.w.map).not.toBe(old.gen.map);
  }, 60000);

  it('only what shapes the land asks for a new picture', () => {
    const k = mapKey(cfg('a'));
    for (const same of [{ peoples: 1 }, { conflict: -1 }, { disasters: 1 }, { progress: 1 }, { era: 4 }, { name: 'X' }, { collapse: true }]) expect(mapKey(cfg('a', same)), JSON.stringify(same)).toBe(k);
    for (const other of [{ mountains: 1 }, { climate: 1 }, { rain: -1 }, { land: 'donut' }, { fantasy: true }, { alien: true }]) expect(mapKey(cfg('a', other)), JSON.stringify(other)).not.toBe(k);
    expect(mapKey(cfg('b'))).not.toBe(k);
  });

  it('a stopped map rejects instead of blocking the page', async () => {
    const stop = new AbortController();
    stop.abort();
    await expect(generateMap(cfg('stopped'), stop.signal)).rejects.toThrow();
  });

  it('the picture has one opaque pixel per tile in the colours of the zoomed-out map', () => {
    const { map } = generateWorld(cfg('pixels').gen);
    const d = previewPixels(map);
    expect(d.length).toBe(map.n * 4);
    for (let i = 0; i < map.n; i++) {
      expect(d[i * 4 + 3]).toBe(255);
      if (map.isWater(i)) expect([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]).toEqual(overviewRgb(map.terrain[i] as TerrainId).slice(0, 3));
    }
  });
});
