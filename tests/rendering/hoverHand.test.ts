/**
 * God hand, task 2: the hover hand for every tool. Geometry is checked on the drawn cells (the sprite rasterised, the cast
 * included), at every bob (-k, 0, +k) and every scale. Also: the touch and tool-switch rules, the render clock (bob, flex,
 * reduced motion) and the draw order (the brush ring stays on top). Rendering only: it never touches the sim.
 */
import { describe, it, expect } from 'vitest';
import { TILE } from '../../src/rendering/camera';
import { brushRingFor, grabPhase, handAnchorX, handAnchorY, handFor, hoverHand, PRESS_SECONDS, type HandPose } from '../../src/rendering/handPose';
import type { VisualFx } from '../../src/sim/context';
import { HAND_SPRITES, PRESS_FRAME } from '../../src/rendering/art/hand';
import { handScaleOf } from '../../src/rendering/layers/util';
import { MarksLayer } from '../../src/rendering/layers/marks';
import { POWERS, isPlacingPower } from '../../src/powers/powers';

const POSES: HandPose[] = ['open', 'carry', 'point', 'palm'];
const TILES: [number, number][] = [[0, 0], [5, 7], [40, 20]];
const SCALES = [1, 0.5, 0.2];
const TEAL = '#5fd0c4';
const DESTRUCTIVE = '#e2654e';
const RINGS = [0.6, 1, 3];
const TRANSPARENT = new Set(['.']);

/** Every opaque cell of a pose, over all its frames, as sprite pixels [x, y]. */
function opaqueCells(pose: HandPose): [number, number][] {
  return opaqueIn(HAND_SPRITES[`fx.hand.${pose}`].frames);
}

/** The opaque cells of the given frames (task 3: the grab sprites). */
function opaqueIn(frames: string[][]): [number, number][] {
  const seen = new Set<string>();
  const out: [number, number][] = [];
  for (const frame of frames) {
    frame.forEach((row, y) => [...row].forEach((c, x) => {
      const k = `${x},${y}`;
      if (!TRANSPARENT.has(c) && !seen.has(k)) { seen.add(k); out.push([x, y]); }
    }));
  }
  return out;
}

/** The world rectangle of one sprite pixel: the anchor pixel's column is centred on X and its row stands on Y (atlas.ts). */
function cellRect(X: number, Y: number, k: number, [x, y]: [number, number], { ax = 0, ay = 0 }: { ax?: number; ay?: number }) {
  const x0 = X + (x - ax) * k;
  const y0 = Y + (y - ay) * k;
  return { x0, y0, x1: x0 + k, y1: y0 + k };
}

describe('hover hand geometry (rasterised cells, bob -k, 0, +k)', () => {
  it('no drawn cell of any pose covers the target tile centre', () => {
    for (const pose of POSES) for (const [tx, ty] of TILES) for (const k of SCALES) for (const r of RINGS) for (const b of [-k, 0, k]) {
      const X = handAnchorX(tx);
      const Y = handAnchorY(pose, ty, k, r) + b;
      const cx = tx * TILE + TILE / 2;
      const cy = ty * TILE + TILE / 2;
      for (const cell of opaqueCells(pose)) {
        const c = cellRect(X, Y, k, cell, HAND_SPRITES[`fx.hand.${pose}`]);
        const covers = cx > c.x0 && cx < c.x1 && cy > c.y0 && cy < c.y1;
        expect(covers, `${pose} cell ${cell} at ${tx},${ty} k${k} r${r} bob${b}`).toBe(false);
      }
    }
  });

  it('no drawn cell of a palm enters the brush ring (its inner circle) at any bob or scale', () => {
    for (const [tx, ty] of TILES) for (const k of SCALES) for (const r of RINGS) for (const b of [-k, 0, k]) {
      const X = handAnchorX(tx);
      const Y = handAnchorY('palm', ty, k, r) + b;
      const cx = tx * TILE + TILE / 2;
      const cy = ty * TILE + TILE / 2;
      const R = Math.max(0.5, r) * TILE;
      for (const cell of opaqueCells('palm')) {
        const c = cellRect(X, Y, k, cell, HAND_SPRITES['fx.hand.palm']);
        // the rectangle point nearest the ring centre must lie on or outside the ring's edge
        const nx = Math.min(Math.max(cx, c.x0), c.x1);
        const ny = Math.min(Math.max(cy, c.y0), c.y1);
        expect(Math.hypot(nx - cx, ny - cy), `palm cell ${cell} at ${tx},${ty} k${k} r${r} bob${b}`).toBeGreaterThanOrEqual(R - 1e-9);
      }
    }
  });

  it('at the far tier the drawn hand spans at least 11 x 10 px (today size)', () => {
    for (const pose of POSES) {
      const cells = opaqueCells(pose);
      const xs = cells.map(([x]) => x);
      const ys = cells.map(([, y]) => y);
      expect(Math.max(...xs) - Math.min(...xs) + 1, pose).toBeGreaterThanOrEqual(11);
      expect(Math.max(...ys) - Math.min(...ys) + 1, pose).toBeGreaterThanOrEqual(10);
    }
  });
});

