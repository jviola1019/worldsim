/**
 * Town plans (owner, 2026-12-23: "each city has a random but realistic layout"). A pure function of a town's seed: which tile
 * edges carry a main street, a side street or a lane. Nothing here touches sim.rng, so drawing never changes history.
 *
 * Offsets are tiles from the town hall. Column line c runs along the east side of column c, row line r along the south
 * side of row r, so a street belongs to the tile west or north of it, as in cityBlocks.
 */
import type { Sim } from '../sim/context';
import { BLDF, type TileMap } from '../world/tilemap';
import { hash3 } from '../core/rng';
import { eraToTier } from '../civilizations/buildingTypes';
import { BUILDINGS } from '../civilizations/buildings';

export type Line = 0 | 1 | 2 | 3; // none, lane, side street, main street
export type Zone = 0 | 1 | 2; // centre, inner, outer
export type Pattern = 'old' | 'street' | 'ring' | 'grid';

/** Plans reach this far from the town hall: settlementRadius is at most 13. */
export const REACH = 14;
const W = 2 * REACH + 1;
const at = (ox: number, oy: number): number => (oy + REACH) * W + ox + REACH;
const inside = (v: number): boolean => v >= -REACH && v <= REACH;

export interface TownNet extends Streets {
  pattern: Pattern;
  /** 1: the main axis runs north to south. */
  axis: 0 | 1;
  /**
   * The main crossing: column line c0, row line r0 (0 or -1, so it is a corner of the town hall's tile). Never both -1: country
   * roads arrive at the hall's south-east corner, so a main street or its cross street has to pass there.
   */
  c0: number;
  r0: number;
  /** How far the zones are stretched along the main axis (1 to 1.5). */
  stretch: number;
}

/**
 * `gaps`: tiles between two side streets (none: one even spacing for the whole town). `drop`: chance that a stretch of side
 * street is only a lane. `laneDrop`: chance that a lane between two blocks is missing, which leaves a block two tiles deep.
 */
const RULES: Record<Pattern, { jog: number; gaps: readonly number[]; drop: number; laneDrop: number }> = {
  old: { jog: 0.4, gaps: [2, 3, 3, 4], drop: 0.2, laneDrop: 0.2 },
  street: { jog: 0.2, gaps: [2, 3, 4], drop: 0.15, laneDrop: 0.2 },
  ring: { jog: 0.25, gaps: [2, 3, 3, 4], drop: 0.15, laneDrop: 0.2 },
  grid: { jog: 0, gaps: [], drop: 0.06, laneDrop: 0.1 },
};

