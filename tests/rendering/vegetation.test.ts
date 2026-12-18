// Style pass layer 1b, slice 4 (vegetation): hand shading per vegetation sprite, the round see-through cast and the contact band.
import { describe, it, expect } from 'vitest';
import { ALL_SPRITES } from '../../src/rendering/art/index';
import { PALETTE, RAMPS, SHADOW_SOFT_KEY, castShadowLen, outlineKeys } from '../../src/rendering/art/palette';
import { VEG_FACES, VEG_RAW, type VegFace } from '../../src/rendering/art/vegetation';
import type { SpriteDef } from '../../src/rendering/art/types';

const ids = Object.keys(ALL_SPRITES).filter((id) => id.startsWith('veg.')).sort();
const defOf = (id: string) => (ALL_SPRITES as Record<string, SpriteDef>)[id];
const hexOf = (k: string) => String(PALETTE[k] ?? '').toLowerCase();
const isSoft = (c: string) => c === SHADOW_SOFT_KEY;
const isBody = (c: string) => c !== '.' && !isSoft(c);

/** The ramp and step of a palette key: the first ramp (RAMPS order) holding its colour. Null for keys in no ramp. */
function rampOf(key: string): { ramp: readonly string[]; i: number } | null {
  const hex = hexOf(key);
  for (const ramp of Object.values(RAMPS)) {
    const i = ramp.indexOf(hex);
    if (i >= 0) return { ramp, i };
  }
  return null;
}

/** Body rows: the rows that hold a body cell (soft cast cells excluded). */
function bodyBox(rows: string[]): { x0: number; x1: number; y0: number; y1: number; height: number } {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  rows.forEach((r, y) => [...r].forEach((c, x) => {
    if (!isBody(c)) return;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }));
  return { x0, x1, y0, y1, height: y1 - y0 + 1 };
}

/**
 * The face declarations name real ramp steps: lit one step up, dark one step down, the face at step 2 or 3 (so the dark step
 * is step 1 or more, never the outline ramp[0], ruling d). Fix round 1 (I1).
 */
function declarationProblems(id: string): string[] {
  const out: string[] = [];
  const outline = outlineKeys();
  for (const [face, lit, dark] of VEG_FACES[id] ?? []) {
    const r = rampOf(face);
    if (!r) { out.push(`${id}: face ${face} is in no ramp`); continue; }
    if (r.i < 2 || r.i > 3) out.push(`${id}: face ${face} is step ${r.i}, not 2 or 3`);
    if (hexOf(lit) !== r.ramp[r.i + 1]) out.push(`${id}: lit ${lit} is not one step above face ${face}`);
    if (hexOf(dark) !== r.ramp[r.i - 1]) out.push(`${id}: dark ${dark} is not one step below face ${face}`);
    if (outline.has(dark)) out.push(`${id}: dark ${dark} of face ${face} is the outline shade`);
  }
  return out;
}

/**
 * The sprite is shaded: at least one lit key of its faces (one step above) sits on a top-left facing edge, and at least one
 * dark key (one step below) on a bottom-right facing edge. Per sprite, as the brief's check; a face too small to show both
 * edges is covered by the sprite's other faces.
 */
function paintProblems(id: string, def: SpriteDef, faces: readonly (readonly string[])[]): string[] {
  const rows = def.frames[0];
  const cell = (y: number, x: number) => (y >= 0 && y < rows.length ? rows[y][x] ?? '.' : '.');
  // Fix round 1 (I2): the dark edge must be a non-outline dark step; the outline is not a shading step.
  const outline = outlineKeys();
  const lits = new Set(faces.map((f) => f[1])), darks = new Set(faces.map((f) => f[2]).filter((k) => !outline.has(k)));
  let lightEdge = false, darkEdge = false;
  rows.forEach((r, y) => [...r].forEach((c, x) => {
    if (lits.has(c) && (cell(y - 1, x) !== c || cell(y, x - 1) !== c)) lightEdge = true;
    if (darks.has(c) && (cell(y + 1, x) !== c || cell(y, x + 1) !== c)) darkEdge = true;
  }));
  const out: string[] = [];
  if (!lightEdge) out.push(`${id}: no lit step on a top-left facing edge`);
  if (!darkEdge) out.push(`${id}: no dark step on a bottom-right facing edge`);
  return out;
}

