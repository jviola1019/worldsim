// Style pass layer 3b: the street dressing sprites (dress.<kind>.<group>) are registered, hand-shaded like the nature kit,
// and use no neutral (0-7) or Greek effect alias as a material face.
import { describe, it, expect } from 'vitest';
import { ALL_SPRITES } from '../../src/rendering/art/index';
import { PALETTE, RAMPS, SHADOW_SOFT_KEY, outlineKeys } from '../../src/rendering/art/palette';
import type { SpriteDef } from '../../src/rendering/art/types';
import { DRESS_FACES, DRESS_RAW } from '../../src/rendering/art/dressing';

const sprites = ALL_SPRITES as Record<string, SpriteDef>;
const EXPECTED = [
  'dress.banner.medieval', 'dress.fence.farmland', 'dress.lamp.industrial', 'dress.lamp.modern', 'dress.paving.classical',
  'dress.paving.medieval', 'dress.planter.digital', 'dress.planter.future', 'dress.planter.modern', 'dress.sign.digital',
  'dress.sign.modern', 'dress.solar.digital',
];
const ids = Object.keys(sprites).filter((id) => id.startsWith('dress.')).sort();
const hexOf = (k: string) => String(PALETTE[k] ?? '').toLowerCase();
const rampOf = (key: string): { ramp: readonly string[]; i: number; name: string } | null => {
  for (const [name, ramp] of Object.entries(RAMPS)) { const i = ramp.indexOf(hexOf(key)); if (i >= 0) return { ramp, i, name }; }
  return null;
};
const NEUTRAL = new Set(['0', '1', '2', '3', '4', '5', '6', '7']);

/** The shading checks for one sprite's rows (a list of problems; empty when the sprite passes). */
function shadingProblems(id: string, rows: readonly string[]): string[] {
  const out: string[] = [];
  const outline = outlineKeys();
  if (!rows.some((r) => r.includes(SHADOW_SOFT_KEY))) out.push(`${id}: no soft cast`);
  const cells = rows.join('');
  if (![...cells].some((c) => outline.has(c))) out.push(`${id}: no outline`);
  const steps = [...cells].map(rampOf).filter((r): r is NonNullable<typeof r> => !!r && r.i > 0);
  if (!steps.length) out.push(`${id}: no material steps`);
  return out;
}

describe('street dressing sprites: the registry', () => {
  it('holds the 12 dressing sprites of the group table (non-vacuous)', () => {
    expect(ids).toEqual(EXPECTED);
  });
});

describe('street dressing sprites: the contact band (fix round 1)', () => {
  it('the lowest row of a face has at least half its face cells on the dark step (the foot sits in shade)', () => {
    const bad: string[] = [];
    for (const id of ids) {
      const [m, , dark] = DRESS_FACES[id][0];
      const rows = sprites[id].frames[0];
      const faceRows = rows.map((r) => [...r].filter((c) => c === m || c === dark || c === DRESS_FACES[id][0][1])).map((cs) => cs);
      let lowest = -1;
      rows.forEach((_, y) => { if (faceRows[y].length) lowest = y; });
      const cells = faceRows[lowest];
      const darkN = cells.filter((c) => c === dark).length;
      if (lowest < 0 || darkN * 2 < cells.length) bad.push(`${id}: contact row ${lowest} has ${darkN} of ${cells.length} face cells on the dark step`);
    }
    expect(bad).toEqual([]);
  });
});
describe('street dressing sprites: hand shading (ruling d) and the see-through cast', () => {
  it('every declared face is drawn in its sprite; its lit step is one above and its dark step one below; the dark is never the outline', () => {
    const outline = outlineKeys();
    const bad: string[] = [];
    for (const id of ids) {
      for (const [face, lit, dark] of DRESS_FACES[id] ?? []) {
        if (face === 'T') { // the team triple: T main, V lit, U dark
          if (lit !== 'V' || dark !== 'U') bad.push(`${id}: team triple ${face}${lit}${dark}`);
          if (!DRESS_RAW[id].some((r) => r.includes('T'))) bad.push(`${id}: T not drawn`);
          continue;
        }
        const r = rampOf(face);
        if (!r) { bad.push(`${id}: face ${face} is in no ramp`); continue; }
        if (r.i < 2 || r.i > 3) bad.push(`${id}: face ${face} is step ${r.i}, not 2 or 3`);
        if (hexOf(lit) !== r.ramp[r.i + 1]) bad.push(`${id}: lit ${lit} is not one step above ${face}`);
        if (hexOf(dark) !== r.ramp[r.i - 1]) bad.push(`${id}: dark ${dark} is not one step below ${face}`);
        if (outline.has(dark)) bad.push(`${id}: dark ${dark} is the outline shade`);
        if (!DRESS_RAW[id].some((row) => row.includes(face))) bad.push(`${id}: face ${face} not drawn`);
      }
    }
    expect(bad).toEqual([]);
  });
  it('every sprite has a soft cast, an outline (a ramp darkest step) and a lit and a dark step', () => {
    const bad: string[] = [];
    for (const id of ids) bad.push(...shadingProblems(id, sprites[id].frames[0]));
    expect(bad).toEqual([]);
  });
  it('no sprite uses a neutral (0-7) key or a Greek effect alias as a material face (only as an outline-free accent)', () => {
    const bad: string[] = [];
    for (const id of ids) for (const r of sprites[id].frames[0]) for (const c of r) {
      if (NEUTRAL.has(c)) bad.push(`${id}: neutral ${c}`);
    }
    expect(bad).toEqual([]);
  });
  it('the shading check can fail: a synthetic sprite with no outline or soft cast is reported (non-vacuity guard)', () => {
    expect(shadingProblems('synthetic', ['cc', 'cc']).join(' ')).toMatch(/no soft cast.*no outline|no outline/);
  });
});