describe('hover hand rules', () => {
  it('a touch hover never shows the hand; a mouse hover does, for every tool', () => {
    expect(hoverHand('spawn_human', 2, true, false).visible).toBe(false);
    expect(hoverHand(null, 2, true, false).visible).toBe(false);
    expect(hoverHand('spawn_human', 2, true, true).visible).toBe(true);
    expect(hoverHand(null, 2, true, true).visible).toBe(true);
  });

  it('the brush ring follows the tool on a switch: brush size for brushes, 0.6 otherwise, hidden for placing tools and inspect', () => {
    const brush = POWERS.find((p) => !isPlacingPower(p.id) && p.kind === 'brush')!.id;
    const tap = POWERS.find((p) => !isPlacingPower(p.id) && p.kind === 'tap')!.id;
    const placing = POWERS.find((p) => isPlacingPower(p.id))!.id;
    expect(brushRingFor(brush, 5, true)).toEqual({ r: 5, visible: true, color: TEAL });
    expect(brushRingFor(tap, 5, true)).toEqual({ r: 0.6, visible: true, color: TEAL });
    expect(brushRingFor(placing, 5, true)).toEqual({ r: 0.6, visible: false, color: TEAL });
    expect(brushRingFor(null, 5, true)).toEqual({ r: 0.6, visible: false, color: TEAL });
    expect(brushRingFor('inspect', 5, true)).toEqual({ r: 0.6, visible: false, color: TEAL });
    expect(brushRingFor(brush, 5, false).visible).toBe(false); // no pointer over the map, no ring
  });

  it('a tool switch with no pointer move gives the new pose and, for brushes, the brush radius', () => {
    const brush = POWERS.find((p) => !isPlacingPower(p.id) && p.kind === 'brush');
    expect(brush).toBeTruthy();
    expect(handFor(brush!.id, 5)).toEqual({ pose: 'palm', ring: 5 });
    const tap = POWERS.find((p) => !isPlacingPower(p.id) && p.kind === 'tap');
    expect(handFor(tap!.id, 5)).toEqual({ pose: 'point', ring: 0.6 });
    expect(handFor('spawn_human', 5)).toEqual({ pose: 'open', ring: 0.6 });
    expect(handFor(null, 5)).toEqual({ pose: 'open', ring: 0.6 });
  });
});

type MarksInternals = { drawHoverHand(ctx: unknown, view: unknown): void; draw(ctx: unknown, view: unknown): void };

/** A marks layer with a recording atlas and set hook; the hand is drawn at the far tier so the scale is 1. */
function harness() {
  const draws: [string, number, number, number][] = [];
  const sets: [string, string][] = [];
  const atlas = { draw: (_c: unknown, id: string, x: number, y: number, frame: number) => { draws.push([id, x, y, frame]); } };
  const layer = new MarksLayer({ fx: [] } as never, atlas as never, ((k: string, v: string) => { sets.push([k, v]); }) as never);
  const ctx = { save() {}, restore() {} };
  const view = (t: number, reduceMotion = false) => ({ t, reduceMotion, tier: 'far', cam: { zoom: 1 } });
  const drawHand = (v: ReturnType<typeof view>) => (layer as unknown as MarksInternals).drawHoverHand(ctx, v);
  return { layer, draws, sets, view, drawHand };
}