/** `wetW`, `wetN`: water west or north of the hall. No street is drawn on a water tile, so the main ones take the hall's own edges. */
export function buildNet(seed: number, axis: 0 | 1, wetW = false, wetN = false): TownNet {
  const rnd = (a: number, b = 0) => hash3(seed, a, b) / 4294967296;
  const p = rnd(1);
  const pattern: Pattern = p < 0.35 ? 'old' : p < 0.6 ? 'street' : p < 0.8 ? 'ring' : 'grid';
  const rule = RULES[pattern];
  const c0 = wetW || rnd(2) < 0.5 ? 0 : -1, r0 = wetN || c0 || rnd(3) < 0.5 ? 0 : -1;
  const e = new Uint8Array(W * W), s = new Uint8Array(W * W);
  const up = (a: Uint8Array, ox: number, oy: number, l: Line) => { if (inside(ox) && inside(oy) && a[at(ox, oy)] < l) a[at(ox, oy)] = l; };

  // 1. The quarters: the main streets cut the town in four, and each part has side streets of its own, so few of them line up
  //    across a main street. In every quarter the lanes run one way only, so its blocks are long, not square (owner, 2026-12-24).
  const ring = pattern === 'ring' ? 2 + Math.floor(rnd(4) * 2) : 0; // a ring street: the first side street of all four parts
  const even = 2 + Math.floor(rnd(10) * 2), grain = rnd(11) < 0.5;
  const cuts = (from: number, dir: 1 | -1, salt: number): number[] => { // the side streets' lines, outward from the main street
    const out = [from];
    for (let n = 0, v = from; ; n++) {
      const gap = rule.gaps.length ? rule.gaps[Math.floor(rnd(salt, n) * rule.gaps.length)] : even;
      v += dir * (n ? gap : ring || Math.min(3, gap)); // the first blocks, round the main crossing, are the smallest
      if (!inside(v)) break;
      out.push(v);
    }
    return [...out, dir > 0 ? REACH + 1 : -REACH - 1];
  };
  for (const dx of [-1, 1] as const) for (const dy of [-1, 1] as const) {
    const q = 20 + (dx + 1) * 2 + (dy + 1), cols = cuts(c0, dx, q), rows = cuts(r0, dy, q + 8);
    for (let i = 1; i < cols.length; i++) for (let j = 1; j < rows.length; j++) {
      const x0 = Math.min(cols[i - 1], cols[i]) + 1, x1 = Math.max(cols[i - 1], cols[i]);
      const y0 = Math.min(rows[j - 1], rows[j]) + 1, y1 = Math.max(rows[j - 1], rows[j]);
      const r = (k: number) => hash3(seed, q * 4096 + i * 256 + j * 16 + k, 31) / 4294967296;
      const isRing = ring > 0 && i === 1 && j === 1, gone = i + j === 2 ? 0 : rule.laneDrop; // no lane is missing in the centre
      for (let y = y0; y <= y1; y++) up(e, cols[i], y, isRing || r(0) >= rule.drop ? 2 : 1);
      for (let x = x0; x <= x1; x++) up(s, x, rows[j], isRing || r(1) >= rule.drop ? 2 : 1);
      if (rule.gaps.length ? r(2) < 0.5 : grain) { for (let c = x0; c < x1; c++) if (r(4 + c - x0) >= gone) for (let y = y0; y <= y1; y++) up(e, c, y, 1); }
      else for (let l = y0; l < y1; l++) if (r(4 + l - y0) >= gone) for (let x = x0; x <= x1; x++) up(s, x, l, 1);
    }
  }

  // 2. the main streets, walked outward from the crossing; a jog moves one line over along the street it crosses
  const walk = (vertical: boolean, l: Line) => {
    const [a, b] = vertical ? [e, s] : [s, e], start = vertical ? c0 : r0, cross = vertical ? r0 : c0;
    const put = (arr: Uint8Array, line: number, along: number, isMain: boolean) => (vertical === isMain ? up(arr, line, along, l) : up(arr, along, line, l));
    for (const dir of [1, -1]) {
      let line = start, since = 0;
      for (let t = dir > 0 ? cross + 1 : cross; inside(t); t += dir) {
        put(a, line, t, true);
        const corner = dir > 0 ? t : t - 1; // the crossing line at the far end of this tile
        if (++since < 2 || Math.abs(line - start) > 3) continue;
        const r = hash3(seed, t * 2 + (vertical ? 1 : 0), 41) / 4294967296;
        if (r >= rule.jog) continue;
        const step = r < rule.jog / 2 ? 1 : -1;
        if (inside(corner)) put(b, corner, step > 0 ? line + 1 : line, false);
        line += step; since = 0;
      }
    }
  };
  walk(axis === 1, 3);
  walk(axis === 0, pattern === 'street' ? 2 : 3);
  mend({ e, s }); // where a main street has moved over, the lanes that ran up to it follow
  prune({ e, s }, 2, 2, 1); // a side street that leads nowhere is only a lane
  return { pattern, axis, c0, r0, stretch: 1 + rnd(5) * (pattern === 'street' ? 0.7 : 0.35), e, s };
}

/** The zone of the tile at (ox, oy) in a town of that radius: ellipses round the main crossing with a ragged edge. */
export function zoneOf(net: TownNet, seed: number, ox: number, oy: number, radius: number): Zone {
  if (!ox && !oy) return 0; // the town hall
  const x = ox - net.c0 - 0.5, y = oy - net.r0 - 0.5, k = Math.sqrt(net.stretch);
  const d = net.axis === 1 ? Math.hypot(x * k, y / k) : Math.hypot(x / k, y * k);
  const rag = d + (hash3(ox + 64, oy + 64, seed) % 100) / 160;
  return rag <= Math.max(1, radius * 0.3) ? 0 : rag <= Math.max(2.2, radius * 0.58) ? 1 : 2;
}

/** The street class of every tile's east edge and south edge. */
export interface Streets { e: Uint8Array; s: Uint8Array }

