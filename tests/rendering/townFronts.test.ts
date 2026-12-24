/**
 * Town plan, task 3: homes and shops fill in the street fronts round public buildings, workshops and greens. Render-only.
 */
import { describe, it, expect } from 'vitest';
import { composeBlock, HOME_KINDS, type BlockContext, type BlockPlan } from '../../src/rendering/cityBlocks';
import type { Line, TownSpot, Zone } from '../../src/rendering/townPlan';
import { B } from '../../src/civilizations/buildingTypes';
import { hash3 } from '../../src/core/rng';

const LINES: Line[] = [0, 1, 2, 3];
const PUBLIC = [B.TEMPLE, B.SCHOOL, B.HOSPITAL, B.WORKSHOP, B.FACTORY];
const HOMES = [B.HUT, B.HOUSE, B.TOWNHOUSE, B.TENEMENT, B.SUBURB];
const block = (b: number, tier: number, zone: Zone, k: number, e: Line = 2, s: Line = 2, o: Partial<BlockContext> = {}): BlockPlan =>
  composeBlock({ b, tier, band: 'city', nb: Array(8).fill('built'), h: hash3(k, 7, 61), x: k % 9, y: k >> 3, town: { zone, e, s, tier, pattern: 'old' } satisfies TownSpot, ...o });
type Rect = { x: number; y: number; w: number; h: number };
const hit = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const share = (n: number, f: (k: number) => boolean) => Array.from({ length: n }, (_, k) => f(k)).filter(Boolean).length / n;

describe('street fronts', () => {
  it('a centre block is built up: at least 3 buildings round a public building, a workshop or a green, and in every home block', () => {
    for (let tier = 1; tier <= 7; tier++) for (const e of LINES) for (const s of LINES) for (let k = 0; k < 6; k++) {
      for (const b of [...PUBLIC, B.PARK]) expect(block(b, tier, 0, k, e, s).lots.length, `building ${b} tier ${tier} e${e} s${s}`).toBeGreaterThanOrEqual(3);
      if (tier >= 2) for (const b of HOMES) expect(block(b, tier, 0, k, e, s).lots.length, `home ${b} tier ${tier} e${e} s${s}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('every filled-in lot is a home, a shop or an office, inside the block and clear of the streets; the main building stands in front', () => {
    for (let tier = 0; tier <= 7; tier++) for (const zone of [0, 1, 2] as Zone[]) for (const b of [...PUBLIC, B.PARK]) for (const e of LINES) for (const s of LINES) {
      const p = block(b, tier, zone, tier * 5 + e, e, s), main = p.lots.findIndex((l) => l.mapSprite);
      if (b !== B.PARK) expect(p.lots.filter((l) => l.mapSprite).length).toBe(1);
      p.lots.forEach((l, n) => {
        for (const q of p.streets) expect(hit(l, q)).toBe(false);
        expect(l.x >= p.usable!.x0 && l.y >= p.usable!.y0 && l.x + l.w <= p.usable!.x1 && l.y + l.h <= p.usable!.y1, `lot ${JSON.stringify(l)}`).toBe(true);
        if (l.mapSprite || l.kind === 'park') return;
        expect(HOME_KINDS.has(l.kind) || l.kind === 'shop' || l.kind === 'office', l.kind).toBe(true);
        if (main >= 0 && hit(l, p.lots[main])) expect(n, 'a house behind the main building is drawn before it').toBeLessThan(main);
        for (const m of p.lots.slice(n + 1)) if (!m.mapSprite && m.kind !== 'park') expect(hit(l, m), 'two filled-in lots overlap').toBe(false);
      });
    }
  });

  it('yards stay where they belong: factories at the edge keep their yard, schools outside the centre their field', () => {
    for (let k = 0; k < 20; k++) for (let tier = 2; tier <= 7; tier++) {
      expect(block(B.FACTORY, tier, 2, k).features.some((f) => f.kind === 'yard'), `factory tier ${tier}`).toBe(true);
      expect(block(B.FACTORY, tier, 0, k).features.some((f) => f.kind === 'yard')).toBe(false);
      for (const zone of [1, 2] as Zone[]) expect(block(B.SCHOOL, tier, zone, k).features.some((f) => f.kind === 'field'), `school zone ${zone}`).toBe(true);
      expect(block(B.SCHOOL, tier, 0, k).features.some((f) => f.kind === 'field')).toBe(false);
    }
  });

  it('the centre is terraces with shops, wall to wall; the outskirts are loose houses with vegetable plots between them', () => {
    for (let tier = 2; tier <= 4; tier++) {
      expect(share(200, (k) => block(B.HOUSE, tier, 0, k).lots.some((l) => l.kind === 'shop')), `shops tier ${tier}`).toBeGreaterThan(0.6);
      for (let k = 0; k < 40; k++) expect(block(B.HOUSE, tier, 0, k).lots.some((l) => l.kind === 'house' || l.kind === 'hut'), 'a loose house in the centre').toBe(false);
      const plots = share(200, (k) => block(B.HOUSE, tier, 2, k).features.some((f) => f.kind === 'garden'));
      expect(plots, `plots tier ${tier}`).toBeGreaterThan(0.5);
      expect(share(200, (k) => block(B.HOUSE, tier, 0, k).features.some((f) => f.kind === 'garden'))).toBe(0);
    }
  });

  it('buildings per block fall from the centre to the outskirts, in every era', () => {
    for (let tier = 1; tier <= 7; tier++) {
      const mean = (zone: Zone) => { let n = 0; for (const b of [...PUBLIC, B.HOUSE, B.SUBURB]) for (let k = 0; k < 40; k++) n += block(b, tier, zone, k).lots.length; return n / 280; };
      const [c, i, o] = [mean(0), mean(1), mean(2)];
      expect(c > i && i > o, `tier ${tier}: ${c.toFixed(2)} ${i.toFixed(2)} ${o.toFixed(2)}`).toBe(true);
    }
  });

  it('blocks outside a town (hand-made contexts, the aerial photo) keep their grounds as they were', () => {
    const p = composeBlock({ b: B.FACTORY, tier: 6, band: 'city', nb: Array(8).fill('built'), h: 5 });
    expect(p.lots.length).toBe(1);
    expect(p.features.map((f) => f.kind)).toEqual(expect.arrayContaining(['yard', 'parking']));
  });
});
