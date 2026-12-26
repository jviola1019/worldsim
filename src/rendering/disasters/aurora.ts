/**
 * The northern and southern lights of a solar storm: curtains over the cold ends of the map, part of the map like any other
 * disaster. Colours as in nature: green oxygen light, a pink lower edge, violet tops; a superflare's reach higher and turn red.
 */
import type { TileMap } from '../../world/tilemap';
import { hash01 } from './noise';
import { clamp, ditherOf, env, ink, over, type Painter } from './scene';

const COLD = 5; // C, the mean of a map's edge row
const MIN_ROWS = 8, MAX_ROWS = 20;

/** The rows [from, to) at the top and the bottom of the map that lie in its coldest quarter; none at an end that is not cold. */
export function coldBands(m: TileMap): [number, number][] {
  const mean = Array.from({ length: m.h }, (_, y) => { let s = 0; for (let x = 0; x < m.w; x++) s += m.temp[y * m.w + x]; return s / m.w; });
  const quarter = [...mean].sort((a, b) => a - b)[m.h >> 2], most = Math.max(MIN_ROWS, Math.min(MAX_ROWS, m.h >> 3));
  const rows = (at: (k: number) => number): number => {
    if (at(0) >= COLD) return 0;
    let n = 1;
    while (n < most && (n < MIN_ROWS || at(n) <= quarter)) n++;
    return n;
  };
  const top = rows((k) => mean[k]), bottom = rows((k) => mean[m.h - 1 - k]);
  return [...(top ? [[0, top] as [number, number]] : []), ...(bottom ? [[m.h - bottom, m.h] as [number, number]] : [])];
}

const PINK = '#e0609c', PALE = '#c6ffd8', GREEN = '#3fe08a', DEEP = '#1f9a6c', VIOLET = '#8a3f9e', NIGHT = '#4a1f5c';

/** The colour of the light at a share of a curtain's height (below 0: under its lower edge). */
export function tintAt(k: number, strength: number): string {
  if (k < 0) return PINK;
  if (strength > 1) return k < 0.04 ? PALE : k < 0.3 ? GREEN : k < 0.4 ? DEEP : k < 0.62 ? '#d34a3b' : k < 0.82 ? '#9b2730' : VIOLET;
  return k < 0.04 ? PALE : k < 0.42 ? GREEN : k < 0.66 ? DEEP : k < 0.86 ? VIOLET : NIGHT;
}

const UNIT = 2.4; // world px: the width of the finest rays
const STEPS = 6, SHADES = 32;
const wave = (x: number, s: number): number => { const i = Math.floor(x), f = x - i, a = hash01(i, s, 80); return a + (hash01(i + 1, s, 80) - a) * f * f * (3 - 2 * f); };

/** Two curtains, one behind the other, over a darkened sky. The scene's centre line is the lower end of the band, its radius the band's height. */
export const aurora = (strength: number): Painter => (s) => {
  const { cy, r, t } = s, dith = ditherOf(s), show = env(s.p, 0.12, 0.8), n = Math.ceil((2 * s.cx) / s.cell) + 2;
  const sway = r * 0.13, tallest = Math.min(r * 0.95, 120 * strength), hem0 = cy - r * 0.04 - sway;
  // one entry per column and curtain: the row of its lower edge, its height, its brightness (filled when first asked for)
  const hem = new Float32Array(n * 2), tall = new Float32Array(n * 2), glow = new Float32Array(n * 2).fill(-1);
  const column = (i: number, back: number, x: number): number => {
    const k = i * 2 + back;
    if (glow[k] < 0) {
      const u = x / UNIT + back * 300 + (s.south ? 900 : 0), q = back * 40;
      const ray = wave(u / 1.6 + t * 0.9, q) * 0.55 + wave(u / 5 - t * 0.6, q + 1) * 0.45, patch = clamp(wave(u / 26 + t * 0.1, q + 2) * 1.7 - 0.22 * (2 - strength));
      hem[k] = hem0 - back * r * 0.14 + (Math.sin(u / 31 + t * 0.12 + back * 2) * 0.6 + Math.sin(u / 13 - t * 0.21 + back) * 0.25 + (wave(u / 9 + t * 0.25, q + 3) - 0.5) * 0.3) * sway;
      tall[k] = tallest * (0.5 + 0.5 * ray) * (0.7 + 0.3 * patch);
      glow[k] = patch * (0.7 + 0.55 * ray) * show * Math.min(1.3, strength) * (back ? 0.7 : 1);
    }
    return k;
  };
  // the colours by height (a row below the lower edge, then SHADES up to the top) and step of light
  const light = Array.from({ length: (SHADES + 1) * (STEPS + 1) }, (_, k) => ink(tintAt((Math.floor(k / (STEPS + 1)) - 0.5) / SHADES, strength), Math.round(((k % (STEPS + 1)) / STEPS) * 240)));
  const dark = Array.from({ length: 6 }, (_, q) => (q ? ink('#081a38', q * 34) : 0));
  return (x, y) => {
    const i = (x / s.cell) | 0, d = dith(x, y);
    // the night behind the lights, soft towards both ends of the band
    const up = (hem0 - y) / r;
    let c = dark[(clamp(up < 0 ? 1 + up * 6 : (0.96 - up) * 2.4) * show * 4.99 + d * 0.99) | 0];
    for (let back = 1; back >= 0; back--) {
      const k = column(i, back, x), h = hem[k] - y, H = tall[k];
      if (h < -2 * UNIT || h > H || glow[k] <= 0) continue;
      const a = (h < 0 ? 0.45 : h < UNIT ? 1 : 1 - h / H) * glow[k], q = Math.min(STEPS, (a * STEPS + d) | 0);
      if (q > 0) c = over(light[(h < 0 ? 0 : 1 + ((h / H) * (SHADES - 0.01) | 0)) * (STEPS + 1) + q], c);
    }
    return c;
  };
};
