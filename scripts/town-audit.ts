/**
 * Town audit (owner, 2026-12-23: "verify each city has a random but realistic layout as well"). Grows one world and checks the
 * streets that are drawn in every town of it against docs/superpowers/specs/2026-12-23-town-plan-design.md, on real land with
 * shores, mountains, landmarks and country roads. Prints one block of lines and exits 1 when a line fails.
 *   CHECKPOINT=<dir> npx tsx scripts/town-audit.ts <seed> <startEra> [years=40] [size=192]     (one world per process)
 */
import { defaultConfig } from '../src/config/laws';
import { createSimulation } from '../src/sim/bootstrap';
import type { Settlement } from '../src/sim/types';
import { BUILDINGS } from '../src/civilizations/buildings';
import { eraToTier } from '../src/civilizations/buildingTypes';
import { STREET_SHARE, streetBand } from '../src/economy/traffic';
import { blockContext, composeBlock, streetShare, streetsOn } from '../src/rendering/cityBlocks';
import { isComposedBlock } from '../src/rendering/cityLayer';
import { roadEdges, townSpot } from '../src/rendering/townPlan';
import { BLDF } from '../src/world/tilemap';
import { checkpointPath, loadCheckpoint, saveCheckpoint } from './lib/checkpoint';

const [seed, era, years, size] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4] ?? 40), Number(process.argv[5] ?? 192)];
if (!seed || !era) throw new Error('usage: npx tsx scripts/town-audit.ts <seed> <startEra> [years] [size]');
const file = process.env.CHECKPOINT ? checkpointPath(process.env.CHECKPOINT, 'town', size === 192 ? [seed, era, `${years}y`] : [seed, era, `${years}y`, size]) : '';
let sim = file ? loadCheckpoint(file)?.sim : undefined;
if (!sim) {
  const cfg = defaultConfig();
  cfg.gen.seed = seed; cfg.gen.width = cfg.gen.height = size; cfg.settings.startEra = era;
  sim = createSimulation(cfg);
  sim.runYears(years);
  if (file) saveCheckpoint(file, sim, {});
}
const S = sim, m = S.w.map;

// Every street of the map once: E[i] and Z[i] are the classes on the east and south edge of tile i. A corner is the south-east one
// of a tile, so the street E[i] joins the corners of the tile above and of tile i, and Z[i] those of the tile to the west and i.
const E = new Uint8Array(m.n), Z = new Uint8Array(m.n);
for (let i = 0; i < m.n; i++) { const s = streetsOn(S, i); if (s) { E[i] = s.e; Z[i] = s.s; } }
const arms = (c: number): [number, number, number][] => { // [class, corner at the far end, tile that owns it]
  const x = m.xOf(c), y = m.yOf(c), out: [number, number, number][] = [];
  if (y > 0 && E[c]) out.push([E[c], c - m.w, c]);
  if (y < m.h - 1 && E[c + m.w]) out.push([E[c + m.w], c + m.w, c + m.w]);
  if (x > 0 && Z[c]) out.push([Z[c], c - 1, c]);
  if (x < m.w - 1 && Z[c + 1]) out.push([Z[c + 1], c + 1, c + 1]);
  return out;
};
const cornerTiles = (c: number): number[] => [c, c + 1, c + m.w, c + m.w + 1].filter((i) => i < m.n);

