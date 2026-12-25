/**
 * The god hand (owner 2026-12-24: simple and chunky, in colours the player picks). Our own drawing: three fat fingers, a
 * thumb and a rolled cuff, flat shades and one dark outline. A pose is a small skeleton, so poses blend into each other and
 * the fingers move. Each colour is a palette over the same frames. Rendering only.
 */
import type { SpriteDef } from './types';

/** The eight tones of a hand: light, middle, dark, seam, outline, then the cuff's light, middle and dark. */
const TONES = {
  gold: ['#fff3a6', '#ffd44a', '#eda22a', '#b86d18', '#54270c', '#ffffff', '#f0e6d2', '#c4b08e'],
  white: ['#ffffff', '#e9ecf5', '#b9c1d8', '#8d96b4', '#2a2f4a', '#ffd968', '#eeb133', '#b87a1c'],
  sky: ['#d6fbff', '#7fdcf7', '#429fdd', '#2b68b0', '#15284f', '#ffffff', '#dfeaf6', '#a4b8d2'],
  violet: ['#f4dcff', '#cf9cf5', '#9a63d8', '#6a3fa8', '#2c1750', '#ffe48a', '#f0b93c', '#b87d22'],
  mint: ['#dcffd9', '#8eeb9b', '#46b873', '#2a7f58', '#103a30', '#ffffff', '#e8f0e0', '#a9bfa2'],
} as const;
export type HandColour = keyof typeof TONES;
export const HAND_COLOURS = Object.keys(TONES) as HandColour[];

/** Palette keys of the eight tones, in TONES order; each hand sprite carries its own colours for them. */
const KEYS = ['7', '6', '5', '3', '0', '4', '2', '1'] as const;
const [LIT, MID, DARK, SEAM, OUT, CUFF_LIT, CUFF, CUFF_DARK] = KEYS;

type P = readonly [number, number];
type Finger = readonly [P, P, P];
/** Index, middle, little finger and thumb: base, joint and tip, in px from the middle of the hand. */
type Pose = readonly [index: Finger, middle: Finger, little: Finger, thumb: Finger];
const POSES = {
  open: [[[-3.5, 1], [-5.5, 5], [-6.5, 8.5]], [[0.5, 3], [0.5, 7], [0.5, 10.5]], [[4.5, 1], [6.5, 4.5], [7.5, 7.5]], [[-4.5, -3], [-8.5, -1.5], [-11.5, 0.5]]],
  carry: [[[-3.5, 1], [-3.5, 5], [-3.5, 7.5]], [[0.5, 2], [1.5, 5.5], [0.5, 7.5]], [[4.5, 1], [5.5, 3.5], [4.5, 5.5]], [[-4.5, -3], [-8.5, 0.5], [-7.5, 5.5]]],
  point: [[[-3.5, 1], [-3.5, 7], [-3.5, 12.5]], [[0.5, 2], [0.5, 3.5], [0.5, 4.5]], [[4.5, 1], [4.5, 2.5], [4.5, 3.5]], [[-4.5, -3], [-8.5, -1.5], [-9.5, 1.5]]],
  palm: [[[-3.5, 1], [-4.5, 5], [-4.5, 7.5]], [[0.5, 3], [0.5, 7], [0.5, 9.5]], [[4.5, 1], [5.5, 4.5], [5.5, 7.5]], [[-4.5, -3], [-8.5, -3], [-11.5, -2.5]]],
} satisfies Record<string, Pose>;

const W = 28, H = 28, OX = 15, OY = 11;
/** Fingers sit on half pixels, so every one is 4 px wide with a round tip wherever it moves. */
const snap = (v: number): number => Math.floor(v) + 0.5;
const mix = (a: Pose, b: Pose, t: number): Pose => a.map((f, i) => f.map((p, j) => [p[0] + (b[i][j][0] - p[0]) * t, p[1] + (b[i][j][1] - p[1]) * t])) as unknown as Pose;
/** The fingers move by (dx, dy) at the tip and half of it at the joint. */
const sway = (a: Pose, by: (finger: number) => P): Pose => a.map((f, i) => { const [dx, dy] = by(i); return [f[0], [f[1][0] + dx / 2, f[1][1] + dy / 2], [f[2][0] + dx, f[2][1] + dy]]; }) as unknown as Pose;

