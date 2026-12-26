/**
 * The one look of smoke, fire, dust and cloud: round puffs with a dark outline, lit from the top left in four flat tones, like
 * the trees and houses of the world. Every blast and every cloud is built from them, and they come and go by growing and shrinking.
 */
import { clamp, inks, norm, type Scene } from './scene';

/** Outline, shade, middle, light and top tone. */
export type Tones = readonly number[];
const tones = (...hexes: [string, string, string, string, string]): Tones => inks(hexes);
export const WHITE_HOT = tones('#e8762b', '#f6a945', '#f8e889', '#ffffff', '#ffffff');
export const FLAME = tones('#9b2730', '#e8762b', '#f6a945', '#f8e889', '#ffffff');
export const EMBER = tones('#2c1018', '#9b2730', '#d34a3b', '#e8762b', '#f6a945');
export const SOOT = tones('#120d17', '#2b2534', '#4b4455', '#716a7a', '#9d96a3');
export const ASH = tones('#2b2534', '#716a7a', '#9d96a3', '#c8c2c9', '#edeaec');
export const DUST = tones('#794a2b', '#ab9d88', '#d2c6b0', '#ebe3d4', '#f6eedb');
export const STORM = tones('#120d17', '#34445a', '#4f637a', '#6f8298', '#93a4b6');
export const RAIN = tones('#34445a', '#93a4b6', '#c8c2c9', '#edeaec', '#ffffff');
export const SNOW = tones('#6f8298', '#c4ecfa', '#edeaec', '#ffffff', '#ffffff');
export const HURRICANE = tones('#6f8298', '#93a4b6', '#c8c2c9', '#edeaec', '#ffffff');
/** Splinters and clods of earth. */
export const BITS = tones('#2f1c13', '#51301e', '#794a2b', '#a16a3b', '#c99159');
/** From white heat (0) to cold ash (1): the steps every fire cools through. */
const COOLING = [WHITE_HOT, FLAME, EMBER, SOOT, ASH];
export const cooling = (heat: number): Tones => COOLING[Math.min(4, Math.max(0, Math.floor(heat * 5)))];

/** `floor`: a cloud's flat underside (world px). */
export interface Puff { x: number; y: number; r: number; tones: Tones; floor?: number }

/** A big puff is a head of smaller ones (its middle and a crown of five), so a great cloud has as much detail as a small one. */
const BIG = 9;
const CROWN = [[0.52, 0.34], [-0.5, 0.36], [0.44, -0.4], [-0.42, -0.42], [0, -0.62]] as const;
function split(p: Puff, out: Puff[]): void {
  if (p.r <= BIG) { out.push(p); return; }
  out.push({ ...p, r: p.r * 0.8 });
  for (const [a, b] of CROWN) split({ ...p, x: p.x + a * p.r, y: p.y + b * p.r, r: p.r * 0.5 }, out);
}

/** Puffs from back to front as a painter. `inside` tells whether a world px is covered (for a shadow on the ground). */
export function puffs(s: Scene, list: readonly Puff[]): { at(x: number, y: number): number; inside(x: number, y: number): boolean } {
  const all: Puff[] = [], line = s.cell;
  for (const p of list) if (p.r > s.cell * 0.7) split(p, all);
  if (!all.length) return { at: () => 0, inside: () => false };
  // a coarse grid: each square knows the puffs that touch it, front ones first
  const B = 8;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of all) { const e = p.r + line; x0 = Math.min(x0, p.x - e); x1 = Math.max(x1, p.x + e); y0 = Math.min(y0, p.y - e); y1 = Math.max(y1, p.y + e); }
  const w = Math.floor((x1 - x0) / B) + 1, h = Math.floor((y1 - y0) / B) + 1, grid: Puff[][] = Array.from({ length: w * h }, () => []);
  for (let k = all.length - 1; k >= 0; k--) {
    const p = all[k], e = p.r + line, i1 = ((p.x + e - x0) / B) | 0, j1 = ((p.y + e - y0) / B) | 0;
    for (let j = ((p.y - e - y0) / B) | 0; j <= j1; j++) for (let i = ((p.x - e - x0) / B) | 0; i <= i1; i++) grid[j * w + i].push(p);
  }
  const near = (x: number, y: number): readonly Puff[] | null => (x < x0 || y < y0 || x >= x1 || y >= y1 ? null : grid[(((y - y0) / B) | 0) * w + (((x - x0) / B) | 0)]);
  return {
    at(x, y) {
      const here = near(x, y);
      if (!here) return 0;
      let edge = 0;
      for (const p of here) {
        const a = x - p.x, b = y - p.y, d = a * a + b * b, over = p.floor === undefined ? -1 : y - p.floor;
        if (d < p.r * p.r && over < 0) {
          const v = norm(a + p.r * 0.32, b + p.r * 0.4) / p.r; // how far from the lit spot
          return p.tones[v < 0.34 && p.r > 3 * line ? 4 : v < 0.92 ? 3 : v < 1.26 ? 2 : 1];
        }
        if (!edge && over < line && d < (p.r + line) * (p.r + line)) edge = p.tones[0];
      }
      return edge;
    },
    inside(x, y) {
      for (const p of near(x, y) ?? []) if ((x - p.x) ** 2 + (y - p.y) ** 2 < p.r * p.r && !(p.floor !== undefined && y > p.floor)) return true;
      return false;
    },
  };
}

/** 0..1..0 over a life: it swells quickly, stays, and shrinks away at the end. */
export const swell = (k: number, grow = 0.2, shrink = 0.25): number => (k <= 0 || k >= 1 ? 0 : Math.min(1, clamp(k / grow) * 1.05, clamp((1 - k) / shrink)));

/** Puffs that leave a source one after another: every `every` s from `from` to `until`, each living `life` s. Oldest first. */
export function stream(t: number, from: number, until: number, every: number, life: number, make: (age: number, n: number) => Puff): Puff[] {
  const out: Puff[] = [];
  for (let n = Math.max(0, Math.ceil((t - life - from) / every)); from + n * every <= Math.min(t, until); n++) out.push(make((t - from - n * every) / life, n));
  return out;
}

/** Dust thrown outwards over the ground: a flat ring of puffs, `k` 0..1 from the first burst until it settles. */
export function dustRing(cx: number, cy: number, r: number, k: number, count = 26, kind: Tones = DUST): Puff[] {
  if (k <= 0 || k >= 1) return [];
  const far = r * (0.25 + 0.95 * Math.sqrt(k)), size = r * 0.17 * swell(k, 0.12, 0.9);
  return Array.from({ length: count }, (_, i) => {
    const a = ((i + 0.5 + 0.35 * Math.sin(i * 3.7)) / count) * 2 * Math.PI, wobble = 1 + 0.13 * Math.sin(i * 2.4);
    return { x: cx + Math.cos(a) * far * wobble, y: cy + Math.sin(a) * far * 0.55 * wobble, r: size * (1 + 0.42 * Math.sin(i * 5.1)), tones: kind };
  }).sort((a, b) => a.y - b.y);
}
