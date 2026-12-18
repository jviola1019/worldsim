/**
 * Round 6: close-up city blocks. The composer is pure: one tile's real data in, a 32×32 draw plan out.
 */
import { describe, it, expect } from 'vitest';
import {
  sizeBand, amenityShare, composeBlock, blockContext, blockSignature, isDetailTile, AMENITIES_BY_TIER, tierBand, HOME_KINDS,
  type BlockContext, type Lot, type NeighbourKind, AMENITY_KINDS,
} from '../../src/rendering/cityBlocks';
import { B } from '../../src/civilizations/buildingTypes';
import { BLDF, TileMap } from '../../src/world/tilemap';
import { makeSim } from '../helpers';
import { DRESSING_SPRITES } from '../../src/rendering/art/dressing';
import { SHADOW_SOFT_KEY } from '../../src/rendering/art/palette';

const ALL_BUILT: NeighbourKind[] = ['built', 'built', 'built', 'built', 'built', 'built', 'built', 'built'];
const ctx = (o: Partial<BlockContext> = {}): BlockContext => ({ b: B.HOUSE, tier: 6, band: 'city', nb: [...ALL_BUILT], road: 0, h: 12345, ...o });
type Rect = { x: number; y: number; w: number; h: number };
const overlap = (a: Rect, b: Rect, gap = 0) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
const RESIDENTIAL = [B.HUT, B.HOUSE, B.TOWNHOUSE, B.TENEMENT, B.APARTMENT, B.SUBURB, B.TOWER, B.ARCOLOGY];

describe('size bands and amenity shares', () => {
  it('bands settlements by population', () => {
    expect(sizeBand(1999)).toBe('village');
    expect(sizeBand(2000)).toBe('town');
    expect(sizeBand(199999)).toBe('city');
    expect(sizeBand(2e5)).toBe('metropolis');
  });
  it('amenity share rises with size', () => {
    expect(amenityShare('village')).toBe(0.05);
    expect(amenityShare('town')).toBe(0.12);
    expect(amenityShare('city')).toBe(0.2);
    expect(amenityShare('metropolis')).toBe(0.3);
  });
});

describe('composeBlock', () => {
  it('is deterministic, and the hash changes the lots but not the streets', () => {
    expect(composeBlock(ctx())).toEqual(composeBlock(ctx()));
    const a = composeBlock(ctx({ h: 1 })), b = composeBlock(ctx({ h: 987654 }));
    expect(a.streets).toEqual(b.streets);
    expect(JSON.stringify(a.lots)).not.toBe(JSON.stringify(b.lots));
  });

  it('leaves open ground between buildings, inside the block, for every residential district and era', () => {
    for (const b of RESIDENTIAL)
      for (let tier = 0; tier <= 7; tier++)
        for (const h of [1, 77, 4242, 99999]) {
          const plan = composeBlock(ctx({ b, tier, h }));
          expect(plan.lots.length, `${b}/${tier}`).toBeGreaterThan(0);
          for (const l of plan.lots) {
            expect(l.x).toBeGreaterThanOrEqual(0);
            expect(l.y).toBeGreaterThanOrEqual(0);
            expect(l.x + l.w).toBeLessThanOrEqual(32);
            expect(l.y + l.h).toBeLessThanOrEqual(32);
            for (const s of plan.streets) expect(overlap(l, s), `lot in street ${b}/${tier}`).toBe(false);
          }
          for (let i = 0; i < plan.lots.length; i++)
            for (let j = i + 1; j < plan.lots.length; j++) {
              const p = plan.lots[i], q = plan.lots[j];
              const shared = p.kind === 'rowhouse' && q.kind === 'rowhouse';
              expect(overlap(p, q, shared ? 0 : 1), `${b}/${tier} lots ${i},${j} too close`).toBe(false);
            }
        }
  });

  it('puts a street on edges facing other blocks, a fence or hedge on open land, and a quay on water', () => {
    const e = (nb0: NeighbourKind) => composeBlock(ctx({ nb: [nb0, 'built', 'built', 'built', 'built', 'built', 'built', 'built'] }));
    const eastStreet = (p: ReturnType<typeof composeBlock>) => p.streets.some((s) => s.x + s.w === 32 && s.h >= 20);
    expect(eastStreet(e('built'))).toBe(true);
    const open = e('open');
    expect(eastStreet(open)).toBe(false);
    expect(open.edges.some((g) => g.side === 0 && (g.kind === 'fence' || g.kind === 'hedge'))).toBe(true);
    expect(e('water').edges.some((g) => g.side === 0 && g.kind === 'quay')).toBe(true);
  });

  it('streets follow the era: dirt lanes, then cobbles, then paved roads with sidewalks', () => {
    const w = (tier: number) => composeBlock(ctx({ tier, x: plainXs(tier, 1)[0] ?? 0 })).streets.filter((s) => s.x + s.w === 32)[0];
    expect(w(1)).toMatchObject({ w: 3, surface: 'dirt', sidewalk: false });
    expect(w(3)).toMatchObject({ w: 3, surface: 'cobble', sidewalk: false });
    expect(w(5)).toMatchObject({ w: 4, surface: 'paved', sidewalk: true });
    expect(w(6)).toMatchObject({ w: 5, surface: 'paved', sidewalk: true });
    expect(w(7)).toMatchObject({ w: 4, surface: 'transit', sidewalk: true });
  });

  it('keeps cars and garages out of early eras, huts out of later ones, and amenities in their own era', () => {
    for (let tier = 0; tier <= 7; tier++)
      for (let h = 0; h < 200; h++)
        for (const b of [B.HOUSE, B.TOWNHOUSE, B.MARKET, B.APARTMENT]) {
          const plan = composeBlock(ctx({ b, tier, h, band: 'metropolis' }));
          for (const l of plan.lots) {
            if (tier <= 4) expect(l.sprite).not.toMatch(/car|garage/);
            if (tier >= 5 && b === B.HOUSE) expect(l.kind).not.toBe('hut');
            if ((AMENITY_KINDS as readonly string[]).includes(l.kind)) expect(AMENITIES_BY_TIER[tierBand(tier)]).toContain(l.kind);
          }
        }
  });

  const amenityFraction = (o: Partial<BlockContext>) => {
    let am = 0, all = 0;
    for (let h = 0; h < 400; h++) for (const l of composeBlock(ctx({ ...o, h: h * 7919 + 13 })).lots) {
      all++;
      if ((AMENITY_KINDS as readonly string[]).includes(l.kind)) am++;
    }
    return am / all;
  };
  it('bigger settlements have more shops, gyms and cafés among their homes', () => {
    const v = amenityFraction({ band: 'village' }), t = amenityFraction({ band: 'town' }), m = amenityFraction({ band: 'metropolis' });
    expect(m).toBeGreaterThan(t);
    expect(t).toBeGreaterThan(v);
  });

  it("a nation's values shift the mix: merchants get shops, egalitarians clinics and schools", () => {
    const count = (ethos: BlockContext['ethos'], kinds: string[]) => {
      let n = 0;
      for (let h = 0; h < 400; h++) for (const l of composeBlock(ctx({ ethos, band: 'metropolis', h: h * 104729 + 7 })).lots) if (kinds.includes(l.kind)) n++;
      return n;
    };
    expect(count('mercantile', ['shop', 'grocery', 'cafe'])).toBeGreaterThan(count('egalitarian', ['shop', 'grocery', 'cafe']));
    expect(count('egalitarian', ['clinic', 'school'])).toBeGreaterThan(count('mercantile', ['clinic', 'school']));
  });

  it('early towns are organic (plot shapes vary from block to block); modern plot edges vary too (varied city blocks)', () => {
    const rects = (tier: number, h: number) => composeBlock(ctx({ tier, h, band: 'village' })).lots.map((l) => [l.x, l.y, l.w, l.h].join(',')).join('|');
    const organic = new Set<string>(), gridX = new Set<number>(), gridY = new Set<number>();
    for (let h = 0; h < 40; h++) {
      organic.add(rects(2, h * 7919));
      for (const l of composeBlock(ctx({ tier: 6, h: h * 7919, band: 'village' })).lots) { gridX.add(l.x); gridY.add(l.y); }
    }
    expect(organic.size).toBeGreaterThan(5);
    // round 7 kept modern plots on one grid of columns and rows; varied city blocks (task 2) cut them at hashed positions,
    // which is what the owner asked for ("should not all be square and exactly the same size/spacing")
    expect(gridX.size).toBeGreaterThan(3);
    expect(gridY.size).toBeGreaterThan(2);
  });
});