describe('hover hand drawing', () => {
  it('an edge tile is still drawn', () => {
    const h = harness();
    h.layer.hand = { x: 0, y: 0, visible: true, label: '', pose: 'open', ring: 0.6 };
    h.drawHand(h.view(0.1));
    expect(h.draws.map((d) => d[0])).toEqual(['fx.hand.open']);
  });

  it('a hidden hand draws nothing and reports off', () => {
    const h = harness();
    h.layer.hand = { x: 3, y: 3, visible: false, label: '', pose: 'palm', ring: 1 };
    h.drawHand(h.view(0.1));
    expect(h.draws).toEqual([]);
    expect(h.sets).toContainEqual(['hand', 'off']);
  });

  it('the set hook reports the pose of the hand it draws (every pose)', () => {
    const h = harness();
    for (const pose of POSES) {
      h.layer.hand = { x: 4, y: 4, visible: true, label: '', pose, ring: 1 };
      h.drawHand(h.view(0.1));
      expect(h.draws.at(-1)?.[0], pose).toBe(`fx.hand.${pose}`);
      expect(h.sets).toContainEqual(['handPose', pose]);
    }
  });

  it('every idle hand breathes through its 8 frames and floats, and never shows the press by itself', () => {
    for (const pose of POSES) {
      const h = harness();
      h.layer.hand = { x: 4, y: 4, visible: true, label: '', pose, ring: 0.6 };
      for (let t = 0; t < 4; t += 0.05) h.drawHand(h.view(t));
      expect([...new Set(h.draws.map((d) => d[3]))].sort(), pose).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
      expect(new Set(h.draws.map((d) => d[2])).size, pose).toBe(3); // up, middle, down
    }
  });

  it('reduced motion holds frame 0 and no bob', () => {
    const h = harness();
    h.layer.hand = { x: 4, y: 4, visible: true, label: '', pose: 'open', ring: 0.6 };
    h.drawHand(h.view(0.125, true));
    h.drawHand(h.view(0.375, true));
    const [a, b] = [h.draws[0], h.draws[1]];
    expect(a[3]).toBe(0);
    expect(b[3]).toBe(0);
    expect(a[2]).toBe(b[2]);
  });

  it('the hand floats once in 2 s and keeps its screen size at every zoom', () => {
    const h = harness();
    h.layer.hand = { x: 4, y: 4, visible: true, label: '', pose: 'open', ring: 0.6 };
    for (const t of [0.5, 1.5, 2.5]) h.drawHand(h.view(t));
    expect(h.draws[0][2]).toBeGreaterThan(h.draws[1][2]);
    expect(h.draws[2][2]).toBe(h.draws[0][2]);
    for (const zoom of [0.5, 2, 9]) expect(handScaleOf({ cam: { zoom } } as never) * zoom).toBe(2);
  });

  it('the brush ring is drawn after the hover hand, so it stays on top', () => {
    const h = harness();
    const order: string[] = [];
    const stubs = ['drawSilhouettes', 'drawHighlight', 'drawSickTowns', 'drawSelection', 'drawBrush', 'drawHoverHand'];
    for (const m of stubs) (h.layer as unknown as Record<string, unknown>)[m] = () => { order.push(m); };
    (h.layer as unknown as MarksInternals).draw({}, h.view(0.1));
    expect(order.indexOf('drawHoverHand')).toBeLessThan(order.indexOf('drawBrush'));
  });
});

