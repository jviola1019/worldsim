/** A drought is drawn on the ground for as long as the rain stays away (owner 2026-12-25: every disaster shows and does something). */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { makeSim, twin } from '../helpers';
import { applyPower } from '../../src/powers/powers';
import { climateMonthly } from '../../src/world/environment';
import { TileMap } from '../../src/world/tilemap';
import { T } from '../../src/world/terrain';
import { B } from '../../src/civilizations/buildingTypes';
import { Camera, TILE } from '../../src/rendering/camera';
import { DISASTER_ART } from '../../src/rendering/disasters/art';
import { DRY_SHOWN, dryTiles } from '../../src/rendering/disasters/dry';
import { landOf } from '../../src/rendering/disasters/land';
import { DryLayer } from '../../src/rendering/layers/dry';
import type { DrawSink } from '../../src/rendering/layers/sink';
import type { View } from '../../src/rendering/layers/types';

const base = makeSim('drought', 96);
base.w.laws.disasters = false;
const calm = (s = twin(base)) => { s.w.climate.rain.fill(0); return s; };

describe('where the ground dries out', () => {
  it('nowhere in ordinary weather; round the place a god dried out, for as long as it lasts, and not after rain is sent', () => {
    const sim = calm(), c = sim.w.climate, m = sim.w.map;
    const i = [...Array(m.n).keys()].filter((k) => m.isLand(k)).sort((a, b) => Math.hypot(m.xOf(a) - 48, m.yOf(a) - 48) - Math.hypot(m.xOf(b) - 48, m.yOf(b) - 48))[0], at = [m.xOf(i), m.yOf(i)] as const;
    c.rain.fill(DRY_SHOWN + 0.05);
    expect(dryTiles(sim.w.map, c).size).toBe(0);
    c.rain.fill(0);
    applyPower(sim, 'dis_drought', at[0], at[1], 1, { selectedCiv: 0 });
    for (let month = 0; month < 17; month++) { climateMonthly(sim); expect(dryTiles(sim.w.map, c).has(sim.w.map.idx(...at)), `month ${month}`).toBe(true); }
    applyPower(sim, 'rain', at[0], at[1], 1, { selectedCiv: 0 });
    expect(dryTiles(sim.w.map, c).has(sim.w.map.idx(...at))).toBe(false);
  });

  it('its edge is no straight line of the climate grid', () => {
    const sim = calm(), m = sim.w.map, c = sim.w.climate, k = 2 * c.cellsX + 2;
    c.rain[k] = -0.9;
    const dry = dryTiles(m, c), right: number[] = [];
    for (let y = 0; y < m.h; y++) { const xs = [...dry].filter((i) => m.yOf(i) === y).map((i) => m.xOf(i)); if (xs.length) right.push(Math.max(...xs)); }
    expect(right.length).toBeGreaterThan(6);
    expect(new Set(right).size).toBeGreaterThan(3);
  });
});

describe('dry ground', () => {
  it('cracks open land; a field only pales, and water, hills and houses keep their look', () => {
    const m = new TileMap(32, 32);
    m.terrain.fill(T.GRASS); m.elev.fill(0.05);
    const kinds: [string, (i: number) => void][] = [['water', (i) => { m.terrain[i] = T.OCEAN; m.elev[i] = -0.3; }], ['hills', (i) => { m.terrain[i] = T.HILLS; }], ['house', (i) => { m.bld[i] = B.HOUSE; }], ['field', (i) => { m.bld[i] = B.FARM; }], ['open', () => {}]];
    for (let i = 0; i < m.n; i++) kinds[Math.min(4, (m.xOf(i) / 6) | 0)][1](i);
    const colour = DISASTER_ART['dis.drought'].paint({ cx: 128, cy: 128, r: 128, p: 1, t: 0, cell: 1, south: false }, landOf(m, 0, 0, 256, 256));
    const tones = kinds.map(() => new Map<number, number>());
    for (let y = 40; y < 216; y++) for (let x = 0; x < 256; x++) { const v = colour(x + 0.5, y + 0.5), k = Math.min(4, (x / TILE / 6) | 0); if (v) tones[k].set(v, (tones[k].get(v) ?? 0) + 1); }
    const [water, hills, house, field, open] = tones;
    expect([water.size, hills.size, house.size]).toEqual([0, 0, 0]);
    expect(field.size).toBe(1);
    expect(open.size).toBeGreaterThanOrEqual(4);
  });
});

describe('the dry layer', () => {
  const g = globalThis as unknown as { document?: unknown; ImageData?: unknown };
  let saved: unknown, savedImage: unknown;
  beforeEach(() => {
    saved = g.document; savedImage = g.ImageData;
    g.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ putImageData() {} }) }) };
    g.ImageData = class { data: Uint8ClampedArray; constructor(w: number, h: number) { this.data = new Uint8ClampedArray(w * h * 4); } };
  });
  afterEach(() => { g.document = saved; g.ImageData = savedImage; });
  const run = (sim: ReturnType<typeof calm>, layer: DryLayer, seconds: number, from: number, reduceMotion = false) => {
    const cam = new Camera(); cam.resize(400, 300); cam.zoom = 2; cam.x = 40 * TILE; cam.y = 40 * TILE;
    const alphas: number[] = [], out = { alpha: 1, image() { alphas.push(out.alpha); } };
    for (let k = 0; k < seconds * 60; k++) layer.draw(out as unknown as DrawSink, { cam, tier: 'mid', t: from + k / 60, dt: 1 / 60, reduceMotion } as unknown as View);
    expect(out.alpha).toBe(1);
    return alphas;
  };

  it('fades in, stays without painting anything again, and fades out when the rain is back', () => {
    const sim = calm(), layer = new DryLayer(sim);
    expect(run(sim, layer, 1, 0)).toEqual([]);
    sim.w.climate.rain.fill(-0.8);
    const coming = run(sim, layer, 5, 1), painted = layer.pictures;
    expect(coming[0]).toBeLessThan(0.3);
    expect(coming.at(-1)).toBe(1);
    expect(painted).toBe(1);
    sim.w.climate.rain[0] = -0.79; // the weather is never quite still
    run(sim, layer, 5, 6);
    expect(layer.pictures).toBe(1);
    sim.w.climate.rain.fill(0);
    const going = run(sim, layer, 6, 11);
    expect(going.at(-1)).toBeLessThan(0.3);
    expect(run(sim, layer, 1, 17)).toEqual([]);
  });

  it('under Reduce motion it is there or not, without a fade', () => {
    const sim = calm(), layer = new DryLayer(sim);
    sim.w.climate.rain.fill(-0.8);
    expect(new Set(run(sim, layer, 3, 0, true))).toEqual(new Set([1]));
  });
});