describe('which tiles get close-up detail', () => {
  const tile = (b: number, settle = 1, flags = 0) => {
    const m = new TileMap(4, 4);
    m.bld[5] = b;
    m.settle[5] = settle;
    m.bldFlags[5] = flags;
    return m;
  };
  it('city districts do; farms, mines, ruins, building sites, craters and tiles outside settlements do not', () => {
    for (const b of [B.HOUSE, B.APARTMENT, B.MARKET, B.TEMPLE, B.SCHOOL, B.FACTORY, B.POWER_FOSSIL, B.PARK]) expect(isDetailTile(tile(b), 5), String(b)).toBe(true);
    for (const b of [B.FARM, B.MINE, B.RUINS, B.CONSTRUCTION, B.CRATER, B.NONE]) expect(isDetailTile(tile(b), 5), String(b)).toBe(false);
    expect(isDetailTile(tile(B.HOUSE, 0), 5)).toBe(false);
  });
  it('the non-anchor tiles of multi-tile buildings are not composed separately', () => {
    expect(isDetailTile(tile(B.STATION, 1, BLDF.PART), 5)).toBe(false);
  });
  it('blockContext treats the map edge as open land and returns null for non-detail tiles', () => {
    const sim = makeSim('cityblocks', 32, (c) => { c.settings.startEra = 6; });
    const m = sim.w.map;
    const i = m.idx(0, 10);
    m.bld[i] = B.HOUSE;
    m.settle[i] = 1;
    m.bldFlags[i] = 5;
    const c = blockContext(sim, i)!;
    expect(c).toBeTruthy();
    expect(c.nb[4]).toBe('open'); // west of column 0
    m.bld[i] = B.RUINS;
    expect(blockContext(sim, i)).toBeNull();
  });
});

describe('civic and industrial blocks have grounds', () => {
  it('a modern school stands on its grounds with a sports field beside it, and keeps its own map look', () => {
    const p = composeBlock(ctx({ b: B.SCHOOL, tier: 6 }));
    expect(p.lots.length).toBe(1);
    expect(p.lots[0].mapSprite).toBe(true);
    const field = p.features.find((f) => f.kind === 'field');
    expect(field).toBeTruthy();
    expect(overlap(field!, p.lots[0])).toBe(false);
  });
  it('a modern factory has a yard and a car park; a hospital has a car park; a temple a courtyard', () => {
    const f = composeBlock(ctx({ b: B.FACTORY, tier: 6 }));
    expect(f.features.map((x) => x.kind)).toEqual(expect.arrayContaining(['yard', 'parking']));
    expect(composeBlock(ctx({ b: B.HOSPITAL, tier: 6 })).features.some((x) => x.kind === 'parking')).toBe(true);
    expect(composeBlock(ctx({ b: B.TEMPLE, tier: 3 })).features.some((x) => x.kind === 'court')).toBe(true);
  });
  it('no car parks before the industrial era', () => {
    for (const b of [B.SCHOOL, B.FACTORY, B.HOSPITAL, B.TEMPLE, B.WORKSHOP]) for (let tier = 0; tier <= 4; tier++) expect(composeBlock(ctx({ b, tier })).features.some((x) => x.kind === 'parking'), `${b}/${tier}`).toBe(false);
  });
  it('features stay inside the block and out of the streets', () => {
    for (const b of [B.SCHOOL, B.FACTORY, B.HOSPITAL, B.TEMPLE, B.UNIVERSITY, B.PALACE]) for (let tier = 0; tier <= 7; tier++) {
      const p = composeBlock(ctx({ b, tier }));
      for (const f of p.features) {
        expect(f.x >= 0 && f.y >= 0 && f.x + f.w <= 32 && f.y + f.h <= 32).toBe(true);
        for (const s of p.streets) expect(overlap(f, s)).toBe(false);
      }
    }
  });
});

describe('worn and scaffolded blocks', () => {
  it('worn blocks have a different signature and no sim RNG is drawn', () => {
    const sim = makeSim('worn-rng');
    const m = sim.w.map;
    const i = m.idx(10, 10);
    m.bld[i] = B.HOUSE;
    m.settle[i] = 1;
    const rngBefore = JSON.stringify(sim.rng);
    const healthy = blockContext(sim, i)!;
    const sigHealthy = blockSignature(healthy);
    m.bldFlags[i] |= BLDF.DAMAGED;
    const worn = blockContext(sim, i)!;
    expect(worn.worn).toBe(true);
    expect(blockSignature(worn)).not.toBe(sigHealthy);
    expect(composeBlock(worn).worn).toBe(true);
    expect(JSON.stringify(sim.rng)).toBe(rngBefore);
  });
  it('a repair in progress scaffolds the building on its tile, and the signature follows it', () => {
    const sim = makeSim('scaffold');
    const m = sim.w.map;
    const i = m.idx(12, 12);
    m.bld[i] = B.HOUSE;
    m.settle[i] = 1;
    const before = blockSignature(blockContext(sim, i)!);
    const s = { id: 1, bld: [], construction: { type: B.HOUSE, tile: i, progress: 0.5, need: [], labor: 0, upgrade: true, repair: true } };
    sim.w.settlements.set(1, s as never);
    const c = blockContext(sim, i)!;
    expect(c.scaffold).toBe(true);
    expect(composeBlock(c).scaffold).toBe(true);
    expect(blockSignature(c)).not.toBe(before);
  });
});

