/**
 * God hand, task 2: the hover hand for every tool. Geometry is checked on the drawn cells (the sprite rasterised, the cast
 * included), at every bob (-k, 0, +k) and every scale. Also: the touch and tool-switch rules, the render clock (bob, flex,
 * reduced motion) and the draw order (the brush ring stays on top). Rendering only: it never touches the sim.
 */
import { describe, it, expect } from 'vitest';
import { TILE } from '../../src/rendering/camera';
import { brushRingFor, handAnchorX, handAnchorY, handFor, hoverHand, HAND_SPRITE, type HandPose } from '../../src/rendering/handPose';
import { HAND_SPRITES } from '../../src/rendering/art/hand';
import { MarksLayer } from '../../src/rendering/layers/marks';
import { POWERS, isPlacingPower } from '../../src/powers/powers';

const POSES: HandPose[] = ['open', 'carry', 'point', 'palm'];
const TILES: [number, number][] = [[0, 0], [5, 7], [40, 20]];
const SCALES = [1, 0.5, 0.2];
const RINGS = [0.6, 1, 3];
const TRANSPARENT = new Set(['.']); // '¤' is the see-through cast (drawn at KEY_ALPHA): it counts

/** Every opaque cell of a pose, over all its frames (the soft cast counts), as sprite pixels [x, y]. */
function opaqueCells(pose: HandPose): [number, number][] {
  const seen = new Set<string>();
  const out: [number, number][] = [];
  for (const frame of HAND_SPRITES[HAND_SPRITE[pose]].frames) {
    frame.forEach((row, y) => [...row].forEach((c, x) => {
      const k = `${x},${y}`;
      if (!TRANSPARENT.has(c) && !seen.has(k)) { seen.add(k); out.push([x, y]); }
    }));
  }
  return out;
}

/** The world rectangle of one sprite pixel: the sprite is anchored at its bottom centre (x 10, y 19 of 20). */
function cellRect(X: number, Y: number, k: number, [x, y]: [number, number]) {
  const x0 = X + (x - 10) * k;
  const y0 = Y + (y - 19) * k;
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
        const c = cellRect(X, Y, k, cell);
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
        const c = cellRect(X, Y, k, cell);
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
    expect(brushRingFor(brush, 5, true)).toEqual({ r: 5, visible: true });
    expect(brushRingFor(tap, 5, true)).toEqual({ r: 0.6, visible: true });
    expect(brushRingFor(placing, 5, true)).toEqual({ r: 0.6, visible: false });
    expect(brushRingFor(null, 5, true)).toEqual({ r: 0.6, visible: false });
    expect(brushRingFor('inspect', 5, true)).toEqual({ r: 0.6, visible: false });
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

  it('the finger flex plays frame 1 for 0.3 s in every 4 s', () => {
    const h = harness();
    h.layer.hand = { x: 4, y: 4, visible: true, label: '', pose: 'open', ring: 0.6 };
    const frameAt = (t: number) => { h.draws.length = 0; h.drawHand(h.view(t)); return h.draws[0][3]; };
    expect(frameAt(0.1)).toBe(1);
    expect(frameAt(1)).toBe(0);
    expect(frameAt(4.1)).toBe(1);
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

  it('the bob moves the hand about 2 Hz when motion is allowed', () => {
    const h = harness();
    h.layer.hand = { x: 4, y: 4, visible: true, label: '', pose: 'open', ring: 0.6 };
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
