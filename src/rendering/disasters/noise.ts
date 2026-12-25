/**
 * Noise for the disaster painters, read from tables: a picture has up to 60,000 cells and each asks for noise several times,
 * so a value is one array read. Fixed tables (no randomness): the same place and time always give the same picture.
 */
const N = 512, MASK = N - 1, LATTICE = 32; // table entries per noise cell
const FAR = N * 64; // keeps places positive: rounding by `| 0` is much faster than Math.floor

/** A repeatable value 0..1 for whole numbers. */
export function hash01(x: number, y: number, s = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function table(octaves: readonly (readonly [number, number])[], seed: number): Float32Array {
  const out = new Float32Array(N * N);
  octaves.forEach(([step, amp], o) => {
    const cells = N / step;
    const at = (x: number, y: number) => hash01(x % cells, y % cells, seed + o);
    for (let gy = 0; gy < cells; gy++)
      for (let gx = 0; gx < cells; gx++) {
        const a = at(gx, gy), b = at(gx + 1, gy), c = at(gx, gy + 1), d = at(gx + 1, gy + 1);
        for (let j = 0; j < step; j++) {
          const v = j / step, sv = v * v * (3 - 2 * v), l = a + (c - a) * sv, r = b + (d - b) * sv;
          const row = (gy * step + j) * N + gx * step;
          for (let i = 0; i < step; i++) { const u = i / step; out[row + i] += (l + (r - l) * u * u * (3 - 2 * u)) * amp; }
        }
      }
  });
  return out;
}

let cloudTable: Float32Array | undefined, smoothTable: Float32Array | undefined;

/** Billowing noise 0..1 (four octaves); x and y in noise cells, `s` picks a different piece. */
export function fbm(x: number, y: number, s = 0): number {
  const t = (cloudTable ??= table([[LATTICE, 0.52], [LATTICE / 2, 0.27], [LATTICE / 4, 0.14], [LATTICE / 8, 0.07]], 11));
  return t[((((y + FAR) * LATTICE) | 0) + s * 131 & MASK) * N + ((((x + FAR) * LATTICE) | 0) + s * 197 & MASK)];
}

/** One soft octave 0..1. */
export function smooth(x: number, y: number, s = 0): number {
  const t = (smoothTable ??= table([[LATTICE, 1]], 71));
  return t[((((y + FAR) * LATTICE) | 0) + s * 131 & MASK) * N + ((((x + FAR) * LATTICE) | 0) + s * 197 & MASK)];
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
/** Ordered dither 0..1 of a cell: turns a soft edge into a pixel pattern. */
export const dither = (cx: number, cy: number): number => BAYER[(cy & 3) * 4 + (cx & 3)];