describe('god hand task 3: the brush colour, the grab, the press', () => {
  it('a destructive tool shows the red ring from the same rule on a tool switch and on hover', () => {
    const destructive = POWERS.find((p) => p.destructive && p.kind === 'brush')!.id;
    expect(brushRingFor(destructive, 3, true).color).toBe(DESTRUCTIVE);
    expect(brushRingFor(destructive, 3, false).color).toBe(DESTRUCTIVE);
    expect(brushRingFor(null, 3, true).color).toBe(TEAL);
    expect(brushRingFor('spawn_human', 3, true).color).toBe(TEAL);
  });

  it('the grab hand keeps every drawn cell off the target tile centre, at its lowest point and at every bob', () => {
    for (const sprite of ['fx.hand.opening', 'fx.hand.carry'] as const) {
      const cells = opaqueIn(HAND_SPRITES[sprite].frames);
      for (const [tx, ty] of TILES) for (const k of SCALES) for (const r of RINGS) for (const b of [-k, 0, k]) {
        const X = handAnchorX(tx);
        const Y = handAnchorY('open', ty, k, r) + b;
        const cx = tx * TILE + TILE / 2;
        const cy = ty * TILE + TILE / 2;
        for (const cell of cells) {
          const c = cellRect(X, Y, k, cell, HAND_SPRITES[sprite]);
          const covers = cx > c.x0 && cx < c.x1 && cy > c.y0 && cy < c.y1;
          expect(covers, `${sprite} cell ${cell} at ${tx},${ty} k${k} bob${b}`).toBe(false);
        }
      }
    }
  });

  /** A marks layer over a sim with a fx list; the drawn hover hand is read from the atlas calls. */
  function marks(fx: VisualFx[]) {
    const draws: [string, number, number, number][] = [];
    const atlas = { draw: (_c: unknown, id: string, x: number, y: number, frame: number) => { draws.push([id, x, y, frame]); } };
    const layer = new MarksLayer({ fx, w: {} } as never, atlas as never, (() => {}) as never);
    const view = (t: number, reduceMotion = false) => ({ t, dt: 0.05, reduceMotion, tier: 'far', cam: { zoom: 1 } });
    const ctx = { save() {}, restore() {} };
    return { layer, draws, view, drawHand: (v: { t: number; dt: number; reduceMotion: boolean; tier: string; cam: { zoom: number } }) => (layer as unknown as MarksInternals).drawHoverHand(ctx, v) };
  }

  it('while a grab plays within 2 tiles of the pointer, the hover hand is not drawn; farther away it is', () => {
    const near = marks([{ kind: 'fx.grab', x: 5, y: 5, t: 0.5, dur: 0.9 }]);
    near.layer.hand = { x: 4, y: 4, visible: true, label: '', pose: 'open', ring: 0.6 };
    near.drawHand(near.view(0.1));
    expect(near.draws).toEqual([]);
    const far = marks([{ kind: 'fx.grab', x: 9, y: 9, t: 0.5, dur: 0.9 }]);
    far.layer.hand = { x: 4, y: 4, visible: true, label: '', pose: 'open', ring: 0.6 };
    far.drawHand(far.view(0.1));
    expect(far.draws.length).toBe(1);
  });

  it('a tap with a tap tool presses the finger for 150 ms (its own frame, one row lower), then rests', () => {
    expect(PRESS_SECONDS).toBe(0.15);
    const hand = { x: 4, y: 4, visible: true, label: '', pose: 'point' as HandPose, ring: 0.6 };
    const h = marks([]);
    h.layer.hand = hand;
    h.layer.press = PRESS_SECONDS;
    const frames: number[] = [];
    for (const t of [1.0, 1.05, 1.1, 1.15, 1.2]) {
      h.draws.length = 0;
      h.drawHand(h.view(t));
      // the same moment with no press, for the bob's phase
      const r = marks([]);
      r.layer.hand = hand;
      r.drawHand(r.view(t));
      frames.push(h.draws[0][3]);
      expect(h.draws[0][2] - r.draws[0][2]).toBe(frames.at(-1) === PRESS_FRAME ? 2 : 0); // one hand pixel lower while pressed
    }
    expect(frames.map((f) => f === PRESS_FRAME)).toEqual([true, true, true, false, false]); // 3 frames of 50 ms: 150 ms
  });

  it('only the pointing hand presses: a refused placement leaves the open hand at rest', () => {
    const h = marks([]);
    h.layer.hand = { x: 4, y: 4, visible: true, label: '', pose: 'open', ring: 0.6 };
    h.layer.press = PRESS_SECONDS;
    h.drawHand(h.view(1.0));
    expect(h.draws[0][3]).toBeLessThan(PRESS_FRAME);
  });

  it('no finger press under reduced motion', () => {
    const h = marks([]);
    h.layer.hand = { x: 4, y: 4, visible: true, label: '', pose: 'point', ring: 0.6 };
    h.layer.press = PRESS_SECONDS;
    h.drawHand(h.view(1.0, true));
    expect(h.draws[0][3]).toBe(0);
  });

  it('the selection outline pops 1 to 1.15 to 1 while the grab that selected it closes, and not under reduced motion', () => {
    const radius = (fx: VisualFx[], reduce: boolean) => {
      const rx: number[] = [];
      const ctx = {
        save() {}, restore() {}, beginPath() {}, stroke() {}, setLineDash() {},
        ellipse: (_x: number, _y: number, r: number) => { rx.push(r); },
      };
      const sim = { fx, w: { herds: new Map([[1, { x: 5, y: 5 }]]) } };
      const layer = new MarksLayer(sim as never, {} as never, (() => {}) as never);
      layer.selection = { kind: 'herd', id: 1 };
      (layer as unknown as { drawSelection(c: unknown, v: unknown): void }).drawSelection(ctx, { cam: { zoom: 1 }, reduceMotion: reduce });
      return rx[0];
    };
    const base = radius([], false);
    const at = (p: number) => [{ kind: 'fx.grab', x: 9, y: 2, t: 0.9 * (1 - p), dur: 0.9 }] as VisualFx[];
    expect(radius(at(0.2), false) / base).toBeCloseTo(1.15, 9);
    expect(radius(at(0.2), true) / base).toBeCloseTo(1, 9);
    expect(grabPhase(0.2, false).pop).toBeCloseTo(1.15, 9);
  });
});