/**
 * The contact band: the lowest row with a non-outline body cell is the contact row (the plinth outline below it is not
 * counted). At least half of its non-outline cells must be the darkest two non-outline steps of their ramp (steps 1 and 2).
 * Outline cells count in the denominator only, so an outline-only row cannot pass.
 */
function contactProblems(id: string, def: SpriteDef): string[] {
  const rows = def.frames[0];
  const outline = outlineKeys();
  const contact = rows.map((r, y) => ({ y, cells: [...r].filter((c) => isBody(c) && !outline.has(c)) })).filter((r) => r.cells.length > 0).pop();
  if (!contact) return [`${id}: no non-outline body row to stand on the ground`];
  const band = contact.cells.filter((c) => { const r = rampOf(c); return !!r && (r.i === 1 || r.i === 2); }).length;
  const all = [...rows[contact.y]].filter((c) => isBody(c)).length;
  return band / all < 0.5 ? [`${id}: contact band ${band}/${all} cells in the darkest two non-outline steps (need 50%)`] : [];
}

/** The see-through cast: soft cells only, dithered (no two touch), reaching castShadowLen(bodyHeight) +-1 px down and right. */
function castProblems(id: string, def: SpriteDef): string[] {
  const rows = def.frames[0];
  const box = bodyBox(rows);
  const L = castShadowLen(box.height);
  const soft: [number, number][] = [];
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (isSoft(c)) soft.push([x, y]); }));
  if (soft.length === 0) return [`${id}: no soft cast`];
  const out: string[] = [];
  const has = (x: number, y: number) => y >= 0 && y < rows.length && rows[y][x] !== undefined && isSoft(rows[y][x]);
  if (soft.some(([x, y]) => has(x + 1, y) || has(x - 1, y) || has(x, y + 1) || has(x, y - 1))) out.push(`${id}: soft cast cells touch (not dithered)`);
  const maxX = Math.max(...soft.map(([x]) => x)), maxY = Math.max(...soft.map(([, y]) => y));
  if (Math.abs(maxX - box.x1 - L) > 1) out.push(`${id}: cast reaches ${maxX - box.x1} px right, castShadowLen is ${L} (+-1)`);
  if (Math.abs(maxY - box.y1 - L) > 1) out.push(`${id}: cast reaches ${maxY - box.y1} px down, castShadowLen is ${L} (+-1)`);
  return out;
}

describe('vegetation: every vegetation sprite is in the declared set (style pass layer 1b, slice 4)', () => {
  it('finds the 30 vegetation sprites, each with its face declaration', () => {
    expect(ids.length).toBe(30); // non-vacuous
    expect(Object.keys(VEG_FACES).sort()).toEqual(ids);
    for (const id of ids) expect(VEG_FACES[id].length, id).toBeGreaterThan(0);
  });
  it('every face declaration names the real ramp step: lit one above, dark one below, the face at step 1 to 3', () => {
    expect(ids.flatMap(declarationProblems)).toEqual([]);
  });
});

describe('vegetation: hand shading, light from the top left', () => {
  it('every vegetation sprite paints each declared face with a lit top-left edge and a dark bottom-right edge', () => {
    const problems = ids.flatMap((id) => paintProblems(id, defOf(id), VEG_FACES[id]));
    expect(problems).toEqual([]);
  });
});

/**
 * Canopy check (fix round 2): the most numerous ramp key of the hand-drawn body is a declared face, or the dark step of a
 * declared face drawn with at least as many cells. Otherwise the canopy is flat: no lit step, or no step to shade it by.
 */
function canopyProblems(id: string, raw: readonly string[], faces: readonly VegFace[]): string[] {
  const outline = outlineKeys();
  const cnt = new Map<string, number>();
  for (const r of raw) for (const c of r) {
    if (c === '.' || isSoft(c) || outline.has(c) || !rampOf(c)) continue;
    cnt.set(c, (cnt.get(c) ?? 0) + 1);
  }
  const max = Math.max(0, ...cnt.values());
  const count = (k: string) => cnt.get(k) ?? 0;
  const flat = [...cnt].filter(([, n]) => n === max).map(([k]) => k).filter((k) => {
    if (faces.some(([f]) => f === k)) return false;
    const owner = faces.find(([, , d]) => d === k);
    return !(owner && count(owner[0]) >= max);
  });
  return flat.length ? [`${id}: canopy ${flat.join(',')} (${max} cells) is flat: not a declared face, nor the dark step of one drawn as much`] : [];
}