/** The four streets at the corner of column line c and row line r: along the column [up, down], along the row [left, right]. */
const ARMS = [[0, 0, 0, -1], [0, 1, 0, 1], [0, 0, -1, 0], [1, 0, 1, 0]] as const; // tile offset, then the far corner's offset

/** Streets of class `from` to `to` that end at nothing become class `lower`. The rim of the plan is no dead end for `from` 2. */
function prune(v: Streets, from: number, to: number, lower: Line): void {
  const rim = (c: number, r: number) => c <= -REACH || r <= -REACH || c >= REACH || r >= REACH;
  const follow = (c: number, r: number): void => { // take the lone street at this corner away, then look at its other end
    for (;;) {
      if (!inside(c) || !inside(r) || (from >= 2 && rim(c, r))) return;
      let n = 0, k = 0;
      for (let q = 0; q < 4; q++) { const x = c + ARMS[q][0], y = r + ARMS[q][1]; if (inside(x) && inside(y) && (q < 2 ? v.e : v.s)[at(x, y)] >= from) { n++; k = q; } }
      const list = k < 2 ? v.e : v.s, i = n === 1 ? at(c + ARMS[k][0], r + ARMS[k][1]) : 0;
      if (n !== 1 || list[i] > to) return;
      list[i] = lower;
      c += ARMS[k][2]; r += ARMS[k][3];
    }
  };
  for (let r = -REACH; r <= REACH; r++) for (let c = -REACH; c <= REACH; c++) follow(c, r);
}

/** Lengthens a street that ends at nothing by up to two tiles, straight on, when that brings it to another street. */
function mend(v: Streets): void {
  const has = (q: number, c: number, r: number) => { const x = c + ARMS[q][0], y = r + ARMS[q][1]; return inside(x) && inside(y) ? (q < 2 ? v.e : v.s)[at(x, y)] : 0; };
  for (let r = -REACH + 1; r < REACH; r++) for (let c = -REACH + 1; c < REACH; c++) {
    const met = [0, 1, 2, 3].filter((q) => has(q, c, r));
    if (met.length !== 1) continue;
    const on = met[0] ^ 1; // straight on: up and down, left and right are pairs
    for (let n = 1, x = c + ARMS[on][2], y = r + ARMS[on][3]; n <= 2 && inside(x) && inside(y); n++, x += ARMS[on][2], y += ARMS[on][3]) {
      if (![0, 1, 2, 3].some((q) => q !== (on ^ 1) && has(q, x, y))) continue;
      for (let k = 0; k < n; k++) (on < 2 ? v.e : v.s)[at(c + k * ARMS[on][2] + ARMS[on][0], r + k * ARMS[on][3] + ARMS[on][1])] = 1;
      break;
    }
  }
}

/**
 * The streets a town of that radius shows: main and side streets within it, lanes in and near its centre, no dead ends, and
 * nothing that cannot be reached from the main crossing. `dense` (from the industrial era on) runs the lanes one zone further
 * out. A larger radius, or a later era, only ever adds streets.
 */
