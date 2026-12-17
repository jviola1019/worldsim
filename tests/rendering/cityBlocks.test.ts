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

  it('early towns are organic (plot shapes vary from block to block), industrial and later towns follow a grid', () => {
    const rects = (tier: number, h: number) => composeBlock(ctx({ tier, h, band: 'village' })).lots.map((l) => [l.x, l.y, l.w, l.h].join(',')).join('|');
    const organic = new Set<string>(), gridX = new Set<number>(), gridY = new Set<number>();
    for (let h = 0; h < 40; h++) {
      organic.add(rects(2, h * 7919));
      for (const l of composeBlock(ctx({ tier: 6, h: h * 7919, band: 'village' })).lots) { gridX.add(l.x); gridY.add(l.y); }
    }
    expect(organic.size).toBeGreaterThan(5);
    // round 7: modern plots vary in size (detached houses, duplexes, mansions on double plots), but all start on the grid's columns and rows
    expect(gridX.size).toBeLessThanOrEqual(3);
    expect(gridY.size).toBeLessThanOrEqual(2);
    for (let h = 0; h < 50; h++) for (const l of composeBlock(ctx({ tier: 6, h })).lots) {
      expect(l.x % 2).toBe(0);
      expect(l.y % 2).toBe(0);
    }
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
const verticalE = (p: BlockPlan) => p.streets.filter((s) => s.x + s.w === 32 && s.h > s.w);
const horizontalS = (p: BlockPlan) => p.streets.filter((s) => s.y + s.h === 32 && s.w > s.h);
const avenueXs = (n: number) => Array.from({ length: 200 }, (_, x) => x).filter((x) => isAvenueLine('col', x + 1)).slice(0, n);
const plainXs = (tier: number, n: number) => Array.from({ length: 200 }, (_, x) => x)
  .filter((x) => !isAvenueLine('col', x + 1) && !skipsStreet('col', x, 0, tier)).slice(0, n);

describe('varied city blocks: streets', () => {
  it('continuity: at every shared corner both owners draw the same offset and width (4/5 checkerboard and random 0-7 maps)', () => {
    const X0 = 10, Y0 = 20, N = 6;
    const maps: [string, (x: number, y: number) => number][] = [
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((t): [string, (x: number, y: number) => number] => [`tier ${t}`, () => t]),
      ['checkerboard 4/5', (x, y) => ((x + y) % 2 ? 4 : 5)],
      ['random 0-7', (x, y) => hash3(x, y, 909) % 8],
    ];
    for (const [name, tierAt] of maps) {
      const plan = (x: number, y: number) => {
        const t = tierAt(x, y);
        const tiers = { n: tierAt(x, y - 1), e: tierAt(x + 1, y), s: tierAt(x, y + 1), w: tierAt(x - 1, y) };
        return composeBlock(at({ tier: t, x, y, tiers, nb: Array(8).fill('built') }));
      };
      for (let x = X0; x < X0 + N; x++)
        for (let y = Y0; y < Y0 + N; y++) {
          const a = plan(x, y);
          if (y + 1 < Y0 + N) {
            const bot = verticalE(a).find((q) => q.y + q.h === 32), top = verticalE(plan(x, y + 1)).find((q) => q.y === 0);
            // uniform and checkerboard maps: a line is skipped on both sides or neither, so presence must agree too
            if (name !== 'random 0-7') expect(!!bot, `${name} E presence ${x},${y}`).toBe(!!top);
            if (bot && top) {
              expect(top.x, `${name} E ${x},${y}`).toBe(bot.x);
              expect(top.w, `${name} E ${x},${y}`).toBe(bot.w);
            }
          }
          if (x + 1 < X0 + N) {
            const right = horizontalS(a).find((q) => q.x + q.w === 32), left = horizontalS(plan(x + 1, y)).find((q) => q.x === 0);
            if (name !== 'random 0-7') expect(!!right, `${name} S presence ${x},${y}`).toBe(!!left);
            if (right && left) {
              expect(left.y, `${name} S ${x},${y}`).toBe(right.y);
              expect(left.h, `${name} S ${x},${y}`).toBe(right.h);
            }
          }
        }
    }
  });

  it('4/5 lines: a street is never drawn by one side only where no superblock skip applies (checkerboard)', () => {
    const tierAt = (x: number, y: number) => ((x + y) % 2 ? 4 : 5);
    for (let x = 10; x < 16; x++) for (let y = 20; y < 26; y++) {
      const tiers = { n: tierAt(x, y - 1), e: tierAt(x + 1, y), s: tierAt(x, y + 1), w: tierAt(x - 1, y) };
      const p = composeBlock(at({ tier: tierAt(x, y), x, y, tiers, nb: Array(8).fill('built') }));
      expect(verticalE(p).length, `E ${x},${y}`).toBeGreaterThan(0);
      if (tierAt(x, y) >= 4) expect(horizontalS(p).length, `S ${x},${y}`).toBeGreaterThan(0);
    }
  });

  it('a skip needs both tiles across the edge to be built and tier 5+', () => {
    for (let x = 0; x < 64; x++) {
      if (!skipsStreet('col', x, 3, 5, 5)) continue;
      expect(skipsStreet('col', x, 3, 5, 4), `x ${x}`).toBe(false);
      expect(skipsStreet('col', x, 3, 4, 5), `x ${x}`).toBe(false);
    }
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
    // a row line skip also removes the south street of every tile on that line
    expect(Array.from({ length: 200 }, (_, y) => y).some((y) => skipsStreet('row', 0, y, 6))).toBe(true);
  });

  it('a skipped edge is never drawn over, and every returned street point still lies on a street', () => {
    for (let tier = 5; tier <= 7; tier++) {
      const side = streetFor(tier).w;
      for (const x of Array.from({ length: 200 }, (_, k) => k).filter((k) => skipsStreet('col', k, 0, tier)).slice(0, 3))
        for (const y of [0, 3, 7, 20]) {
          const p = composeBlock(at({ tier, x, y, nb: Array(8).fill('built') }));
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
  });

  it('fit: every main lot is at least its BASE size (30bab4e fixture), avenue and skipped tiles included', () => {
    const fixture = JSON.parse(readFileSync(new URL('./fixtures/mainLots.base.json', import.meta.url), 'utf8')) as Record<string, { w: number; h: number }>;
    const nbFor: Record<string, NeighbourKind[]> = {
      built: Array(8).fill('built'), open: Array(8).fill('open'),
      eOnly: ['built', 'open', 'open', 'open', 'open', 'open', 'open', 'open'],
      sOnly: ['open', 'open', 'built', 'open', 'open', 'open', 'open', 'open'],
    };
    const xs = [0, ...avenueXs(2), ...plainXs(6, 2)];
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
});
