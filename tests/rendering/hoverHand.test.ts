/**
 * God hand, task 2: the hover hand for every tool. Geometry (the hand never covers the target tile's centre, a palm stays
 * outside the brush ring, the far-tier size, the edge tiles), the render clock (bob, flex, reduced motion) and the draw
 * order (the brush ring stays on top). Rendering only: it never touches the sim.
 */
import { describe, it, expect } from 'vitest';
import { TILE } from '../../src/rendering/camera';
import { handAnchorY, handBox, type HandPose } from '../../src/rendering/handPose';
import { MarksLayer } from '../../src/rendering/layers/marks';

const POSES: HandPose[] = ['open', 'carry', 'point', 'palm'];
const TILES: [number, number][] = [[0, 0], [5, 7], [40, 20]];
const SCALES = [1, 0.5, 0.2];
const BRUSHES = [0.6, 1, 3];

describe('hover hand geometry', () => {
  it('the hand never covers the target tile centre (every pose, tile, scale and brush size)', () => {
    for (const pose of POSES) for (const [tx, ty] of TILES) for (const k of SCALES) for (const r of BRUSHES) {
      const b = handBox(pose, tx, ty, k, r);
      const cx = tx * TILE + TILE / 2;
      const cy = ty * TILE + TILE / 2;
      const covers = cx > b.x0 && cx < b.x1 && cy > b.y0 && cy < b.y1;
      expect(covers, `${pose} at ${tx},${ty} k${k} r${r}`).toBe(false);
    }
  });

  it('a palm rests outside the brush ring: no point of its box is inside the ring', () => {
    for (const [tx, ty] of TILES) for (const k of SCALES) for (const r of BRUSHES) {
      const b = handBox('palm', tx, ty, k, r);
      const cx = tx * TILE + TILE / 2;
      const cy = ty * TILE + TILE / 2;
      const R = Math.max(0.5, r) * TILE;
      // the box point nearest the ring centre; it must lie on or outside the ring's edge
      const nx = Math.min(Math.max(cx, b.x0), b.x1);
      const ny = Math.min(Math.max(cy, b.y0), b.y1);
      expect(Math.hypot(nx - cx, ny - cy), `palm at ${tx},${ty} k${k} r${r}`).toBeGreaterThanOrEqual(R - 1e-9);
    }
  });

  it('at the far tier the drawn hand is at least 11 x 10 px (today size)', () => {
    for (const pose of POSES) {
      const b = handBox(pose, 3, 3, 1, 1);
      expect(b.x1 - b.x0, pose).toBeGreaterThanOrEqual(11);
      expect(b.y1 - b.y0, pose).toBeGreaterThanOrEqual(10);
    }
  });

  it('the anchor is a pure function of the tile, pose, scale and brush (no per-frame state)', () => {
    expect(handAnchorY('point', 2, 1, 4)).toBe(handAnchorY('point', 2, 1, 4));
    expect(handAnchorY('palm', 2, 1, 1)).not.toBe(handAnchorY('open', 2, 1, 1));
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
    h.layer.hand = { x: 0, y: 0, visible: true, label: '', pose: 'open' };
    h.drawHand(h.view(0.1));
    expect(h.draws.map((d) => d[0])).toEqual(['fx.hand.open']);
  });

  it('a hidden hand draws nothing and reports off', () => {
    const h = harness();
    h.layer.hand = { x: 3, y: 3, visible: false, label: '', pose: 'palm' };
    h.drawHand(h.view(0.1));
    expect(h.draws).toEqual([]);
    expect(h.sets).toContainEqual(['hand', 'off']);
  });

  it('the set hook reports the pose of the hand it draws (every pose)', () => {
    const h = harness();
    for (const pose of POSES) {
      h.layer.hand = { x: 4, y: 4, visible: true, label: '', pose };
      h.drawHand(h.view(0.1));
      expect(h.draws.at(-1)?.[0], pose).toBe(`fx.hand.${pose}`);
      expect(h.sets).toContainEqual(['handPose', pose]);
    }
  });

  it('the finger flex plays frame 1 for 0.3 s in every 4 s', () => {
    const h = harness();
    h.layer.hand = { x: 4, y: 4, visible: true, label: '', pose: 'open' };
    const frameAt = (t: number) => { h.draws.length = 0; h.drawHand(h.view(t)); return h.draws[0][3]; };
    expect(frameAt(0.1)).toBe(1);
    expect(frameAt(1)).toBe(0);
    expect(frameAt(4.1)).toBe(1);
  });

  it('reduced motion holds frame 0 and no bob', () => {
    const h = harness();
    h.layer.hand = { x: 4, y: 4, visible: true, label: '', pose: 'open' };
    h.drawHand(h.view(0.125, true));
    h.drawHand(h.view(0.375, true));
    const [a, b] = [h.draws[0], h.draws[1]];
    expect(a[3]).toBe(0);
    expect(b[3]).toBe(0);
    expect(a[2]).toBe(b[2]);
  });

  it('the bob moves the hand about 2 Hz when motion is allowed', () => {
    const h = harness();
    h.layer.hand = { x: 4, y: 4, visible: true, label: '', pose: 'open' };
    h.drawHand(h.view(0.125));
    h.drawHand(h.view(0.375));
    expect(h.draws[0][2]).not.toBe(h.draws[1][2]);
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
