/**
 * Nation borders up close (owner, 2026-12-24: "Thinner with dark edge"): one house pixel of dark, three of the nation's colour, one
 * of dark, inside the nation's own land. A solid line round every bend; none along the open sea.
 */
import { describe, expect, it } from 'vitest';
import { hash3 } from '../../src/core/rng';
import { borderLines } from '../../src/rendering/borders';
import { OverlayPass } from '../../src/rendering/layers/overlay';
import { Camera, TILE } from '../../src/rendering/camera';
import { T } from '../../src/world/terrain';
import { makeSim } from '../helpers';

const PX = 32, NONE = 0, DARK = 100; // a nation's own number marks its colour
const W = 24;

/** A camera on tile (12, 12) at `px` screen pixels per tile. */
function camAt(px: number): Camera {
  const cam = new Camera();
  cam.resize(801, 599); cam.zoom = px / TILE; cam.x = 12.3 * TILE; cam.y = 12.7 * TILE;
  return cam;
}

/** Grass with owners by `who`, and its borders laid down pixel by pixel. */
function draw(who: (x: number, y: number) => number, sea: (x: number, y: number) => boolean = () => false) {
  const m = makeSim('borders', 64).w.map;
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const i = m.idx(x, y);
    m.terrain[i] = sea(x, y) ? T.OCEAN : T.GRASS;
    m.owner[i] = sea(x, y) ? 0 : who(x, y);
  }
  const at = new Uint8Array((W * PX) ** 2);
  const put = (dark: boolean) => { for (const l of borderLines(m, 0, 0, W - 1, W - 1)) if (l.dark === dark) for (let y = l.y; y < l.y + l.h; y++) for (let x = l.x; x < l.x + l.w; x++) if (x < W * PX && y < W * PX) at[y * W * PX + x] = dark ? DARK : m.owner[l.tile]; };
  put(true); put(false);
  return { m, px: (x: number, y: number) => at[y * W * PX + x] };
}

