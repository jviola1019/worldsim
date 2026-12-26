/** Round 11 disasters: the northern and southern lights hang over the cold ends of the map and move with it. */
import { describe, it, expect } from 'vitest';
import { TileMap } from '../../src/world/tilemap';
import { generateWorld, DEFAULT_GEN } from '../../src/world/worldgen';
import { TILE } from '../../src/rendering/camera';
import { coldBands, tintAt } from '../../src/rendering/disasters/aurora';
import { DISASTER_ART } from '../../src/rendering/disasters/art';
import { boxOf, paintWindow, placesOf, sceneOf, windowOf } from '../../src/rendering/disasters/stage';
import type { Land } from '../../src/rendering/disasters/scene';
import type { VisualFx } from '../../src/sim/context';

const rowMean = (m: TileMap, y: number): number => { let s = 0; for (let x = 0; x < m.w; x++) s += m.temp[y * m.w + x]; return s / m.w; };
const lights = (kind = 'dis.aurora'): VisualFx => ({ kind, x: -1, y: -1, t: 12, dur: 12 });
const all = { x0: -1e6, y0: -1e6, x1: 1e6, y1: 1e6 };

describe('northern lights', () => {
  const { map } = generateWorld({ ...DEFAULT_GEN, seed: 'aurora-map' });

  it('hang over the coldest rows, at both ends of a default map', () => {
    const bands = coldBands(map), means = Array.from({ length: map.h }, (_, y) => rowMean(map, y)), quarter = [...means].sort((a, b) => a - b)[Math.ceil(map.h / 4)];
    expect(bands.length).toBe(2);
    expect(bands[0][0]).toBe(0);
    expect(bands[1][1]).toBe(map.h);
    for (const [a, b] of bands) {
      expect(b - a).toBeGreaterThanOrEqual(8);
      let sum = 0;
      for (let y = a; y < b; y++) sum += means[y];
      expect(sum / (b - a)).toBeLessThanOrEqual(quarter);
    }
  });

  it('a warm world has no cold end, so no lights on the map', () => {
    const m = new TileMap(64, 64);
    m.temp.fill(18);
    expect(coldBands(m)).toEqual([]);
    expect(placesOf(lights(), m)).toEqual([]);
  });

  it('are green, with pink only at the lower edge and violet only near the top', () => {
    const green = (h: string) => parseInt(h.slice(3, 5), 16) > Math.max(parseInt(h.slice(1, 3), 16), parseInt(h.slice(5, 7), 16));
    const steps = Array.from({ length: 101 }, (_, k) => k / 100);
    expect(steps.filter((k) => green(tintAt(k, 1))).length).toBeGreaterThan(50);
    expect(green(tintAt(-0.02, 1))).toBe(false);
    for (const k of steps.filter((k) => k <= 0.6)) expect(green(tintAt(k, 1)), `${k}`).toBe(true);
    for (const k of steps.filter((k) => k > 0.8)) expect(green(tintAt(k, 1)), `${k}`).toBe(false);
  });

  it('a superflare paints more light, and redder', () => {
    const light = (kind: string) => {
      const f = lights(kind), place = placesOf(f, map)[0], art = DISASTER_ART[kind], win = windowOf(boxOf(art, place, map), all, 'mid', 1)!;
      const out = new Uint32Array(win.w * win.h);
      paintWindow(art, sceneOf(f, 0.5, map, win.cell, place), {} as Land, win, out);
      let bright = 0, red = 0;
      for (const c of out) { const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255; if (Math.max(r, g, b) > 90) bright++; if (r > 1.3 * g && r > 1.3 * b) red++; }
      return { bright, red };
    };
    const storm = light('dis.aurora'), flare = light('dis.superflare');
    expect(storm.bright).toBeGreaterThan(1000);
    expect(flare.bright).toBeGreaterThan(storm.bright * 1.1);
    expect(flare.red).toBeGreaterThan(storm.red * 2 + 100);
  });

  it('the box covers the band and the whole width of the map', () => {
    const f = lights(), bands = coldBands(map);
    placesOf(f, map).forEach((place, k) => {
      const box = boxOf(DISASTER_ART[f.kind], place, map);
      expect([box.x0, box.x1]).toEqual([0, map.w * TILE]);
      expect(box.y0).toBeGreaterThanOrEqual(bands[k][0] * TILE);
      expect(box.y1).toBeLessThanOrEqual(bands[k][1] * TILE);
    });
  });
});
