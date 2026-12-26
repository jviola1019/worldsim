/** Which land goes under water: a flood fills the joined low ground around it, a tsunami runs in from the sea. */
import type { Sim } from '../sim/context';
import { BALANCE } from '../config/balance';
import { DX8, DY8 } from '../core/math';
import { T } from './terrain';
import type { TileMap } from './tilemap';

const isHigh = (m: TileMap, i: number): boolean => m.terrain[i] === T.HILLS || m.terrain[i] === T.MOUNTAIN;

/** The land within `r` of (x, y) that water at `level` reaches from `from` in at most `steps` tiles; `overWater`: it also crosses lakes and bays. */
function spread(m: TileMap, from: number[], x: number, y: number, r: number, level: number, steps: number, overWater: boolean): Set<number> {
  const open = new Set<number>(), wet = new Set<number>(), seen = new Set(from);
  m.forRadius(x, y, r, (i) => { if (m.isLand(i) ? !isHigh(m, i) && m.elev[i] <= level : overWater) open.add(i); });
  let ring = from.filter((i) => open.has(i));
  for (let n = 1; ring.length; n++) {
    const next: number[] = [];
    for (const i of ring) {
      if (m.isLand(i)) wet.add(i);
      if (n >= steps) continue;
      for (let d = 0; d < 8; d++) {
        const nx = m.xOf(i) + DX8[d], ny = m.yOf(i) + DY8[d], j = m.idx(nx, ny);
        if (m.inBounds(nx, ny) && open.has(j) && !seen.has(j)) { seen.add(j); next.push(j); }
      }
    }
    ring = next;
  }
  return wet;
}

/** The ground a flood at (x, y) covers: joined to it and no higher than its bank. On water it rises over the lowest shore. Empty on hills and mountains. */
export function floodTiles(m: TileMap, x: number, y: number, r: number): Set<number> {
  const at = m.idx(x, y);
  let ground = m.isLand(at) ? m.elev[at] : Infinity;
  if (m.isLand(at) && isHigh(m, at)) return new Set();
  if (!m.isLand(at)) m.forRadius(x, y, r, (i) => { if (m.isLand(i) && !isHigh(m, i)) ground = Math.min(ground, m.elev[i]); });
  return spread(m, [at], x, y, r, ground + BALANCE.floodBankHeight, Infinity, true);
}

/** The low land a wave from the sea runs over within `r` of (x, y). Empty when no shore is in reach. */
export function waveTiles(m: TileMap, x: number, y: number, r: number): Set<number> {
  const shore: number[] = [];
  m.forRadius(x, y, r, (i) => { if (m.isLand(i) && !isHigh(m, i) && m.isCoastal(i)) shore.push(i); });
  const level = Math.min(...shore.map((i) => m.elev[i])) + BALANCE.waveHeight;
  return spread(m, shore, x, y, r, level, BALANCE.waveReach, false);
}

/** A river tile in a wet region where a natural flood starts, or -1. */
export function floodSite(sim: Sim): number {
  const m = sim.w.map, c = sim.w.climate, sites: number[] = [];
  for (let i = 0; i < m.n; i++) if (m.isRiver(i) && !isHigh(m, i) && c.rain[((m.yOf(i) / c.cellSize) | 0) * c.cellsX + ((m.xOf(i) / c.cellSize) | 0)] > BALANCE.floodRain) sites.push(i);
  return sites.length ? sim.rng.pick(sites) : -1;
}