export function visibleNet(net: TownNet, seed: number, radius: number, dense = false): Streets {
  const v: Streets = { e: new Uint8Array(W * W), s: new Uint8Array(W * W) };
  const within = (ox: number, oy: number) => inside(ox) && inside(oy) && Math.hypot(ox, oy) <= radius + 0.5;
  // two lane lines in five run one zone further out than the rest
  const show = (l: number, line: number, ax: number, ay: number, bx: number, by: number): number => {
    if (!l || !(within(ax, ay) || within(bx, by))) return 0;
    if (l >= 2) return l;
    return Math.min(zoneOf(net, seed, ax, ay, radius), zoneOf(net, seed, bx, by, radius)) <= (hash3(seed, line, 51) % 5 < 2 ? 1 : 0) + (dense ? 1 : 0) ? 1 : 0;
  };
  for (let y = -REACH; y <= REACH; y++) for (let x = -REACH; x <= REACH; x++) {
    v.e[at(x, y)] = show(net.e[at(x, y)], x, x, y, x + 1, y);
    v.s[at(x, y)] = show(net.s[at(x, y)], 64 + y, x, y, x, y + 1);
  }
  // a lane that is shown at all is shown from one side street to the next, else its hidden end would take the rest with it
  const spread = (list: Uint8Array, full: Uint8Array, cross: Uint8Array, dx: number, dy: number) => {
    for (const dir of [1, -1]) for (let a = -REACH; a <= REACH; a++) for (let k = -REACH + 1; k <= REACH; k++) {
      const t = k * dir, x = dx ? t : a, y = dx ? a : t, px = x - dx * dir, py = y - dy * dir; // the tile before this one on the line
      const cx = dir > 0 ? px : x, cy = dir > 0 ? py : y; // the corner between the two
      if (list[at(x, y)] || full[at(x, y)] !== 1 || !list[at(px, py)] || !(within(x, y) || within(x + dy, y + dx))) continue;
      if (cross[at(cx, cy)] < 2 && !(inside(cx + dy) && inside(cy + dx) && cross[at(cx + dy, cy + dx)] >= 2)) list[at(x, y)] = 1;
    }
  };
  spread(v.e, net.e, net.s, 0, 1);
  spread(v.s, net.s, net.e, 1, 0);
  prune(v, 1, 1, 0);
  // flood from the main crossing: 4 marks a street that was reached
  const todo = [net.c0, net.r0], seen = new Uint8Array(W * W);
  while (todo.length) {
    const r = todo.pop()!, c = todo.pop()!;
    if (!inside(c) || !inside(r) || seen[at(c, r)]) continue;
    seen[at(c, r)] = 1;
    for (let q = 0; q < 4; q++) {
      const x = c + ARMS[q][0], y = r + ARMS[q][1], list = q < 2 ? v.e : v.s;
      if (inside(x) && inside(y) && list[at(x, y)]) { list[at(x, y)] |= 4; todo.push(c + ARMS[q][2], r + ARMS[q][3]); }
    }
  }
  for (const list of [v.e, v.s]) for (let i = 0; i < list.length; i++) list[i] = list[i] & 4 ? list[i] & 3 : 0;
  return v;
}

/**
 * The main street follows the land: along a shore or the foot of a slope, never straight down it. On even ground the seed
 * decides. 1: north to south. Heights rather than water, so a rising sea does not turn the streets of a town.
 */
export function mainAxis(m: TileMap, x: number, y: number, seed: number): 0 | 1 {
  let gx = 0, gy = 0;
  for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
    if (!m.inBounds(x + dx, y + dy) || !m.inBounds(x - dx, y - dy)) continue; // only pairs, so the map's edge is no slope
    const h = m.elev[m.idx(x + dx, y + dy)];
    gx += Math.sign(dx) * h; gy += Math.sign(dy) * h;
  }
  gx = Math.abs(gx); gy = Math.abs(gy);
  return Math.max(gx, gy) > 2 && Math.abs(gx - gy) > 0.3 * Math.max(gx, gy) ? (gx > gy ? 1 : 0) : (hash3(seed, 6, 0) & 1) as 0 | 1;
}

/**
 * Which of tile i's own edges the country roads run along. A road joins the south-east corners of its tiles, as a street does,
 * so it runs into a town's streets. A diagonal step goes round by the corner between its two tiles, on the dry side.
 */
export function roadEdges(m: TileMap, i: number): { e: boolean; s: boolean } {
  const x = m.xOf(i), y = m.yOf(i);
  const road = (dx: number, dy: number) => m.inBounds(x + dx, y + dy) && m.roadTier(m.idx(x + dx, y + dy)) > 0;
  const wet = (dx: number, dy: number) => m.isWater(m.idx(x + dx, y + dy));
  const n = road(0, -1), w = road(-1, 0), ne = road(1, -1), sw = road(-1, 1);
  if (!road(0, 0)) return { s: w && road(0, 1) && !sw, e: n && road(1, 0) && !ne && wet(1, -1) }; // the corner of a diagonal step
  const nw = road(-1, -1) && !n && !w, east = nw && !wet(0, -1);
  return { s: w || (sw && !road(0, 1)) || (nw && !east), e: n || (ne && !road(1, 0)) || east };
}

/** A tile's place in its town: the zone, the streets on its east and south edges, and the nation's building tier. */
export interface TownSpot { zone: Zone; e: Line; s: Line; tier: number; pattern: Pattern }