describe('vegetation: every declared face is drawn in its body and covers the canopy (fix round 2)', () => {
  it('every declared face key appears in the hand-drawn body', () => {
    const missing = ids.flatMap((id) => (VEG_FACES[id] ?? []).filter(([f]) => !VEG_RAW[id].some((r) => r.includes(f))).map(([f]) => `${id}: face ${f} not drawn`));
    expect(missing).toEqual([]);
  });
  it('the most numerous ramp key of each sprite is lit and dark, not flat (canopy check)', () => {
    expect(ids.flatMap((id) => canopyProblems(id, VEG_RAW[id], VEG_FACES[id] ?? []))).toEqual([]);
  });
  it('a canopy drawn in step 1 with no face fails the canopy check (non-vacuity guard)', () => {
    const raw = ['iiii', 'iiii', 'iiii'];
    expect(canopyProblems('synthetic', raw, [['j', 'k', 'i']]).join(' ')).toMatch(/canopy i .*flat/);
  });
});

describe('vegetation: the contact band where the trunk or plant meets the ground', () => {
  it('every vegetation sprite has at least half its contact row in the darkest two non-outline steps', () => {
    expect(ids.flatMap((id) => contactProblems(id, defOf(id)))).toEqual([]);
  });
});

describe('vegetation: the round see-through cast, length castShadowLen(bodyHeight) +-1, dithered, no blur', () => {
  it('every vegetation sprite carries a soft cast of the right length, and none is a hard or blurred shadow', () => {
    expect(ids.flatMap((id) => castProblems(id, defOf(id)))).toEqual([]);
  });
});

describe('vegetation: the checks themselves can fail (non-vacuity guard)', () => {
  it('a canopy with no lit or dark step fails the paint check', () => {
    const def = { w: 3, h: 3, frames: [['iii', 'iii', 'iii']] } as SpriteDef;
    expect(paintProblems('synthetic', def, [['i', 'j', 'h']]).length).toBe(2);
  });
  it('a sprite whose only bottom-right edge is the outline shade fails the paint check (fix round 1, I2)', () => {
    const def = { w: 2, h: 2, frames: [['jj', 'jh']] } as SpriteDef;
    expect(paintProblems('synthetic', def, [['i', 'j', 'h']]).join(' ')).toMatch(/no dark step/);
  });
  it('a face at ramp step 1 with the outline as its dark step fails the declaration check (fix round 1, I1)', () => {
    expect(declarationProblems('veg.pine.0').length).toBe(0);
    const bad = { 'synthetic': [['i', 'j', 'h']] } as Record<string, readonly VegFace[]>;
    const saved = VEG_FACES['veg.pine.0'];
    (VEG_FACES as Record<string, readonly VegFace[]>)['veg.pine.0'] = bad.synthetic;
    try { expect(declarationProblems('veg.pine.0').join(' ')).toMatch(/not 2 or 3.*outline shade|outline shade/); }
    finally { (VEG_FACES as Record<string, readonly VegFace[]>)['veg.pine.0'] = saved; }
  });
  it('a cast four px too long for a 4-row body fails the cast check', () => {
    const body = (x: number, y: number) => x >= 0 && x <= 3 && y >= 0 && y <= 3;
    const rows = Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) =>
      body(x, y) ? 'j' : body(x - 4, y - 4) ? SHADOW_SOFT_KEY : '.').join(''));
    expect(castProblems('synthetic', { w: 8, h: 8, frames: [rows] } as SpriteDef).join(' ')).toMatch(/castShadowLen is 2/);
  });
  it('an outline-only contact row fails the contact check', () => {
    const def = { w: 3, h: 2, frames: [['ggg', 'ggg']] } as SpriteDef;
    expect(contactProblems('synthetic', def).length).toBe(1);
  });
});
