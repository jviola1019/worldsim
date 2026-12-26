/**
 * How people move (simple start, 2026-12-25). Everything is a pure function of the clock and a seed: people walk, stop,
 * work, look around and go on, and nobody's position ever jumps. Rendering only: no sim.rng, no state.
 */
import { FRAME } from './art/people';
import type { TileMap } from '../world/tilemap';

/** Distance between neighbours in a camp, in tiles; every member strolls inside a circle of STROLL times it. */
const SPREAD = 0.27, STROLL = 0.55;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** Walking speed of the stride drawing. */
const strideAt = (t: number, seed: number) => FRAME.walk[(Math.floor(t * 7) + seed) % 4];

/**
 * The spot (dx, dy) tiles from (x, y), or the last dry one on the way there (`land` false: the last wet one, for sea animals),
 * so whoever circles a town by the sea walks along the shore. Null when the centre itself is on the wrong side.
 */
export function nearShore(m: TileMap, x: number, y: number, dx: number, dy: number, land: boolean): { x: number; y: number } | null {
  const good = (a: number, b: number) => m.inBounds(Math.floor(a), Math.floor(b)) && m.isWater(m.idx(Math.floor(a), Math.floor(b))) !== land;
  if (!good(x, y)) return null;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 4)); // a quarter tile a step
  let n = 0;
  while (n < steps && good(x + (dx * (n + 1)) / steps, y + (dy * (n + 1)) / steps)) n++;
  return { x: x + (dx * n) / steps, y: y + (dy * n) / steps };
}

/**
 * A place of its own for each member of a camp, in tiles from the camp's centre, all on `onLand`: the seeds of a
 * sunflower, closer together where there is little land. `room` is how far a member may stroll from its place.
 */
export function campSpots(count: number, onLand: (dx: number, dy: number) => boolean): { spots: { x: number; y: number }[]; room: number } {
  for (const c of [SPREAD, SPREAD * 0.6, SPREAD * 0.35]) {
    const spots: { x: number; y: number }[] = [], room = c * STROLL;
    for (let n = 0; n < 200 && spots.length < count; n++) {
      const r = n ? c * Math.sqrt(n + 1.2) : 0, x = Math.cos(n * GOLDEN) * r, y = Math.sin(n * GOLDEN) * r;
      if (onLand(x, y) && onLand(x - room, y) && onLand(x + room, y) && onLand(x, y - room) && onLand(x, y + room)) spots.push({ x, y });
    }
    if (spots.length === count) return { spots, room };
  }
  // a speck of land: a tight ring round the centre, in place
  return { spots: Array.from({ length: count }, (_, n) => ({ x: Math.cos(n * GOLDEN) * 0.02 * Math.sqrt(n), y: Math.sin(n * GOLDEN) * 0.02 * Math.sqrt(n) })), room: 0 };
}

/** Which place each member takes: the id decides, so a death or a birth moves almost nobody. Returns the number of places. */
export function takePlaces(ids: readonly number[]): { places: number[]; size: number } {
  let size = 1;
  while (size < ids.length + Math.floor(ids.length / 4)) size *= 2;
  const used = new Set<number>();
  const places = ids.map((id) => {
    let p = id % size;
    while (used.has(p)) p = (p + 1) % size;
    used.add(p);
    return p;
  });
  return { places, size };
}

/** What somebody standing still does `s` seconds into the stop: works if they hold a tool, looks around, blinks. */
export function idle(seed: number, s: number, tool: boolean): { frame: number; back: boolean } {
  const work = tool ? 2.4 : 0;
  if (s > 0.3 && s < 0.3 + work) return { frame: FRAME.work[Math.floor((s - 0.3) * 2.5) % 2], back: false };
  const u = s - work, blink = (s + (seed % 17) / 17) % 2.3 < 0.13;
  return { frame: blink ? FRAME.blink : Math.floor(s * 1.6 + (seed % 5)) % 3 === 0 ? FRAME.rest : FRAME.stand, back: u > 0.9 && u < 1.9 };
}

/** A camp member's stroll: stand at one end, walk to the other, stand, walk back. Offsets are in units of the camp's room. */
export function stroll(seed: number, t: number, tool: boolean): { dx: number; dy: number; flip: boolean; frame: number } {
  const stop = 3.6 + (seed % 7) * 0.45, walk = 1.5, leg = stop + walk;
  const time = t + ((seed * 0.618) % 1) * leg * 2, turn = Math.floor(time / leg), s = time - turn * leg, there = turn % 2 === 0;
  const a = ((seed * 0.381966) % 1) * Math.PI * 2, ax = Math.cos(a), ay = Math.sin(a) * 0.7;
  const going = s > stop, u = going ? (s - stop) / walk : 0; // along the way, 0 to 1
  const e = u * u * (3 - 2 * u), at = there ? 1 - 2 * e : -1 + 2 * e;
  const toward = there ? -ax : ax; // which way the walk goes
  if (going) return { dx: ax * at, dy: ay * at, flip: toward < 0, frame: strideAt(t, seed) };
  const i = idle(seed, s, tool);
  return { dx: ax * at, dy: ay * at, flip: (toward < 0) !== i.back, frame: i.frame };
}

/** A townsperson on the street: `along` is the time spent walking so far, `rest` the seconds into a stop, or -1 while walking. */
export function streetPace(seed: number, t: number): { along: number; rest: number } {
  const walk = 6 + (seed % 5), stop = 2.8 + (seed % 3) * 0.8, cycle = walk + stop;
  const time = t + (seed % 97) / 97 * cycle, n = Math.floor(time / cycle), s = time - n * cycle;
  return s < walk ? { along: n * walk + s, rest: -1 } : { along: (n + 1) * walk, rest: s - walk };
}

/** The frame and turn of a person on the street. */
export function streetFrame(seed: number, t: number, rest: number, tool: boolean): { frame: number; back: boolean } {
  return rest < 0 ? { frame: strideAt(t, seed), back: false } : idle(seed, rest, tool);
}
export { strideAt };
