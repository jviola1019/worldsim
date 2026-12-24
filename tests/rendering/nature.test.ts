// Style pass layer 2: the round nature kit (nat.* sprites) passes the close lint, and is hand-shaded like the vegetation.
import { describe, it, expect } from 'vitest';
import { ALL_SPRITES } from '../../src/rendering/art/index';
import { PALETTE, RAMPS, SHADOW_SOFT_KEY, outlineKeys } from '../../src/rendering/art/palette';
import { lintCloseSprite } from '../../src/rendering/art/closeArt';
import { NATURE_KINDS, NATURE_VARIANTS } from '../../src/rendering/natureScatter';
import { NAT_FACES, NAT_RAW } from '../../src/rendering/art/nature';
import type { SpriteDef } from '../../src/rendering/art/types';

const sprites = ALL_SPRITES as Record<string, SpriteDef>;
const ids = Object.keys(sprites).filter((id) => id.startsWith('nat.')).sort();
const LIMITS = { maxW: 20, maxH: 20 }; // decor: the orchard row is the widest (three crowns)
const RELIEF = { maxW: 46, maxH: 49 }; // peaks and knolls: up to a tile and a half with their cast; a chunk has 64 px of room above
const limitsOf = (id: string) => (/^nat\.(peak|snowpeak|hill)\./.test(id) ? RELIEF : LIMITS);
const hexOf = (k: string) => String(PALETTE[k] ?? '').toLowerCase();
const rampStep = (key: string): { ramp: readonly string[]; i: number } | null => {
  for (const ramp of Object.values(RAMPS)) { const i = ramp.indexOf(hexOf(key)); if (i >= 0) return { ramp, i }; }
  return null;
};

describe('nature kit: the registry holds every kind and variant', () => {
  it('has one sprite per kind variant (non-vacuous)', () => {
    const want = Object.entries(NATURE_VARIANTS).flatMap(([k, n]) => Array.from({ length: n }, (_, v) => `nat.${k}.${v}`)).sort();
    expect(ids.length).toBe(want.length);
    expect(ids).toEqual(want);
    expect(Object.keys(NATURE_VARIANTS).sort()).toEqual([...NATURE_KINDS].sort());
  });
  it('declares the shading faces of every sprite', () => {
    expect(Object.keys(NAT_FACES).sort()).toEqual(ids);
  });
});

describe('nature kit: every nat.* sprite passes the close lint, outline included', () => {
  it('lintCloseSprite reports no problem for any nat sprite', () => {
    const problems = ids.flatMap((id) => lintCloseSprite(id, sprites[id], limitsOf(id)));
    expect(problems).toEqual([]);
  });
  it('the lint can fail: a sprite with a bare open edge is reported (non-vacuity guard)', () => {
    const bad = { w: 3, h: 3, frames: [['jjj', 'jjj', 'jjj']] } as SpriteDef;
    expect(lintCloseSprite('synthetic', bad, LIMITS).join(' ')).toMatch(/edge pixel|cast/);
  });
});

describe('nature kit: hand shading (ruling d: lit one step up, dark one step down, never the outline)', () => {
  it('every declared face is drawn in its sprite, and its dark step is not the outline', () => {
    const outline = outlineKeys();
    const bad: string[] = [];
    for (const id of ids) {
      for (const [face, lit, dark] of NAT_FACES[id]) {
        const r = rampStep(face);
        if (!r) { bad.push(`${id}: face ${face} is in no ramp`); continue; }
        if (r.i < 2 || r.i > 3) bad.push(`${id}: face ${face} is step ${r.i}, not 2 or 3`);
        if (hexOf(lit) !== r.ramp[r.i + 1]) bad.push(`${id}: lit ${lit} is not one step above ${face}`);
        if (hexOf(dark) !== r.ramp[r.i - 1]) bad.push(`${id}: dark ${dark} is not one step below ${face}`);
        if (outline.has(dark)) bad.push(`${id}: dark ${dark} is the outline shade`);
        if (!NAT_RAW[id].some((row) => row.includes(face))) bad.push(`${id}: face ${face} not drawn`);
      }
    }
    expect(bad).toEqual([]);
  });
  it('every sprite has a soft cast and a contact band on its lowest non-outline row', () => {
    const outline = outlineKeys();
    const bad: string[] = [];
    for (const id of ids) {
      const rows = sprites[id].frames[0];
      if (!rows.some((r) => r.includes(SHADOW_SOFT_KEY))) bad.push(`${id}: no soft cast`);
      const body = rows.map((r, y) => ({ y, cells: [...r].filter((c) => c !== '.' && c !== SHADOW_SOFT_KEY && !outline.has(c)) })).filter((r) => r.cells.length);
      const contact = body[body.length - 1];
      if (!contact) { bad.push(`${id}: no body row`); continue; }
      const band = contact.cells.filter((c) => { const r = rampStep(c); return !!r && (r.i === 1 || r.i === 2); }).length;
      if (band * 2 < contact.cells.length) bad.push(`${id}: contact row ${band}/${contact.cells.length} in the darkest two steps`);
    }
    expect(bad).toEqual([]);
  });
});