describe('nation borders up close', () => {
  it('is dark, three pixels of colour, dark on each side of a border between two nations', () => {
    const { px } = draw((x) => (x < 10 ? 1 : 2));
    const row = Array.from({ length: 14 }, (_, k) => px(10 * PX - 7 + k, 300));
    expect(row).toEqual([NONE, NONE, DARK, 1, 1, 1, DARK, DARK, 2, 2, 2, DARK, NONE, NONE]);
  });

  it('stands on the nation\'s own land against free land, and not at all along the open sea', () => {
    const { px } = draw((x) => (x >= 5 && x < 10 ? 1 : 0), (x) => x < 5);
    expect(Array.from({ length: 6 }, (_, k) => px(5 * PX + k, 300))).toEqual([0, 0, 0, 0, 0, 0]);
    expect([px(10 * PX - 1, 300), px(10 * PX - 2, 300), px(10 * PX, 300)]).toEqual([DARK, 1, NONE]);
  });

  it('is one unbroken line round every bend, with dark on both sides of the colour', () => {
    for (let s = 0; s < 6; s++) {
      // a ragged country without holes or diagonal gaps: columns of random height on one base
      const top = Array.from({ length: W }, (_, x) => 4 + (hash3(x >> 1, s, 5) % 9));
      const { px } = draw((x, y) => (x >= 3 && x < W - 3 && y >= top[x] && y < W - 3 ? 1 : 0));
      const S = W * PX, seen = new Uint8Array(S * S), stack: number[] = [];
      let colour = 0, bare = 0;
      for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) {
        if (px(x, y) !== 1) continue;
        colour++;
        if (!stack.length) { stack.push(y * S + x); seen[y * S + x] = 1; }
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (px(x + a, y + b) === NONE) bare++;
      }
      let joined = 0;
      while (stack.length) {
        const k = stack.pop()!; joined++;
        for (const j of [k + 1, k - 1, k + S, k - S]) if (!seen[j] && px(j % S, Math.floor(j / S)) === 1) { seen[j] = 1; stack.push(j); }
      }
      expect({ s, bare, joined }).toEqual({ s, bare: 0, joined: colour });
      expect(colour).toBeGreaterThan(1000);
    }
  });

  it('follows land that changes hands: the kept lines go when the overlay repaints', () => {
    const { m } = draw((x) => (x < 10 ? 1 : 2));
    const overlay = { mode: 'political', canvas: {}, update: () => 0, hasBorders: true, repaints: 1, lineColor: () => '#111111' };
    const pass = new OverlayPass({ w: { map: m }, chunksX: 4, chunksY: 4 } as any, overlay as any);
    const count = (): number => {
      let n = 0;
      pass.draw({ alpha: 1, image: () => {}, rect: () => { n++; } } as any, {} as any, { dt: 1, quality: 'high', cam: camAt(32), dpr: 1, tier: 'close', closeAlpha: 1, vis: [0, 0, W - 1, W - 1] } as any);
      return n;
    };
    const before = count();
    expect(before).toBeGreaterThan(0);
    m.owner[m.idx(4, 4)] = 2; // an enclave: four sides on each side of its border
    overlay.repaints++;
    expect(count()).toBe(before + 16);
  });

  it('is drawn over the map at the close view only; farther out the wide line of the overlay stays', () => {
    const { m } = draw((x) => (x < 10 ? 1 : 2));
    const rects = (closeAlpha: number, mode = 'political') => {
      const out: { x: number; w: number; color: string; a: number }[] = [];
      const sink = { alpha: 1, image: () => {}, rect(x: number, _y: number, w: number, _h: number, color: string) { out.push({ x, w, color, a: this.alpha }); } };
      const overlay = { mode, canvas: {}, update: () => 0, hasBorders: mode === 'political', lineColor: (i: number) => (m.owner[i] === 1 ? '#111111' : '#222222') };
      new OverlayPass({ w: { map: m }, chunksX: 4, chunksY: 4 } as any, overlay as any).draw(sink as any, {} as any, { dt: 1, quality: 'high', cam: camAt(32), dpr: 1, tier: closeAlpha ? 'close' : 'mid', closeAlpha, vis: [0, 0, W - 1, W - 1] } as any);
      expect(sink.alpha).toBe(1);
      return out;
    };
    expect(rects(0)).toEqual([]);
    expect(rects(1, 'population')).toEqual([]);
    const shown = rects(0.5);
    expect(shown.every((r) => r.a === 0.5)).toBe(true);
    const west = shown.find((r) => r.color === '#111111')!;
    expect(west.x).toBeCloseTo(10 * TILE - (4 * TILE) / PX, 0);
    expect(west.w).toBeCloseTo((3 * TILE) / PX, 6);
  });

  it('lies on whole screen pixels at any zoom, so Canvas and WebGL draw the same crisp line', () => {
    const { m } = draw((x) => (x < 10 ? 1 : 2));
    const overlay = { mode: 'political', canvas: {}, update: () => 0, hasBorders: true, repaints: 1, lineColor: () => '#111111' };
    for (const [px, dpr] of [[22.7, 1], [33.4, 1.25], [47.9, 3]]) {
      const cam = camAt(px), off: number[] = [];
      const sink = { alpha: 1, image: () => {}, rect(x: number, y: number, w: number, h: number) { for (const [a, b] of [[x, y], [x + w, y + h]]) for (const s of cam.worldToScreen(a, b)) off.push(Math.abs(s * dpr - Math.round(s * dpr))); } };
      new OverlayPass({ w: { map: m }, chunksX: 4, chunksY: 4 } as any, overlay as any).draw(sink as any, {} as any, { dt: 1, quality: 'high', cam, dpr, tier: 'close', closeAlpha: 1, vis: [0, 0, W - 1, W - 1] } as any);
      expect(off.length).toBeGreaterThan(0);
      expect(Math.max(...off)).toBeLessThan(1e-6);
    }
  });
});