interface Town { x: number; y: number; seed: number; net: TownNet; radius: number; dense: boolean; streets: Streets }
/**
 * shortcut: the axis and the main crossing are read from the land when a town is first drawn, so land the player reshapes later can turn its streets
 * after a reload; store both in the save if that is ever noticed.
 */
const towns = new WeakMap<Sim, Map<number, Town>>();

/** The place in town of tile i, or null where no town holds the land. A pure function of the town's place, id and size. */
export function townSpot(sim: Sim, i: number): TownSpot | null {
  const m = sim.w.map, s = sim.w.settlements.get(m.settle[i]);
  if (!s) return null;
  let all = towns.get(sim);
  if (!all) towns.set(sim, (all = new Map()));
  let t = all.get(s.id);
  if (!t || t.x !== s.x || t.y !== s.y) {
    const seed = hash3(s.x, s.y, s.id), wet = (x: number, y: number) => m.inBounds(x, y) && m.isWater(m.idx(x, y));
    all.set(s.id, (t = { x: s.x, y: s.y, seed, net: buildNet(seed, mainAxis(m, s.x, s.y, seed), wet(s.x - 1, s.y), wet(s.x, s.y - 1)), radius: -1, dense: false, streets: undefined! }));
  }
  const radius = Math.round(s.radius); // whole steps, so a town's yearly growth does not redraw it every year
  const tier = eraToTier(sim.w.civs.get(s.civId)?.era ?? 0), dense = tier >= 5;
  if (t.radius !== radius || t.dense !== dense) { t.radius = radius; t.dense = dense; t.streets = visibleNet(t.net, t.seed, radius, dense); }
  const ox = m.xOf(i) - s.x, oy = m.yOf(i) - s.y;
  return { zone: zoneOf(t.net, t.seed, ox, oy, radius), ...roundLandmarks(m, i, s.id, t, ox, oy), tier, pattern: t.net.pattern };
}

/** Where a tile can stand to a 2 × 2 landmark whose streets it helps to lead round: its offset from the landmark's first tile. */
const BESIDE = [[0, 0], [1, 0], [0, 1], [1, 1], [1, -1], [-1, 1]] as const;

/**
 * The streets of the tile at (ox, oy). No street runs under a 2 × 2 landmark: a main or side street that would cross it goes
 * round, on its east side or its south side. A country road that comes into town is a side street there, or a main one.
 */
function roundLandmarks(m: TileMap, i: number, town: number, t: Town, ox: number, oy: number): { e: Line; s: Line } {
  const x = m.xOf(i), y = m.yOf(i);
  const plan = (k: 'e' | 's', a: number, b: number): Line => {
    const l = inside(a) && inside(b) ? (t.streets[k][at(a, b)] as Line) : 0;
    return l < 2 && m.inBounds(x + a - ox, y + b - oy) && roadEdges(m, m.idx(x + a - ox, y + b - oy))[k] ? 2 : l;
  };
  let e = plan('e', ox, oy), s = plan('s', ox, oy);
  for (const [dx, dy] of BESIDE) {
    if (!m.inBounds(x - dx, y - dy)) continue;
    const j = m.idx(x - dx, y - dy);
    if (m.settle[j] !== town || !m.bld[j] || m.bldFlags[j] & BLDF.PART || BUILDINGS[m.bld[j]].footprint !== 2) continue;
    const a = ox - dx, b = oy - dy;
    const v = Math.max(plan('e', a, b), plan('e', a, b + 1)), h = Math.max(plan('s', a, b), plan('s', a + 1, b));
    const down = v >= 2 ? v : 0, across = h >= 2 ? h : 0; // a lane simply ends at the landmark
    if (dy >= 0 && dx === 0) e = 0;
    if (dx >= 0 && dy === 0) s = 0;
    if (dx === 1 && dy >= 0) e = Math.max(e, down) as Line;
    if (dx === 1 && dy !== 0) s = Math.max(s, down) as Line;
    if (dy === 1 && dx >= 0) s = Math.max(s, across) as Line;
    if (dy === 1 && dx !== 0) e = Math.max(e, across) as Line;
  }
  return { e, s };
}

/** A number that changes when the streets a town shows can change: its radius in whole steps and its nation's building tier. */
export const townStamp = (sim: Sim, s: { radius: number; civId: number }): number => Math.round(s.radius) * 16 + eraToTier(sim.w.civs.get(s.civId)?.era ?? 0);
