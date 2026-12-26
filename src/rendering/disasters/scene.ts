/** What a disaster painter works from: the scene, the land under it, and packed colours. Pure (no canvas, no simulation). */
import { dither } from './noise';

/** Tile facts a painter asks for (bits). */
export const WATER = 1, HIGH = 2, BUILT = 4, OUTSIDE = 8, WORKED = 16;

export interface Land {
  /** The bits of the tile under a world px. */
  at(x: number, y: number): number;
  /** 0..1: how much of the struck ground lies round a world px (soft edges from whole tiles). */
  struck(x: number, y: number): number;
  /** World px from the shore: positive on land, negative at sea (at most 60 either way). */
  shore(x: number, y: number): number;
}

export interface Scene {
  /** The centre and the radius of the strike, world px. */
  cx: number;
  cy: number;
  r: number;
  /** Progress 0..1 and seconds since the strike. */
  p: number;
  t: number;
  /** World px per painted cell. */
  cell: number;
  /** South of the equator: storms turn the other way. */
  south: boolean;
  /** A tornado's path: x, y pairs in world px. */
  path?: readonly number[];
}

/** Sets a picture up, then gives the packed colour (0 = nothing) of each world px. */
export type Painter = (s: Scene, land: Land) => (x: number, y: number) => number;

const packed = new Map<string, number>();
/** A palette colour as a canvas word (alpha, blue, green, red). */
export function ink(hex: string, alpha = 255): number {
  const key = hex + alpha;
  let v = packed.get(key);
  if (v === undefined) {
    v = ((Math.round(alpha) << 24) | (parseInt(hex.slice(5, 7), 16) << 16) | (parseInt(hex.slice(3, 5), 16) << 8) | parseInt(hex.slice(1, 3), 16)) >>> 0;
    packed.set(key, v);
  }
  return v;
}
/** Every colour the painters have used (a test checks them against the palette). */
export const usedInks = (): string[] => [...new Set([...packed.keys()].map((k) => k.slice(0, 7)))];
export const inks = (hexes: readonly string[], alpha = 255): number[] => hexes.map((h) => ink(h, alpha));
/** The same colour at another opacity, in 16 steps. */
export const fadeInk = (c: number, k: number): number => {
  const a = Math.round(((c >>> 24) * Math.round(clamp(k) * 16)) / 16);
  return a <= 0 ? 0 : ((c & 0xffffff) | (a << 24)) >>> 0;
};

/** One see-through colour laid over another. */
export const over = (top: number, under: number): number => {
  const a = top >>> 24, b = ((under >>> 24) * (255 - a)) / 255, n = a + b;
  if (!b || !n) return top || under;
  const u = a / n, v = 1 - u;
  return ((((n + 0.5) | 0) << 24) | (((((top >>> 16) & 255) * u + ((under >>> 16) & 255) * v) | 0) << 16) | (((((top >>> 8) & 255) * u + ((under >>> 8) & 255) * v) | 0) << 8) | (((top & 255) * u + (under & 255) * v) | 0)) >>> 0;
};

/** The length of a vector (Math.hypot is many times slower, and the painters ask for every cell). */
export const norm = (a: number, b: number): number => Math.sqrt(a * a + b * b);
export const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);
/** Rises to 1 by `a` and falls to 0 from `b`. */
export const env = (p: number, a: number, b: number): number => clamp(Math.min(p / a, (1 - p) / (1 - b)));
/** The dither of a world px on the scene's cells. */
export const ditherOf = (s: Scene) => {
  const k = 1 / s.cell;
  return (x: number, y: number): number => dither((x * k + 65536) | 0, (y * k + 65536) | 0);
};
