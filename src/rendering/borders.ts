/**
 * Nation borders up close (owner, 2026-12-24): a solid line of three house pixels in the nation's colour with one dark pixel on each
 * side, on the nation's own land. At mid and far zoom the overlay's own wide line shows (pixelCache.ts). Pure.
 */
import { DX4, DY4 } from '../core/math';
import type { TileMap } from '../world/tilemap';
import { borderBetween } from './pixelCache';

const PX = 32;
/** The whole line and its colour, in house pixels from the tile's side: dark 0, colour 1 to 3, dark 4. */
const LINE = 5, INNER = 4;

/** A stretch of border in house pixels (32 per tile); `tile` is the first tile it stands on. */
export interface BorderLine { x: number; y: number; w: number; h: number; tile: number; dark: boolean }

/**
 * The borders on the tiles of a rectangle (both ends included), as long straight stretches. Draw every dark one before the
 * colours: at a bend the stretches run into each other, so the colour goes round it unbroken.
 */
export function borderLines(m: TileMap, x0: number, y0: number, x1: number, y1: number): BorderLine[] {
  const out: BorderLine[] = [];
  /** Whether the side of tile (x, y) towards (dx, dy) is a border of nation o, whose tile it is. */
  const edge = (x: number, y: number, dx: number, dy: number, o: number): boolean =>
    m.inBounds(x, y) && m.inBounds(x + dx, y + dy) && m.owner[m.idx(x, y)] === o && borderBetween(m, o, m.idx(x + dx, y + dy));
  const own = (x: number, y: number, o: number): boolean => m.inBounds(x, y) && m.owner[m.idx(x, y)] === o;
  for (let d = 0; d < 4; d++) {
    const nx = DX4[d], ny = DY4[d], ax = ny ? 1 : 0, ay = nx ? 1 : 0; // the side's direction, and the way along it
    const lines = ax ? y1 - y0 : x1 - x0, len = ax ? x1 - x0 : y1 - y0;
    for (let l = 0; l <= lines; l++)
      for (let t = 0; t <= len; t++) {
        const x = x0 + (ax ? t : l), y = y0 + (ax ? l : t), tile = m.idx(x, y), o = m.owner[tile];
        if (!o || !edge(x, y, nx, ny, o)) continue;
        let n = 1;
        while (t + n <= len && edge(x + ax * n, y + ay * n, nx, ny, o)) n++;
        /** How far the dark and the colour run past an end: round an outward bend, into an inward one, or flat. */
        const past = (ex: number, ey: number, s: 1 | -1): [number, number] =>
          edge(ex, ey, ax * s, ay * s, o) ? [0, -1] : own(ex + ax * s, ey + ay * s, o) && own(ex + ax * s + nx, ey + ay * s + ny, o) ? [LINE, INNER] : [0, 0];
        const a = past(x, y, -1), b = past(x + ax * (n - 1), y + ay * (n - 1), 1);
        const lay = (k: 0 | 1, from: number, wide: number, dark: boolean): void => {
          const at = nx + ny < 0 ? from : PX - from - wide; // from the north or west side, or from the south or east one
          const start = -a[k], long = n * PX + a[k] + b[k];
          out.push(ax ? { x: x * PX + start, y: y * PX + at, w: long, h: wide, tile, dark } : { x: x * PX + at, y: y * PX + start, w: wide, h: long, tile, dark });
        };
        lay(0, 0, LINE, true);
        lay(1, 1, INNER - 1, false);
        t += n - 1;
      }
  }
  return out;
}