describe('fix round 1: rush scaffolding, signature, home-only wear', () => {
  it('a rush job scaffolds its building on the tile, as a repair does', () => {
    const sim = makeSim('scaffold-rush');
    const m = sim.w.map;
    const i = m.idx(14, 14);
    m.bld[i] = B.HOUSE;
    m.settle[i] = 1;
    sim.w.settlements.set(1, { id: 1, bld: [], construction: { type: B.HOUSE, tile: i, progress: 0.5, need: [], labor: 0, upgrade: true, rush: true } } as never);
    expect(blockContext(sim, i)!.scaffold).toBe(true);
  });
  it('a worn, scaffolded block does not share a signature with a neighbouring state', () => {
    expect(blockSignature(ctx({ ineq: 0, worn: true, scaffold: true }))).not.toBe(blockSignature(ctx({ ineq: 1 })));
  });
  it('the roof wash and cracks sit on home lots only: never on shops, parks or yards', () => {
    // a tile hash that gives this house block homes (others give it a park or amenities)
    const homeH = Array.from({ length: 200 }, (_, k) => k * 7919 + 1).find((h) => composeBlock(ctx({ b: B.HOUSE, h })).lots.some((l) => HOME_KINDS.has(l.kind)))!;
    const home = composeBlock(ctx({ b: B.HOUSE, worn: true, h: homeH }));
    const homeLots = home.lots.filter((l) => HOME_KINDS.has(l.kind));
    expect(homeLots.length).toBeGreaterThan(0);
    expect(home.wash?.length).toBe(homeLots.length);
    for (const w of home.wash ?? []) {
      const l = homeLots.find((h) => h.x === w.x && h.y === w.y);
      expect(l && w).toEqual({ x: l!.x, y: l!.y, w: l!.w, h: l!.h >> 1 });
    }
    for (const k of home.cracks ?? []) {
      expect(homeLots.some((l) => k.x >= l.x && k.x < l.x + l.w && k.y >= l.y && k.y < l.y + l.h)).toBe(true);
    }
    for (const b of [B.MARKET, B.PARK]) {
      const other = composeBlock(ctx({ b, worn: true }));
      expect(other.wash ?? []).toEqual([]);
      expect(other.cracks ?? []).toEqual([]);
    }
  });
});

// ---- varied city blocks, task 1: winding lanes, avenues, superblocks (render-only; keyed on tile coords)
import { readFileSync } from 'node:fs';
import { isAvenueLine, skipsStreet, streetPoint, streetFor, streetShare, type BlockPlan } from '../../src/rendering/cityBlocks';
import { hash3 } from '../../src/core/rng';

const at = (o: Partial<BlockContext> = {}): BlockContext => ctx({ x: 0, y: 0, ...o });
const verticalE = (p: BlockPlan) => p.streets.filter((s) => s.axis === 'v' && s.x + s.w === 32);
const horizontalS = (p: BlockPlan) => p.streets.filter((s) => s.axis === 'h' && s.y + s.h === 32);
const avenueXs = (n: number) => Array.from({ length: 200 }, (_, x) => x).filter((x) => isAvenueLine('col', x + 1)).slice(0, n);
const plainXs = (tier: number, n: number) => Array.from({ length: 200 }, (_, x) => x)
  .filter((x) => !isAvenueLine('col', x + 1) && !skipsStreet('col', x, 0, tier)).slice(0, n);
const skipXs = (tier: number, n: number) => Array.from({ length: 200 }, (_, x) => x).filter((x) => skipsStreet('col', x, 0, tier)).slice(0, n);

const MAP_N = 30;
const DXN = [1, 1, 0, -1, -1, -1, 0, 1], DYN = [0, 1, 1, 1, 0, -1, -1, -1]; // DX8 order: E, SE, S, SW, W, NW, N, NE
type Cell = { built: boolean; tier: number; road: number };
interface MapCase { name: string; cell: (x: number, y: number) => Cell }
const hashAt = (x: number, y: number, salt: number) => hash3(x, y, salt);
/** Random maps: built or open (outside the map is open), tiers 0-7, arterial roads on some tiles. */
function randomMap(name: string, p: number, tierAt: (x: number, y: number) => number, roadAt: (x: number, y: number) => number): MapCase {
  return {
    name,
    cell: (x, y) => {
      const inside = x >= 0 && y >= 0 && x < MAP_N && y < MAP_N;
      return { built: inside && hashAt(x, y, 911) % 100 < p * 100, tier: inside ? tierAt(x, y) : 0, road: inside ? roadAt(x, y) : 0 };
    },
  };
}
const noRoad = () => 0;
const MAPS: MapCase[] = [
  randomMap('uniform 5', 1, () => 5, noRoad),
  randomMap('random 0-7, p 0.7', 0.7, (x, y) => hashAt(x, y, 909) % 8, noRoad),
  randomMap('random 0-7, p 0.9', 0.9, (x, y) => hashAt(x, y, 909) % 8, noRoad),
  randomMap('random 0-7, p 0.5', 0.5, (x, y) => hashAt(x, y, 909) % 8, noRoad),
  randomMap('checkerboard 4/5', 1, (x, y) => ((x + y) % 2 ? 4 : 5), noRoad),
  randomMap('4/5 with arterials, p 0.8', 0.8, (x, y) => (hashAt(x, y, 915) % 2 ? 4 : 5), (x, y) => [0, 0, 3, 4][hashAt(x, y, 917) % 4]),
  randomMap('random 0-7 with arterials, p 0.7', 0.7, (x, y) => hashAt(x, y, 909) % 8, (x, y) => [0, 0, 3, 4][hashAt(x, y, 917) % 4]),
];
/** Composes the plan of each built tile of a map (memoised), with its 3x3 ring. */
function planner(map: MapCase): (x: number, y: number) => BlockPlan | null {
  const memo = new Map<number, BlockPlan | null>();
  return (x, y) => {
    const key = x * 1000 + y;
    if (memo.has(key)) return memo.get(key)!;
    const c = map.cell(x, y);
    let out: BlockPlan | null = null;
    if (c.built) {
      const ring = DXN.map((dx, d) => map.cell(x + dx, y + DYN[d]));
      out = composeBlock({
        b: B.HOUSE, tier: c.tier, band: 'city', road: c.road, h: hashAt(x, y, 61), x, y,
        nb: ring.map((n) => (n.built ? 'built' : 'open')) as NeighbourKind[],
        ring: { tier: ring.map((n) => n.tier), road: ring.map((n) => n.road) },
      });
    }
    memo.set(key, out);
    return out;
  };
}
/** The drawn street ends meeting at corner (X, Y): east ends of the NW and SW tiles, south ends of the NW and NE tiles. */
function cornerEnds(plan: (x: number, y: number) => BlockPlan | null, X: number, Y: number) {
  const vert = (p: BlockPlan | null) => (p ? p.streets.filter((q) => q.axis === 'v' && q.x + q.w === 32) : []);
  const horz = (p: BlockPlan | null) => (p ? p.streets.filter((q) => q.axis === 'h' && q.y + q.h === 32) : []);
  const eA = vert(plan(X - 1, Y - 1)).find((q) => q.y + q.h === 32);
  const eC = vert(plan(X - 1, Y)).find((q) => q.y === 0);
  const sA = horz(plan(X - 1, Y - 1)).find((q) => q.x + q.w === 32);
  const sB = horz(plan(X, Y - 1)).find((q) => q.x === 0);
  return { eA, eC, sA, sB, count: [eA, eC, sA, sB].filter(Boolean).length };
}
/** BASE 30bab4e's rule for the same corner: an east street runs between two built tiles; a south street between two built tiles whose owner is tier 3+. */
function baseCount(map: MapCase, X: number, Y: number): number {
  const b = (x: number, y: number) => map.cell(x, y).built;
  const t = (x: number, y: number) => map.cell(x, y).tier;
  const A = [X - 1, Y - 1], Bt = [X, Y - 1], Cc = [X - 1, Y], Dd = [X, Y];
  return [
    b(A[0], A[1]) && b(Bt[0], Bt[1]),
    b(Cc[0], Cc[1]) && b(Dd[0], Dd[1]),
    b(A[0], A[1]) && b(Cc[0], Cc[1]) && t(A[0], A[1]) >= 3,
    b(Bt[0], Bt[1]) && b(Dd[0], Dd[1]) && t(Bt[0], Bt[1]) >= 3,
  ].filter(Boolean).length;
}

