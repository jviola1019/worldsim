/**
 * The see-through cast of a close sprite (style pass layer 1b), shared by every family. The hard 2 px cast stays in
 * close_housing.ts (`cast`) until the industry and terrain slices drop it.
 */
import { castShadowLen, SHADOW_SOFT_KEY } from './palette';

/** The number of rows from a frame's first to its last body row (a row with any cell that is not '.'). */
export function bodyHeight(body: string[]): number {
  const rows = body.flatMap((r, y) => (/[^.]/.test(r) ? [y] : []));
  return rows.length ? rows[rows.length - 1] - rows[0] + 1 : 0;
}

/**
 * The see-through cast: each body cell casts to the body shifted (L, L), drawn in SHADOW_SOFT_KEY where the body is not,
 * with L = castShadowLen(bodyHeight). The grid grows L columns and L rows.
 */
export function castSoft(body: string[]): string[] {
  const W = body[0].length, H = body.length;
  if (body.some((r) => r.length !== W)) throw new Error(`ragged body: widths ${body.map((r) => r.length).join(',')}`);
  const L = castShadowLen(bodyHeight(body));
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && body[y][x] !== '.';
  const rows: string[] = [];
  for (let y = 0; y < H + L; y++) {
    let r = '';
    for (let x = 0; x < W + L; x++) {
      if (solid(x, y)) r += body[y][x];
      else r += solid(x - L, y - L) ? SHADOW_SOFT_KEY : '.';
    }
    rows.push(r);
  }
  return rows;
}
