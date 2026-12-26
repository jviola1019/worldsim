/** Round 11 disasters: the painters follow the land, repeat exactly and stay within the frame's time. */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TileMap } from '../../src/world/tilemap';
import { T } from '../../src/world/terrain';
import { Camera, TILE } from '../../src/rendering/camera';
import { DISASTER_ART } from '../../src/rendering/disasters/art';
import { landOf } from '../../src/rendering/disasters/land';
import { DisasterStage, MAX_CELLS, PAINT_MS, STEADY_CELLS, boxOf, paintWindow, sceneOf, windowOf, type Win } from '../../src/rendering/disasters/stage';
import { usedInks, WATER, HIGH } from '../../src/rendering/disasters/scene';
import { PALETTE, RAMPS, ERA_ACCENTS, TINTS } from '../../src/rendering/art/palette';
import type { VisualFx } from '../../src/sim/context';
import type { View } from '../../src/rendering/layers/types';

const KEYS = Object.keys(DISASTER_ART);
/** Land with a sea on the left (x < 10) and hills in a column (x = 24). */
const coast = (size = 48): TileMap => {
  const m = new TileMap(size, size);
  for (let i = 0; i < m.n; i++) { const x = i % size, sea = x < 10; m.terrain[i] = sea ? T.OCEAN : x === 24 ? T.HILLS : T.GRASS; m.elev[i] = sea ? -0.3 : 0.05; }
  return m;
};
const strike = (kind: string, x: number, y: number, r: number, more: Partial<VisualFx> = {}): VisualFx =>
  ({ kind, x, y, t: 5, dur: 5, data: r, ring: r, ...(kind === 'dis.tornado' ? { path: [-3, 0, 3].flatMap((k) => [x + k, y + Math.round(k * 0.3)]) } : {}), ...more });
const all = { x0: -1e6, y0: -1e6, x1: 1e6, y1: 1e6 };
function picture(m: TileMap, f: VisualFx, p: number, tier: 'far' | 'mid' | 'close' = 'mid', zoom = 2): { win: Win; out: Uint32Array } {
  const art = DISASTER_ART[f.kind], box = boxOf(art, sceneOf(f, 0, m), m), win = windowOf(box, all, tier, zoom)!;
  const out = new Uint32Array(win.w * win.h);
  paintWindow(art, sceneOf(f, p, m, win.cell), landOf(m, box.x0, Math.max(0, box.y0), box.x1, box.y1, f.tiles), win, out);
  return { win, out };
}
const inked = (out: Uint32Array) => out.reduce((n, c) => n + (c ? 1 : 0), 0);