describe('varied city blocks: streets', () => {
  it('continuity: at every corner of four built tiles, the drawn ends are never exactly one, and matched partners agree in offset and width', () => {
    let corners = 0, pairs = 0;
    for (const map of MAPS) {
      const plan = planner(map);
      for (let X = 1; X < MAP_N; X++) for (let Y = 1; Y < MAP_N; Y++) {
        if (![[X - 1, Y - 1], [X, Y - 1], [X - 1, Y], [X, Y]].every(([i, j]) => map.cell(i, j).built)) continue;
        corners++;
        const e = cornerEnds(plan, X, Y);
        expect(e.count, `${map.name} corner ${X},${Y}`).not.toBe(1);
        if (e.eA && e.eC) {
          pairs++;
          expect(e.eA.x, `${map.name} E ${X},${Y}`).toBe(e.eC.x);
          expect(e.eA.w, `${map.name} E ${X},${Y}`).toBe(e.eC.w);
        }
        if (e.sA && e.sB) {
          pairs++;
          expect(e.sA.y, `${map.name} S ${X},${Y}`).toBe(e.sB.y);
          expect(e.sA.h, `${map.name} S ${X},${Y}`).toBe(e.sB.h);
        }
      }
    }
    expect(corners).toBeGreaterThan(0);
    expect(pairs).toBeGreaterThan(0);
  });

  it('no new dead ends: every corner with exactly one drawn end (town edges included) also has one at BASE 30bab4e', () => {
    let ends = 0;
    for (const map of MAPS) {
      const plan = planner(map);
      for (let X = 0; X <= MAP_N; X++) for (let Y = 0; Y <= MAP_N; Y++) {
        const e = cornerEnds(plan, X, Y);
        if (e.count === 1) { ends++; expect(baseCount(map, X, Y), `${map.name} corner ${X},${Y}`).toBe(1); }
      }
    }
    expect(ends).toBeGreaterThan(0); // non-vacuity: some corner has exactly one drawn end to check
  });

  it('a 4/5 checkerboard keeps every street: at each all-built corner both sides of the east and south streets are drawn', () => {
    const map = MAPS.find((m) => m.name === 'checkerboard 4/5')!;
    const plan = planner(map);
    for (let X = 1; X < MAP_N; X++) for (let Y = 1; Y < MAP_N; Y++) {
      const e = cornerEnds(plan, X, Y);
      expect(!!e.eA && !!e.eC && !!e.sA && !!e.sB, `corner ${X},${Y}`).toBe(true);
    }
  });

  it('a skip needs both tiles across the edge to be tier 5+', () => {
    let skips = 0;
    for (let x = 0; x < 64; x++) {
      if (!skipsStreet('col', x, 3, 5, 5)) continue;
      skips++;
      expect(skipsStreet('col', x, 3, 5, 4), `x ${x}`).toBe(false);
      expect(skipsStreet('col', x, 3, 4, 5), `x ${x}`).toBe(false);
    }
    expect(skips).toBeGreaterThan(0); // non-vacuity: some tier-5 edge is skipped, so both checks ran
  });

  it('winding: at tiers 0-4, at least half of the east streets have two or more distinct x-offsets along their length', () => {
    for (let tier = 0; tier <= 4; tier++) {
      let winding = 0, total = 0;
      for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) {
        const e = verticalE(composeBlock(at({ tier, x, y, nb: Array(8).fill('built') })));
        total++;
        if (new Set(e.map((s) => s.x)).size >= 2) winding++;
      }
      expect(winding / total, `tier ${tier}`).toBeGreaterThanOrEqual(0.5);
    }
  });

  it('avenues: at tiers 5-7 every tile on an avenue column draws a street one px wider than the side street', () => {
    for (let tier = 5; tier <= 7; tier++) {
      const side = streetFor(tier).w;
      for (const x of avenueXs(3)) for (let y = 0; y < 4; y++) {
        const e = verticalE(composeBlock(at({ tier, x, y, nb: Array(8).fill('built') })));
        expect(e.length, `tier ${tier} avenue ${x},${y}`).toBeGreaterThan(0);
        expect(e.every((s) => s.w === side + 1), `tier ${tier} avenue ${x},${y}`).toBe(true);
      }
      for (const x of plainXs(tier, 3)) {
        const e = verticalE(composeBlock(at({ tier, x, nb: Array(8).fill('built') })));
        expect(e.every((s) => s.w === side), `tier ${tier} side ${x}`).toBe(true);
      }
    }
    for (let k = 0; k < 200; k++) expect(isAvenueLine('row', k)).toBe(false);
  });

  it('superblocks: at tiers 5-7 some built-built edges have no street, and the usable area extends to that edge', () => {
    for (let tier = 5; tier <= 7; tier++) {
      const skipped = Array.from({ length: 200 }, (_, x) => x).filter((x) => skipsStreet('col', x, 0, tier));
      expect(skipped.length, `tier ${tier} skips`).toBeGreaterThan(0);
      for (const x of skipped.slice(0, 5)) {
        const p = composeBlock(at({ tier, x, y: 0, b: B.HOUSE, nb: Array(8).fill('built') }));
        expect(verticalE(p).length, `tier ${tier} skipped ${x}`).toBe(0);
        expect(Math.max(...p.lots.map((l) => l.x + l.w)), `tier ${tier} skipped ${x}`).toBeGreaterThan(32 - streetFor(tier).w - 1);
      }
    }
    // south edges are never skipped (superblocks join east-west only)
    expect(Array.from({ length: 200 }, (_, y) => y).some((y) => skipsStreet('row', 0, y, 6))).toBe(false);
  });

  it('a skipped edge is never drawn over, and every returned street point still lies on a street', () => {
    let skips = 0;
    for (let tier = 5; tier <= 7; tier++) {
      const side = streetFor(tier).w;
      for (const x of Array.from({ length: 200 }, (_, k) => k).filter((k) => skipsStreet('col', k, 0, tier)).slice(0, 3))
        for (const y of [0, 3, 7, 20]) {
          const p = composeBlock(at({ tier, x, y, nb: Array(8).fill('built') }));
          skips++;
          if (!p.streets.length) continue; // both edges skipped: no street, so no point
          for (let h = 0; h < 64; h++) for (const t of [0, 0.3, 0.7]) for (const lane of [true, false]) {
            const pt = streetPoint(p, h, t, lane);
            expect(pt, `tier ${tier} ${x},${y}`).not.toBeNull();
            // both checks always run: the joined area is the east band above the south street, tested on its own
            const onStreet = p.streets.some((s) => pt!.x >= s.x && pt!.x < s.x + s.w && pt!.y >= s.y && pt!.y < s.y + s.h);
            const inJoined = pt!.x >= 32 - side && pt!.y < 32 - side;
            expect(onStreet, `tier ${tier} ${x},${y} point off street`).toBe(true);
            expect(inJoined, `tier ${tier} ${x},${y} point in joined area`).toBe(false);
          }
        }
    }
    expect(skips).toBeGreaterThan(0);
  });

  it('fit: every main lot is at least its BASE size (30bab4e fixture), avenue and skipped tiles included', () => {
    const fixture = JSON.parse(readFileSync(new URL('./fixtures/mainLots.base.json', import.meta.url), 'utf8')) as Record<string, { w: number; h: number }>;
    const nbFor: Record<string, NeighbourKind[]> = {
      built: Array(8).fill('built'), open: Array(8).fill('open'),
      eOnly: ['built', 'open', 'open', 'open', 'open', 'open', 'open', 'open'],
      sOnly: ['open', 'open', 'built', 'open', 'open', 'open', 'open', 'open'],
    };
    const xs = [0, ...avenueXs(2), ...plainXs(6, 2), ...skipXs(6, 2)];
    let checked = 0;
    for (const [key, base] of Object.entries(fixture)) {
      const [name, tier, cfg] = key.split('|');
      for (const x of xs) for (const y of [0, 1]) for (let h = 0; h < 16; h++) {
        const plan = composeBlock({ b: B[name as keyof typeof B], tier: Number(tier), band: 'city', nb: nbFor[cfg], road: 0, h, x, y });
        const main = plan.lots.find((l) => l.mapSprite);
        if (!main) continue;
        checked++;
        expect(main.w, `${key} x${x} y${y} h${h}`).toBeGreaterThanOrEqual(base.w);
        expect(main.h, `${key} x${x} y${y} h${h}`).toBeGreaterThanOrEqual(base.h);
      }
    }
    expect(checked).toBeGreaterThan(1000);
  });

  it('avenue tiles: no lot or feature overlaps any drawn street, and the main lot still meets its BASE size', () => {
    const fixture = JSON.parse(readFileSync(new URL('./fixtures/mainLots.base.json', import.meta.url), 'utf8')) as Record<string, { w: number; h: number }>;
    const nbFor: Record<string, NeighbourKind[]> = {
      built: Array(8).fill('built'), open: Array(8).fill('open'),
      eOnly: ['built', 'open', 'open', 'open', 'open', 'open', 'open', 'open'],
      sOnly: ['open', 'open', 'built', 'open', 'open', 'open', 'open', 'open'],
    };
    const hit = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
      a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    let checked = 0;
    for (const [key, base] of Object.entries(fixture)) {
      const [name, tier, cfg] = key.split('|');
      if (Number(tier) < 5 || !(cfg in nbFor)) continue;
      for (const x of avenueXs(3)) for (const y of [0, 1]) for (const road of [0, 3]) for (let h = 0; h < 16; h++) {
        const plan = composeBlock({ b: B[name as keyof typeof B], tier: Number(tier), band: 'city', nb: nbFor[cfg], road, h, x, y });
        for (const s of plan.streets) for (const r of [...plan.lots, ...plan.features]) {
          checked++;
          expect(hit(r, s), `${key} avenue x${x} y${y} h${h}`).toBe(false);
        }
        const main = plan.lots.find((l) => l.mapSprite);
        if (main && road === 0) { // the BASE fixture is road-0 geometry; an arterial takes 2 px at BASE too
          expect(main.w, `${key} avenue x${x} y${y} h${h}`).toBeGreaterThanOrEqual(base.w);
          expect(main.h, `${key} avenue x${x} y${y} h${h}`).toBeGreaterThanOrEqual(base.h);
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('streetPoint agrees with the street axis on every street, including arterial and jog pieces', () => {
    let checked = 0;
    for (let tier = 0; tier <= 7; tier++) for (let x = 0; x < 40; x++) for (const road of [0, 3, 4]) {
      const p = composeBlock(at({ tier, x, y: 0, road, nb: Array(8).fill('built') }));
      p.streets.forEach((s, i) => {
        const pt = streetPoint(p, i, 0.5, true);
        if (!pt) return;
        checked++;
        expect(pt.horiz, `tier ${tier} x ${x} road ${road} street ${i}`).toBe(s.axis === 'h');
      });
    }
    expect(checked).toBeGreaterThan(0);
  });
});

// ---- varied city blocks, task 2: lots of different sizes, setbacks and alleys; outdoor main lots (render-only)
const LOT_TYPES: number[] = [...RESIDENTIAL, B.MARKET, B.BANK, B.OFFICE, B.HARBOR];
const OUTDOOR: number[] = [B.FARM, B.PASTURE, B.PLANTATION, B.FISHERY, B.NAVAL_BASE];
const NB_CFG: Record<string, NeighbourKind[]> = {
  built: Array(8).fill('built'), open: Array(8).fill('open'),
  eOnly: ['built', 'open', 'open', 'open', 'open', 'open', 'open', 'open'],
  sOnly: ['open', 'open', 'built', 'open', 'open', 'open', 'open', 'open'],
};
const BASE_FIXTURE = (): Record<string, { w: number; h: number }> => JSON.parse(readFileSync(new URL('./fixtures/mainLots.base.json', import.meta.url), 'utf8'));

describe('varied city blocks: lots', () => {
  it('variety: for every residential and commerce type and tier, at least 70 % of multi-lot blocks (200 hashes) have two or more lot sizes', () => {
    for (const b of LOT_TYPES) for (let tier = 0; tier <= 7; tier++) {
      let multi = 0, varied = 0;
      for (let k = 0; k < 200; k++) {
        const lots = composeBlock(ctx({ b, tier, h: k * 7919 + 3 })).lots;
        if (lots.length < 2) continue;
        multi++;
        if (new Set(lots.map((l) => `${l.w}x${l.h}`)).size >= 2) varied++;
      }
      if (multi === 0) continue; // a one-cell layout (tower, arcology) has no multi-lot block at this tier
      expect(varied / multi, `${b}/${tier}`).toBeGreaterThanOrEqual(0.7);
    }
  });

  it('sound lots: every lot is at least 4 x 4, clear of the streets, and no two lots overlap (every non-terrace pair keeps a gap of at least 1 px)', () => {
    let lotsChecked = 0;
    for (const b of LOT_TYPES) for (let tier = 0; tier <= 7; tier++) for (let k = 0; k < 200; k++) {
      const p = composeBlock(ctx({ b, tier, h: k * 7919 + 3 }));
      for (const l of p.lots) {
        lotsChecked++;
        expect(l.w >= 4 && l.h >= 4, `${b}/${tier} ${k} size ${l.w}x${l.h}`).toBe(true);
        for (const s of p.streets) expect(overlap(l, s), `${b}/${tier} ${k} lot in street`).toBe(false);
      }
      for (let i = 0; i < p.lots.length; i++) for (let j = i + 1; j < p.lots.length; j++) {
        const shared = p.lots[i].kind === 'rowhouse' && p.lots[j].kind === 'rowhouse';
        expect(overlap(p.lots[i], p.lots[j], shared ? 0 : 1), `${b}/${tier} ${k} lots ${i},${j}`).toBe(false);
      }
    }
    expect(lotsChecked).toBeGreaterThan(1000);
  });

  it("usable area: every lot and feature sits inside the composer's own usable rectangle (plan.usable, ux0..ux1 / uy0..uy1), and clear of the streets", () => {
    let checked = 0;
    for (const b of LOT_TYPES) for (let tier = 0; tier <= 7; tier++) for (let k = 0; k < 200; k++) {
      const p = composeBlock(ctx({ b, tier, h: k * 7919 + 3 }));
      const u = p.usable;
      expect(u, `${b}/${tier} ${k} usable rectangle`).toBeDefined();
      for (const r of [...p.lots, ...p.features]) {
        checked++;
        expect(r.x >= u!.x0 && r.y >= u!.y0 && r.x + r.w <= u!.x1 && r.y + r.h <= u!.y1, `${b}/${tier} ${k} ${JSON.stringify(r)} vs ${JSON.stringify(u)}`).toBe(true);
        for (const s of p.streets) expect(overlap(r, s), `${b}/${tier} ${k} in street`).toBe(false);
      }
    }
    expect(checked).toBeGreaterThan(1000);
  });

  it('terraces: rowhouses in a row touch (0 px gap) and share one front (same top and height, no setback); a wider gap holds a non-rowhouse lot', () => {
    let touching = 0, gapped = 0;
    for (const b of [B.TOWNHOUSE, B.TENEMENT]) for (let tier = 2; tier <= 7; tier++) for (let k = 0; k < 200; k++) {
      const lots = composeBlock(ctx({ b, tier, h: k * 7919 + 3 })).lots;
      const rows = lots.filter((l) => l.kind === 'rowhouse');
      for (const a of rows) for (const c of rows) {
        if (a === c || !(a.y < c.y + c.h && c.y < a.y + a.h)) continue; // same row band only
        const left = a.x < c.x ? a : c, right = left === a ? c : a;
        // only neighbours: a rowhouse lying between the two in this band makes them non-adjacent
        if (rows.some((m) => m !== a && m !== c && m.x >= left.x + left.w && m.x + m.w <= right.x && m.y < left.y + left.h && left.y < m.y + m.h)) continue;
        const gap = right.x - (left.x + left.w);
        if (gap < 0) { expect(gap, `${b}/${tier} ${k} rowhouses overlap`).toBeGreaterThanOrEqual(0); continue; }
        if (gap === 0) {
          touching++;
          expect(a.y === c.y && a.h === c.h, `${b}/${tier} ${k} touching rowhouses differ in front: ${JSON.stringify([a, c])}`).toBe(true);
        } else {
          // a gap is only legal as a whole non-rowhouse lot (an amenity, the 1 px passage on each side) standing in it
          expect(gap >= 4, `${b}/${tier} ${k} gap of ${gap} px between rowhouses`).toBe(true);
          const held = lots.some((m) => m.kind !== 'rowhouse' && m.x >= left.x + left.w && m.x + m.w <= right.x && m.y < left.y + left.h && left.y < m.y + m.h);
          expect(held, `${b}/${tier} ${k} gap of ${gap} px holds no lot`).toBe(true);
          gapped++;
        }
      }
    }
    expect(touching).toBeGreaterThan(0);
    expect(gapped).toBeGreaterThan(0);
  });

  it('amenity passages: inside a terrace an amenity keeps exactly 1 px clear of the rowhouse beside it', () => {
    let beside = 0;
    for (const b of [B.TOWNHOUSE, B.TENEMENT]) for (let tier = 2; tier <= 7; tier++) for (let k = 0; k < 200; k++) {
      const lots = composeBlock(ctx({ b, tier, h: k * 7919 + 3 })).lots;
      for (const a of lots) {
        if (a.kind === 'rowhouse') continue;
        for (const r of lots) {
          if (r.kind !== 'rowhouse' || a.y >= r.y + r.h || r.y >= a.y + a.h) continue;
          const gap = Math.max(a.x - (r.x + r.w), r.x - (a.x + a.w));
          if (gap >= 3) continue;
          beside++;
          expect(gap, `${b}/${tier} ${k} passage`).toBe(1);
        }
      }
    }
    expect(beside).toBeGreaterThan(0);
  });

  it('big plots (villa, manor, mansion): a merged plot is its two cells (colW[q] + colGap[q] + colW[q+1]) less at most its 2 px setback, and a plot with no free neighbour cell is one cell; both paths occur, and no other lot starts inside a big plot', () => {
    const BIG = new Set(['villa', 'manor', 'mansion']);
    let merged = 0, single = 0;
    for (const b of RESIDENTIAL) for (let tier = 0; tier <= 7; tier++) for (let k = 0; k < 200; k++) {
      const p = composeBlock(ctx({ b, tier, h: k * 7919 + 3 }));
      const g = p.grid;
      for (const big of p.lots) {
        if (!big.form || !BIG.has(big.form)) continue;
        expect(g, `${b}/${tier} ${k} grid`).toBeDefined();
        // the cell the plot starts in: its left edge may be stepped in 0 or 1 px by the setback
        const q = g!.colX.findIndex((cx, i) => big.x - cx >= 0 && big.x - cx <= 1 && i < g!.colW.length);
        expect(q >= 0, `${b}/${tier} ${k} big plot starts in no cell column`).toBe(true);
        const spanW = g!.colW[q] + g!.colGap[q] + (g!.colW[q + 1] ?? -Infinity);
        const isMerge = q + 1 < g!.colW.length && big.w <= spanW && big.w >= spanW - 2 && big.x + big.w <= g!.colX[q] + spanW;
        if (isMerge) merged++;
        else {
          // the fallback: one cell, with the setback
          expect(big.x + big.w <= g!.colX[q] + g!.colW[q], `${b}/${tier} ${k} one-cell plot ${JSON.stringify(big)} leaves its cell`).toBe(true);
          single++;
        }
        for (const o of p.lots) {
          if (o === big || o.y >= big.y + big.h || big.y >= o.y + o.h) continue;
          expect(o.x >= big.x + big.w || o.x + o.w <= big.x, `${b}/${tier} ${k} lot inside a big plot`).toBe(true);
        }
      }
    }
    expect(merged, 'merged big plots on the sweep').toBeGreaterThan(0);
    expect(single, 'one-cell fallback plots on the sweep').toBeGreaterThan(0);
  });

  it('setbacks, alleys and back courts all occur on the sweep, and each court sits behind a lot inside the usable area', () => {
    let setbacks = 0, alleys = 0, courts = 0;
    for (const b of [B.HOUSE, B.APARTMENT]) for (let tier = 0; tier <= 7; tier++) for (let k = 0; k < 200; k++) {
      const p = composeBlock(ctx({ b, tier, h: k * 7919 + 3 }));
      for (const a of p.lots) for (const c of p.lots) {
        if (a === c) continue;
        if (a.y < c.y + c.h && c.y < a.y + a.h && a.y !== c.y) setbacks++;
        if (a.y < c.y + c.h && c.y < a.y + a.h && c.x - (a.x + a.w) === 1) alleys++;
      }
      for (const f of p.features) {
        if (f.kind !== 'court') continue;
        courts++;
        const behind = p.lots.some((l) => f.y === l.y + l.h && f.x >= l.x && f.x + f.w <= l.x + l.w);
        expect(behind, `${b}/${tier} ${k} court ${JSON.stringify(f)} has no lot in front`).toBe(true);
      }
    }
    expect(setbacks).toBeGreaterThan(0);
    expect(alleys).toBeGreaterThan(0);
    expect(courts).toBeGreaterThan(0);
  });

  it('outdoor main lots (FARM, PASTURE, PLANTATION, FISHERY, NAVAL_BASE) are wider than BASE, with no side yard and no parking', () => {
    const fixture = BASE_FIXTURE();
    let checked = 0;
    for (const [key, base] of Object.entries(fixture)) {
      const [name, tier, cfg] = key.split('|');
      if (!OUTDOOR.includes(B[name as keyof typeof B]) || !(cfg in NB_CFG)) continue;
      for (const x of [0, 1, 2]) for (const y of [0, 1]) for (let h = 0; h < 16; h++) {
        const plan = composeBlock({ b: B[name as keyof typeof B], tier: Number(tier), band: 'city', nb: NB_CFG[cfg], road: 0, h, x, y });
        const main = plan.lots.find((l) => l.mapSprite)!;
        checked++;
        expect(main.w, `${key} x${x} y${y} h${h}`).toBeGreaterThan(base.w);
        expect(plan.features, `${key} x${x} y${y} h${h} features`).toEqual([]);
        for (const s of plan.streets) expect(overlap(main, s), `${key} x${x} y${y} h${h} main in street`).toBe(false);
      }
    }
    expect(checked).toBeGreaterThan(100);
  });
});

// Style pass layer 3b: era street dressing. Dressing is a plan of small sprites on the block's own streets, chosen by the
// tile hash and the era group only (never sim.rng).
describe('street dressing (style pass layer 3b)', () => {
  const GROUPS = ['wild', 'farmland', 'classical', 'medieval', 'industrial', 'modern', 'digital', 'future'] as const;
  const DRESS_TYPES = [B.HOUSE, B.MARKET];
  /** Every (type, tier, hash) block the group rate is measured over: 2 types x 8 tiers x 200 hashes. */
  const sweep = (group: (typeof GROUPS)[number], fn: (p: ReturnType<typeof composeBlock>, key: string) => void) => {
    for (const b of DRESS_TYPES) for (let tier = 0; tier <= 7; tier++) for (let k = 0; k < 200; k++) {
      fn(composeBlock(ctx({ b, tier, group, h: k * 7919 + 3 })), `${b}/${tier}/${k}`);
    }
  };
  const KINDS_BY_GROUP: Record<string, string[]> = {
    farmland: ['fence'], classical: ['paving'], medieval: ['banner', 'paving'], industrial: ['lamp'],
    modern: ['lamp', 'sign', 'planter'], digital: ['sign', 'planter', 'solar'], future: ['planter'],
  };

  it('wild land has no dressing, for any block and hash', () => {
    let n = 0;
    sweep('wild', (p) => { n += (p.dressing ?? []).length; });
    expect(n).toBe(0);
  });

  it('each group yields its dressing kinds in at least 50 % of blocks (200 hashes, every tier)', () => {
    for (const [group, kinds] of Object.entries(KINDS_BY_GROUP)) for (const kind of kinds) {
      let blocks = 0, hit = 0;
      sweep(group as (typeof GROUPS)[number], (p) => { blocks++; if ((p.dressing ?? []).some((d) => d.kind === kind)) hit++; });
      expect(hit / blocks, `${group} ${kind}`).toBeGreaterThanOrEqual(0.5);
    }
  });

  it('a group shows only its own kinds, and every dress id names its kind and group', () => {
    for (const [group, kinds] of Object.entries(KINDS_BY_GROUP)) {
      const seen = new Set<string>();
      sweep(group as (typeof GROUPS)[number], (p) => { for (const d of p.dressing ?? []) { seen.add(d.kind); expect(d.id).toBe(`dress.${d.kind}.${group}`); } });
      expect([...seen].sort(), group).toEqual([...kinds].sort());
    }
  });

  it('dressing sits on a street, never on a lot, never touches one (1 px clear), and never on a quay', () => {
    let checked = 0;
    for (const group of GROUPS) sweep(group, (p, key) => {
      for (const d of p.dressing ?? []) {
        checked++;
        const s = p.streets[d.street];
        expect(s, `${key} street index`).toBeDefined();
        expect(d.x >= s.x && d.y >= s.y && d.x + d.w <= s.x + s.w && d.y + d.h <= s.y + s.h, `${key} ${JSON.stringify(d)} outside its street`).toBe(true);
        for (const l of p.lots) expect(overlap(d, l, 1), `${key} ${JSON.stringify(d)} touches lot ${JSON.stringify(l)}`).toBe(false);
        for (const e of p.edges) if (e.kind === 'quay') {
          const quay = e.side === 0 ? { x: 30, y: 0, w: 2, h: 32 } : e.side === 1 ? { x: 0, y: 30, w: 32, h: 2 } : e.side === 2 ? { x: 0, y: 0, w: 2, h: 32 } : { x: 0, y: 0, w: 32, h: 2 };
          expect(overlap(d, quay), `${key} on a quay`).toBe(false);
        }
      }
    });
    expect(checked).toBeGreaterThan(500);
  });

  it('dressing covers at most 30 % of each street it is on', () => {
    for (const group of GROUPS) sweep(group, (p, key) => {
      const used = new Map<number, number>();
      for (const d of p.dressing ?? []) {
        const s = p.streets[d.street];
        const along = s.axis === 'h' ? d.w : d.h;
        used.set(d.street, (used.get(d.street) ?? 0) + along);
      }
      for (const [si, px] of used) {
        const s = p.streets[si];
        const len = s.axis === 'h' ? s.w : s.h;
        expect(px / len, `${key} street ${si}`).toBeLessThanOrEqual(0.3);
      }
    });
  });

  it('dressing items do not overlap one another', () => {
    for (const group of GROUPS) sweep(group, (p, key) => {
      const d = p.dressing ?? [];
      for (let a = 0; a < d.length; a++) for (let b = a + 1; b < d.length; b++) expect(overlap(d[a], d[b]), `${key} ${a}/${b}`).toBe(false);
    });
  });

  it('dressing is deterministic, and a group change changes the block signature (so the plan is re-composed)', () => {
    expect(composeBlock(ctx({ group: 'modern', h: 77 }))).toEqual(composeBlock(ctx({ group: 'modern', h: 77 })));
    expect(blockSignature(ctx({ group: 'modern' }))).not.toBe(blockSignature(ctx({ group: 'industrial' })));
  });

  it('the street and lot plans do not change with the group (dressing is an extra list only)', () => {
    for (const b of DRESS_TYPES) for (let tier = 0; tier <= 7; tier++) for (let k = 0; k < 20; k++) {
      const base = composeBlock(ctx({ b, tier, h: k * 7919 + 3 }));
      const dressed = composeBlock(ctx({ b, tier, h: k * 7919 + 3, group: 'modern' }));
      expect(dressed.streets).toEqual(base.streets);
      expect(dressed.lots).toEqual(base.lots);
    }
  });
});

describe('street dressing fits its street (style pass layer 3b, fix round 2)', () => {
  // the same 3,200 block contexts as docs/data/round11/art/style/dressing/compose-microbench.mts
  const GROUPS = ['wild', 'farmland', 'classical', 'medieval', 'industrial', 'modern', 'digital', 'future'] as const;
  const plans = () => {
    const out: ReturnType<typeof composeBlock>[] = [];
    for (const b of [B.HOUSE, B.MARKET]) for (let tier = 0; tier <= 7; tier++) for (let k = 0; k < 200; k++)
      out.push(composeBlock(ctx({ b, tier, h: k * 7919 + 3, group: GROUPS[(tier + k) % 8], x: k % 16, y: tier })));
    return out;
  };
  // the body is every opaque cell that is not the soft cast; the cast may fall past the street edge (onto the yard)
  const bodyWidth = (rows: readonly string[]) => Math.max(0, ...rows.map((r) => [...r].reduce((m, c, x) => (c !== '.' && c !== SHADOW_SOFT_KEY ? x + 1 : m), 0)));
  it('every dressing body is at most 3 px wide (the 3 px streets of tiers 1 to 4)', () => {
    const wide = Object.entries(DRESSING_SPRITES).filter(([, def]) => bodyWidth(def.frames[0]) > 3).map(([id]) => id);
    expect(wide).toEqual([]);
  });
  it('each placed body is inside its street across the full width and on the street at its bottom two rows; no body touches a lot', () => {
    const bad: string[] = [];
    let placed = 0;
    for (const plan of plans()) {
      for (const d of plan.dressing) {
        placed++;
        const def = DRESSING_SPRITES[d.id];
        const rows = def.frames[0];
        // the atlas draw point and anchor (atlas.ts: x - ax, y - ay); the body's bottom row is its anchor row
        const ax = d.x + (d.w > 1 ? d.w >> 1 : 0), ay = d.y + (d.h > 1 ? d.h - 1 : 0);
        const left = ax - (def.ax ?? Math.floor(def.w / 2)), top = ay - (def.ay ?? def.h - 1);
        const bw = bodyWidth(rows);
        const s = plan.streets[d.street];
        const tag = `${d.id} street ${d.street} at ${d.x},${d.y}`;
        if (left < s.x || left + bw > s.x + s.w) bad.push(`${tag}: body width outside the street`);
        for (const y of [top + (def.ay ?? def.h - 1) - 1, top + (def.ay ?? def.h - 1)])
          if (y < s.y || y >= s.y + s.h) bad.push(`${tag}: bottom row ${y} outside the street`);
        // the bottom two rows never touch a lot (the body never rises above this block: the next test)
        for (const l of plan.lots)
          for (let r = rows.length - 2; r < rows.length; r++) for (let c = 0; c < bw; c++) {
            const ch = rows[r]?.[c];
            if (ch === undefined || ch === '.' || ch === SHADOW_SOFT_KEY) continue;
            const x = left + c, y = top + r;
            if (x >= l.x && x < l.x + l.w && y >= l.y && y < l.y + l.h) bad.push(`${tag}: body cell on a lot`);
          }
      }
    }
    expect(placed).toBeGreaterThan(300);
    expect(bad.slice(0, 10)).toEqual([]);
    expect(bad.length).toBe(0);
  });

  it('no dressing body rises above its own block, so it never paints a north block whose east street is skipped', () => {
    // the north block N skips its east street (superblock, tiers 5+). This block B keeps its own east street because its
    // east neighbour is low, so B's east-street dressing sits at the block top and could rise into N's east-most lot column.
    const ring = (tier: number[]) => ({ tier, road: Array<number>(8).fill(0) });
    const rise = (id: string) => {
      const def = DRESSING_SPRITES[id];
      return Math.max(...def.frames.map((f) => (def.ay ?? def.h - 1) - f.findIndex((r) => [...r].some((c) => c !== '.' && c !== SHADOW_SOFT_KEY))));
    };
    let skipCases = 0, east = 0;
    const bad: string[] = [];
    for (const tier of [5, 6, 7]) for (let x = 0; x < 48; x++) {
      const n = composeBlock(ctx({ tier, x, y: 0, ring: ring(Array<number>(8).fill(tier)) }));
      if (n.streets.some((s) => s.axis === 'v')) continue; // N keeps its east street: nothing to paint over
      skipCases++;
      for (let k = 0; k < 200; k++) {
        const b = composeBlock(ctx({ tier, x, y: 1, h: k * 7919 + 3, group: GROUPS[(k + tier) % 8], ring: ring([3, ...Array<number>(7).fill(tier)]) }));
        for (const d of b.dressing) {
          if (b.streets[d.street].axis !== 'v') continue;
          east++;
          const ay = d.y + (d.h > 1 ? d.h - 1 : 0); // the anchor row (dressFits and the atlas use the same anchor)
          const top = ay - rise(d.id);
          if (top < 0) bad.push(`${d.id} at ${d.x},${d.y} (tier ${tier}, x ${x}, h ${k}) rises to ${top}`);
        }
      }
    }
    expect(skipCases).toBeGreaterThan(0);
    expect(east).toBeGreaterThan(0);
    expect(bad.slice(0, 10)).toEqual([]);
  });
});