function paint(pose: Pose): string[] {
  const c: string[] = new Array(W * H).fill('.');
  /** A rounded bar through the points, lit from the top left; where it lies over the hand, its edge is a seam. */
  const bar = (pts: readonly P[], r: number, tones: readonly [string, string, string], seam?: string): void => {
    const hit = new Map<number, string>();
    const xs = pts.map((p) => p[0] + OX), ys = pts.map((p) => p[1] + OY);
    for (let y = Math.max(0, Math.floor(Math.min(...ys) - r)); y < Math.min(H, Math.max(...ys) + r + 1); y++) for (let x = Math.max(0, Math.floor(Math.min(...xs) - r)); x < Math.min(W, Math.max(...xs) + r + 1); x++) {
      let best = 2, nx = 0, ny = 0;
      for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, ay] = pts[i], bx = pts[i + 1][0] - ax, by = pts[i + 1][1] - ay, px = x - OX - ax, py = y - OY - ay;
        const t = Math.max(0, Math.min(1, (px * bx + py * by) / (bx * bx + by * by || 1)));
        const ex = (px - bx * t) / r, ey = (py - by * t) / r, d = Math.hypot(ex, ey);
        if (d < best) [best, nx, ny] = [d, ex, ey];
      }
      if (best > 1) continue;
      const light = -nx * 0.8 - ny * 0.55;
      hit.set(y * W + x, tones[light > 0.6 ? 0 : light < -0.74 ? 2 : 1]);
    }
    if (seam) for (const k of hit.keys()) for (const d of [1, -1, W, -W]) if (!hit.has(k + d) && c[k + d] !== '.') c[k + d] = seam;
    for (const [k, v] of hit) c[k] = v;
  };
  const skin = [LIT, MID, DARK] as const, R = 2.12;
  bar([[-1.5, -2.5], [2.5, -2.5]], 5.1, skin); // the round back of the hand
  for (const i of [2, 1, 0, 3]) bar(pose[i].map(([x, y]) => [snap(x), snap(y)] as const), R, skin, SEAM);
  bar([[-3.5, -7.5], [4.5, -7.5]], R, [CUFF_LIT, CUFF, CUFF_DARK], OUT);
  const body = c.slice(), solid = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && body[y * W + x] !== '.';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!solid(x, y) && (solid(x + 1, y) || solid(x - 1, y) || solid(x, y + 1) || solid(x, y - 1))) c[y * W + x] = OUT;
  return Array.from({ length: H }, (_, y) => c.slice(y * W, (y + 1) * W).join(''));
}

/** Frames of an idle hand: one slow breath, the fingers a little behind each other. */
export const BREATH = 8;
/** Frames from the closed to the open hand. */
export const OPENING = 6;
/** The pointing hand's extra frame: the finger pushed down. */
export const PRESS_FRAME = BREATH;
export const HAND_FPS = 6;

const wave = (i: number, finger: number): number => Math.sin((2 * Math.PI * i) / BREATH - finger * 0.8);
const SIDE = [-1, 0, 1, -1]; // the way each finger spreads
const breathe = (pose: Pose, of: (i: number, finger: number) => P): string[][] => Array.from({ length: BREATH }, (_, i) => paint(sway(pose, (f) => (i ? of(i, f) : [0, 0]))));

const FRAMES: Record<string, string[][]> = {
  open: breathe(POSES.open, (i, f) => [SIDE[f] * wave(i, f) * 0.9, wave(i, f) * 1.1]),
  carry: breathe(POSES.carry, (i, f) => [0, f === 3 ? 0 : wave(i, f) * 0.8]),
  opening: Array.from({ length: OPENING }, (_, i) => paint(mix(POSES.carry, POSES.open, i / (OPENING - 1)))),
  point: [...breathe(POSES.point, (i, f) => (f === 0 ? [0, 0] : [0, wave(i, f) * 1.1])), paint(sway(POSES.point, (f) => [0, f === 0 ? 1 : -0.6]))],
  palm: breathe(POSES.palm, (i, f) => [0, wave(i, f) * (f === 3 ? 0.6 : 1.1)]),
};
/** The lowest drawn row over all frames of a pose. */
const lowest = (frames: string[][]): number => Math.max(...frames.map((f) => f.reduce((low, r, y) => (/[^.]/.test(r) ? y : low), 0)));
/** The point under the hand: the pointing finger's tip, else below the middle finger. Opening and closing keep the open hand's, so the hand stays put. */
const ANCHOR: Record<string, { ax: number; ay: number }> = { point: { ax: OX - 3, ay: lowest(FRAMES.point.slice(0, BREATH)) }, palm: { ax: OX + 1, ay: lowest(FRAMES.palm) } };
const OPEN_ANCHOR = { ax: OX + 1, ay: lowest(FRAMES.open) };

export const HAND_SPRITES: Record<string, SpriteDef> = Object.fromEntries(HAND_COLOURS.flatMap((colour) => {
  const palette = Object.fromEntries(KEYS.map((k, i) => [k, TONES[colour][i]]));
  return Object.entries(FRAMES).map(([pose, frames]) => [handSpriteId(pose, colour), { w: W, h: H, frames, palette, fps: HAND_FPS, ...(ANCHOR[pose] ?? OPEN_ANCHOR) }]);
}));

/** A pose's sprite in a colour; gold is the plain name. */
export function handSpriteId(pose: string, colour: HandColour = 'gold'): string {
  return colour === 'gold' ? `fx.hand.${pose}` : `fx.hand.${pose}.${colour}`;
}