describe('disaster painters', () => {
  it('the flood colours only struck low ground: no water, no hill, nothing far from the struck tiles', () => {
    const m = coast(), tiles = new Set<number>();
    for (let y = 17; y <= 23; y++) for (let x = 11; x <= 20; x++) tiles.add(m.idx(x, y));
    const { win, out } = picture(m, strike('dis.flood', 16, 20, 5, { tiles }), 0.5);
    let wet = 0;
    for (let j = 0; j < win.h; j++) for (let i = 0; i < win.w; i++) {
      if (!out[j * win.w + i]) continue;
      wet++;
      const tx = Math.floor((win.x0 + (i + 0.5) * win.cell) / TILE), ty = Math.floor((win.y0 + (j + 0.5) * win.cell) / TILE), k = m.idx(tx, ty);
      expect(m.isLand(k) && m.terrain[k] !== T.HILLS, `${tx},${ty}`).toBe(true);
      expect([...tiles].some((q) => Math.abs((q % m.w) - tx) <= 1 && Math.abs(Math.floor(q / m.w) - ty) <= 1), `${tx},${ty}`).toBe(true);
    }
    expect(wet).toBeGreaterThan(200);
  });

  it.each(KEYS)('%s paints something at its still moment and through its life, the same every time', (kind) => {
    const m = coast(), f = strike(kind, 13, 20, 5); // near the shore, for the wave
    const at = [DISASTER_ART[kind].still, 0.1, 0.5, ...(kind === 'dis.gamma' || kind === 'dis.drought' ? [] : [0.88])];
    for (const p of at) if (!(kind === 'dis.drought' && p < 0.3)) expect(inked(picture(m, f, p).out), `${kind} at ${p}`).toBeGreaterThan(20);
    expect(picture(m, f, 0.5).out).toEqual(picture(m, f, 0.5).out);
    if (kind !== 'dis.drought') expect(picture(m, f, 0.4).out, 'it moves').not.toEqual(picture(m, f, 0.45).out);
  });

  it.each(KEYS)('%s in a corner stays on the map, and never needs more than the cell limit', (kind) => {
    const m = coast();
    for (const [x, y] of [[0, 0], [47, 47], [47, 0]]) {
      const { win } = picture(m, strike(kind, x, y, 14), 0.4);
      expect(win.x0).toBeGreaterThanOrEqual(0);
      expect(win.x0 + win.w * win.cell).toBeLessThanOrEqual(m.w * TILE);
      expect(win.y0 + win.h * win.cell).toBeLessThanOrEqual(m.h * TILE);
      if (!DISASTER_ART[kind].tall) expect(win.y0).toBeGreaterThanOrEqual(0);
    }
    for (const [tier, zoom] of [['far', 0.3], ['mid', 2], ['close', 6]] as const) {
      const { win } = picture(m, strike(kind, 24, 24, 14), 0.4, tier, zoom);
      expect(win.w * win.h).toBeLessThanOrEqual(MAX_CELLS);
    }
  });

  it('a picture that lies still has room for finer cells, up to its own limit', () => {
    const box = { x0: 0, y0: 0, x1: 100, y1: 100 };
    expect(windowOf(box, all, 'close', 6)!.cell).toBe(0.5);
    expect(windowOf(box, all, 'close', 6, STEADY_CELLS)!.cell).toBe(0.25);
  });

  it('an impact of radius 14 is at least three times as wide as one of radius 4', () => {
    const m = coast(96), wide = (r: number) => { const { win, out } = picture(m, strike('dis.impact', 48, 48, r), 0.5); let a = win.w, b = 0; out.forEach((c, k) => { if (c) { a = Math.min(a, k % win.w); b = Math.max(b, k % win.w); } }); return (b - a + 1) * win.cell; };
    expect(wide(14)).toBeGreaterThanOrEqual(3 * wide(4));
  });

  it('up close a cell is a house pixel, at medium zoom one map pixel', () => {
    const box = { x0: 0, y0: 0, x1: 40, y1: 40 };
    expect(windowOf(box, all, 'close', 6)!.cell).toBe(0.25);
    expect(windowOf(box, all, 'mid', 2)!.cell).toBe(1);
    expect(windowOf(box, { x0: 100, y0: 0, x1: 200, y1: 200 }, 'mid', 2)).toBeNull();
  });

  it.each(KEYS.filter((k) => !DISASTER_ART[k].bands && k !== 'dis.gamma'))('%s is drawn in solid shapes: no checkerboard, like the rest of the world (light in the sky may shimmer)', (kind) => {
    const m = coast();
    for (const p of [0.1, 0.3, 0.5, 0.7, 0.92]) {
      const { win, out } = picture(m, strike(kind, 14, 20, 6), p);
      let chequered = 0;
      for (let j = 0; j + 1 < win.h; j++) for (let i = 0; i + 1 < win.w; i++) { const k = j * win.w + i; if (out[k] !== out[k + 1] && out[k] === out[k + win.w + 1] && out[k + 1] === out[k + win.w]) chequered++; }
      expect(chequered / Math.max(400, inked(out)), `${kind} at ${p}`).toBeLessThan(0.03);
    }
  });

  it.each(['dis.eruption', 'dis.nuke', 'dis.impact', 'dis.airburst', 'dis.blast', 'dis.storm', 'dis.rain', 'dis.blizzard', 'dis.hurricane'])('%s goes as it came: it shrinks away', (kind) => {
    const m = coast(), size = [0.6, 0.9, 0.98].map((p) => inked(picture(m, strike(kind, 24, 24, 6), p).out));
    expect(size[1]).toBeLessThan(size[0]);
    expect(size[2]).toBeLessThan(size[0] * 0.45);
  });

  it('uses only colours of the palette', () => {
    const m = coast();
    for (const kind of KEYS) for (const p of [0.05, 0.3, 0.6, 0.9]) picture(m, strike(kind, 16, 20, 5), p);
    const known = new Set([...Object.values(PALETTE), ...Object.values(RAMPS).flat(), ...Object.values(ERA_ACCENTS).flat(), ...Object.values(TINTS)].filter((c): c is string => typeof c === 'string').map((c) => c.toLowerCase()));
    expect(usedInks().filter((c) => !known.has(c))).toEqual([]);
  });

  it('reads water and high ground from the map', () => {
    const land = landOf(coast(), 0, 0, 380, 380);
    expect(land.at(4, 40) & WATER).toBe(WATER);
    expect(land.at(24 * TILE + 3, 40) & HIGH).toBe(HIGH);
    expect(land.shore(60, 100)).toBeLessThan(0);
    expect(land.shore(110, 100)).toBeGreaterThan(0);
  });
});