const tiles = new Map<number, number[]>();
for (let i = 0; i < m.n; i++) if (m.settle[i]) tiles.set(m.settle[i], [...(tiles.get(m.settle[i]) ?? []), i]);
const pct = (a: number, b: number) => (b ? (100 * a) / b : 0);
const patterns: Record<string, number> = {};
let towns = 0, streets = 0, reachable = 0, ends = 0, halls = 0, denser = 0, compared = 0, shareSum = 0, shareN = 0, roadIn = 0, roadJoined = 0;
const zones = [0, 1, 2].map(() => ({ blocks: 0, lots: 0, street: 0 }));
const shapes: { s: Settlement; set: Set<string> }[] = [];
for (const s of S.w.settlements.values()) {
  const land = (tiles.get(s.id) ?? []).filter((i) => !m.isWater(i)), blocks = land.filter((i) => isComposedBlock(m, i));
  if (s.radius < 2 || blocks.length < 8) continue;
  towns++;
  const hall = m.idx(s.x, s.y), spot = townSpot(S, hall)!;
  patterns[spot.pattern] = (patterns[spot.pattern] ?? 0) + 1;
  // 1. reachable: from the streets at the town hall, over town streets and country roads
  const home = [hall, hall - 1, hall - m.w, hall - m.w - 1].filter((c) => c >= 0);
  const seen = new Set<number>(home.filter((c) => arms(c).length)), todo = [...seen];
  while (todo.length) for (const [, far] of arms(todo.pop()!)) if (!seen.has(far)) { seen.add(far); todo.push(far); }
  if (home.some((c) => arms(c).some(([l]) => l === 3))) halls++;
  const set = new Set<string>();
  for (const i of land) for (const k of ['e', 's'] as const) {
    if (!(k === 'e' ? E : Z)[i]) continue;
    streets++;
    if (seen.has(i)) reachable++;
    set.add(`${k}${m.xOf(i) - s.x},${m.yOf(i) - s.y}`);
  }
  shapes.push({ s, set });
  // 2. dead ends: a lone street at a corner between four blocks of this town
  for (const i of land) if (arms(i).length === 1 && cornerTiles(i).every((j) => m.settle[j] === s.id && isComposedBlock(m, j))) ends++;
  // 3. the centre is the centre: streets and buildings per block by zone; the street share of the era over the whole town
  const area = [0, 0, 0], n = [0, 0, 0];
  for (const i of blocks) {
    const c = blockContext(S, i)!, p = composeBlock(c), z = c.town!.zone, part = streetShare(p);
    zones[z].blocks++; zones[z].lots += p.lots.filter((l) => l.kind !== 'park').length; zones[z].street += part;
    area[z] += part; n[z]++;
    shareSum += part - STREET_SHARE[streetBand(c.town!.tier)]; shareN++;
  }
  if (s.radius >= 5 && n[0] && n[2]) { compared++; if (area[0] / n[0] > area[2] / n[2]) denser++; }
  // 4. country roads that come into town meet a street of the town
  for (const i of blocks) {
    const r = roadEdges(m, i);
    for (const k of ['e', 's'] as const) if (r[k]) {
      const wet = k === 'e' ? m.isWater(i + 1) : m.isWater(i + m.w);
      if (wet) continue; // the quay is the way along the water
      roadIn++; if ((k === 'e' ? E : Z)[i] >= 2) roadJoined++;
    }
  }
}
// 5. different: no two towns have the same streets, and two towns share few of them (over the smaller one's circle)
let same = 0, overlap = 0, pairs = 0;
for (let a = 0; a < shapes.length; a++) for (let b = a + 1; b < shapes.length; b++) {
  const r = Math.min(shapes[a].s.radius, shapes[b].s.radius);
  const near = (q: Set<string>) => [...q].filter((k) => { const [x, y] = k.slice(1).split(',').map(Number); return Math.hypot(x, y) <= r; });
  const A = near(shapes[a].set), B = new Set(near(shapes[b].set)), both = A.filter((k) => B.has(k)).length, any = A.length + B.size - both;
  if (any === both) same++;
  overlap += both / any; pairs++;
}
const lots = zones.map((z) => (z.blocks ? z.lots / z.blocks : 0)), street = zones.map((z) => pct(z.street, z.blocks));
const share = (100 * shareSum) / shareN, tier = eraToTier(era);
const line = (ok: boolean | null, text: string) => { console.log(`  ${ok === null ? '    ' : ok ? 'ok  ' : 'FAIL'} ${text}`); if (ok === false) process.exitCode = 1; };
console.log(`${seed}, start era ${era} (tier ${tier}), year ${S.year}: ${towns} towns of 8 blocks or more, ${zones.reduce((q, z) => q + z.blocks, 0)} blocks`);
line(null, `patterns: ${Object.entries(patterns).map(([k, v]) => `${k} ${v}`).join(', ')}`);
line(same === 0, `different: ${same} of ${pairs} pairs have the same streets`);
line(overlap / pairs < 0.6, `different: two towns share ${pct(overlap, pairs).toFixed(1)} % of their streets on average (under 60)`);
line(pct(reachable, streets) >= 95, `connected: ${pct(reachable, streets).toFixed(1)} % of ${streets} streets can be reached from the town hall (95 or more; water and mountains cut off the rest)`);
line(ends === 0, `no dead ends: ${ends} streets end between four blocks of a town`);
line(halls === towns, `the centre: a main street touches the town hall in ${halls} of ${towns} towns`);
line(denser === compared, `the centre: more street per block than the outskirts in ${denser} of ${compared} towns of radius 5 or more`);
line(lots[0] > lots[1] && lots[1] > lots[2], `the centre: ${lots.map((v) => v.toFixed(1)).join(' / ')} buildings per block (centre / inner / outer); street ${street.map((v) => v.toFixed(1)).join(' / ')} %`);
line(Math.abs(share) <= 5, `street share: ${share >= 0 ? '+' : ''}${share.toFixed(1)} points from the real-world share of the era (5 or less)`);
line(roadIn === roadJoined, `country roads: ${roadJoined} of ${roadIn} road edges on town blocks are drawn as streets`);
line(null, `2 × 2 landmarks on this map: ${[...m.bld].filter((b, i) => b && BUILDINGS[b].footprint === 2 && !(m.bldFlags[i] & BLDF.PART)).length}`);
