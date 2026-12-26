/** Where a tornado can start, and the tiles it passes over. */
import type { Sim } from '../sim/context';
import { T } from './terrain';
import type { TileMap } from './tilemap';

/** Open to a tornado: land without hills or mountains. */
export const isFlat = (m: TileMap, i: number): boolean => m.isLand(i) && m.terrain[i] !== T.HILLS && m.terrain[i] !== T.MOUNTAIN;

/** Where one can start by itself: flat land with a mild climate (annual mean 5 to 24 C). */
export const isTornadoSite = (m: TileMap, i: number): boolean => isFlat(m, i) && m.temp[i] >= 5 && m.temp[i] <= 24;

/** The joined tiles a tornado from (x, y) passes over: east and towards the nearer pole, at most `length` of them, until the sea, high ground or the edge stops it. */
export function tornadoPath(sim: Sim, x: number, y: number, length: number): number[] {
  const m = sim.w.map, pole = y < m.h / 2 ? -1 : 1, out: number[] = [];
  const free = (dx: number, dy: number) => m.inBounds(x + dx, y + dy) && isFlat(m, m.idx(x + dx, y + dy));
  if (!free(0, 0)) return out;
  while (out.push(m.idx(x, y)) < length) {
    const ways = ([[1, 0], [1, pole], [1, pole], [0, pole]] as const).filter(([dx, dy]) => free(dx, dy));
    if (!ways.length) break;
    const [dx, dy] = sim.rng.pick(ways);
    x += dx; y += dy;
  }
  return out;
}