describe('the stage', () => {
  const g = globalThis as unknown as { document?: unknown; ImageData?: unknown };
  let saved: unknown, savedImage: unknown;
  beforeEach(() => {
    saved = g.document;
    savedImage = g.ImageData;
    g.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ putImageData() {} }) }) };
    g.ImageData = class { data: Uint8ClampedArray; constructor(w: number, h: number) { this.data = new Uint8ClampedArray(w * h * 4); } };
  });
  afterEach(() => { g.document = saved; g.ImageData = savedImage; });
  /** A clock on which every look at the time costs `step` ms (the stage looks once per painted row). */
  const clock = (step: number) => { let t = 0; return () => (t += step); };
  const view = (t: number, reduceMotion = false, dt = 1 / 60): View => {
    const cam = new Camera();
    cam.resize(800, 600); cam.zoom = 2; cam.x = 24 * TILE; cam.y = 24 * TILE;
    return { cam, tier: 'mid', t, dt, reduceMotion } as unknown as View;
  };
  const drawn: unknown[] = [];
  const ctx = { drawImage: (c: unknown) => drawn.push(c) } as unknown as CanvasRenderingContext2D;

  it('painting stops when its share of the frame is used up, and goes on in the next frame', () => {
    const m = coast(), looks = { n: 0 }, stage = new DisasterStage(() => looks.n++ * 0.1), f = strike('dis.flood', 16, 20, 5);
    let frames = 0;
    while (stage.pictures < 1 && frames < 200) {
      const before = looks.n;
      stage.prepare(m, [f], view(frames++ / 60));
      expect(looks.n - before).toBeLessThanOrEqual(PAINT_MS / 0.1 + 3);
    }
    expect(frames).toBeGreaterThan(1);
    expect(stage.pictures).toBe(1);
  });

  it('on a slow device a disaster still moves: long frames give painting its share of the time', () => {
    // a picture costs about 40 ms here and a frame 100 ms: at 3 ms a frame it would change once in 1.4 s
    const m = coast(), run = (dt: number, seconds: number) => {
      const stage = new DisasterStage(clock(0.3)), f = strike('dis.eruption', 24, 24, 4);
      for (let s = 0; s < seconds; s += dt) { stage.prepare(m, [f], view(s, false, dt)); f.t -= dt; }
      return stage.pictures;
    };
    expect(run(0.1, 4)).toBeGreaterThanOrEqual(6);
  });

  it('ten disasters at once all show, and each gets new pictures again and again', () => {
    const m = coast(), stage = new DisasterStage(clock(0.02)), moving = KEYS.filter((k) => !DISASTER_ART[k].steady), fx = Array.from({ length: 10 }, (_, k) => strike(moving[k], 16 + (k % 4) * 4, 14 + k * 2, 3));
    const seen = fx.map(() => new Set<number>());
    for (let frame = 0; frame < 120; frame++) {
      stage.prepare(m, fx, view(frame / 60));
      fx.forEach((f, k) => { seen[k].add(stage.pictureOf(f)); f.t -= 1 / 60; });
      if (frame === 9) { drawn.length = 0; for (const f of fx) stage.draw(ctx, f); expect(drawn.length).toBe(10); }
    }
    for (const s of seen) expect(s.size).toBeGreaterThanOrEqual(6);
  });

  it('Reduce motion paints one still and never again', () => {
    const m = coast(), stage = new DisasterStage(clock(0.02)), f = strike('dis.flood', 16, 20, 4);
    for (let frame = 0; frame < 60; frame++) { stage.prepare(m, [f], view(frame / 60, true)); f.t -= 1 / 60; }
    expect(stage.pictures).toBe(1);
  });

  it('a disaster out of view costs nothing', () => {
    const stage = new DisasterStage(), far = view(0);
    far.cam.x = 5000; far.cam.y = 5000;
    stage.prepare(coast(), [strike('dis.flood', 16, 20, 4)], far);
    expect(stage.pictures).toBe(0);
  });
});
