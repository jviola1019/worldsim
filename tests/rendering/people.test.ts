/** Simple start (2026-12-25), task 1: people drawn from parts, made on first use from an id that spells out the look. */
import { describe, it, expect, beforeAll } from 'vitest';
import { Atlas, MAX_LOOKS } from '../../src/rendering/atlas';
import { FRAME, OUTFITS, TOOLS, personDef, personId, type Body } from '../../src/rendering/art/people';
import { rasterizeSprite } from '../../src/rendering/art/raster';

const body = (o: Partial<Body> = {}): Body => ({ sex: 'f', age: 'adult', skin: 1, hair: 1, style: 0, kin: 'human', ...o });
const AGES = ['child', 'young', 'adult', 'elder'] as const, KINS = ['human', 'sylvan', 'delver', 'grakk'] as const;
const def = (b: Body, outfit: (typeof OUTFITS)[number] = '3', tool: (typeof TOOLS)[number] = '') => personDef(personId(b, outfit, tool))!;
const cells = (rows: readonly string[]) => rows.join('');
const solid = (rows: readonly string[]) => [...cells(rows)].filter((c) => c !== '.').length;
const top = (rows: readonly string[]) => rows.findIndex((r) => /[^.]/.test(r));
const differ = (a: readonly string[], b: readonly string[]) => [...cells(a)].filter((c, i) => c !== cells(b)[i]).length;

describe('people drawn from parts', () => {
  it('every body, outfit and tool is 13 x 16 px, 11 frames, whole and inside its frame', () => {
    const looks = [...OUTFITS.map((o) => [o, ''] as const), ...TOOLS.map((t) => ['3', t] as const)];
    for (const sex of ['f', 'm'] as const) for (const age of AGES) for (const [outfit, tool] of looks) {
      const d = def(body({ sex, age }), outfit, tool);
      expect([d.w, d.h, d.frames.length]).toEqual([13, 16, 11]);
      expect(d.frames.every((f) => f.length === 16 && f.every((r) => r.length === 13))).toBe(true);
      expect(Math.min(...d.frames.map(solid)), `${sex} ${age} ${outfit} ${tool}`).toBeGreaterThan(age === 'child' ? 40 : 60);
      // the feet stand on the anchor row in every frame but the fall
      for (const [i, f] of d.frames.entries()) if (i !== FRAME.fall) expect(/[^.]/.test(f[15]), `${outfit} ${tool} frame ${i}`).toBe(true);
    }
  });

  it('a stride has four different steps, a blink shuts only the eyes, and work moves the tool', () => {
    for (const sex of ['f', 'm'] as const) {
      const d = def(body({ sex }), '3', 'hoe');
      const walk = FRAME.walk.map((i) => cells(d.frames[i]));
      expect(new Set(walk).size).toBe(4);
      const blink = differ(d.frames[FRAME.stand], d.frames[FRAME.blink]);
      expect(blink).toBeGreaterThan(0);
      expect(blink).toBeLessThanOrEqual(2);
      expect(differ(d.frames[FRAME.work[0]], d.frames[FRAME.work[1]])).toBeGreaterThan(8);
      expect(new Set([FRAME.stand, FRAME.rest, FRAME.fall, FRAME.land].map((i) => cells(d.frames[i]))).size).toBe(4);
      expect(top(d.frames[FRAME.land])).toBeGreaterThan(top(d.frames[FRAME.stand])); // a landing person crouches
    }
  });

  it('women and men look different in every outfit of an age, and a child is at least 4 px shorter', () => {
    for (const o of ['0', '1', '2', '3', '4', '5', '6', '7'] as const) {
      const f = def(body(), o).frames[FRAME.stand], m = def(body({ sex: 'm' }), o).frames[FRAME.stand];
      expect(differ(f, m), `outfit ${o}`).toBeGreaterThan(12);
    }
    const adult = def(body()).frames[FRAME.stand], child = def(body({ age: 'child' })).frames[FRAME.stand];
    expect(top(child) - top(adult)).toBeGreaterThanOrEqual(4);
  });

  it('everybody wears the nation colour, and every people has its own face', () => {
    for (const outfit of OUTFITS) for (const sex of ['f', 'm'] as const) {
      const n = [...cells(def(body({ sex }), outfit).frames[FRAME.stand])].filter((c) => 'TUV'.includes(c)).length;
      expect(n, `${sex} ${outfit}`).toBeGreaterThanOrEqual(3);
    }
    const px = (b: Body) => rasterizeSprite(def(b)).data.join();
    expect(new Set(KINS.map((kin) => px(body({ kin })))).size).toBe(4);
    expect(new Set([0, 1, 2, 3, 4].map((skin) => px(body({ skin })))).size).toBe(5);
    expect(px(body({ age: 'elder', hair: 0 }))).toBe(px(body({ age: 'elder', hair: 3 }))); // grey, whatever it was
  });

  it('the id spells the look: the same id gives the same drawing, a wrong one gives none', () => {
    const id = personId(body({ skin: 2, hair: 1, style: 3 }), '3', 'basket');
    expect(id).toBe('p.fa213h.3.basket');
    expect(personDef(id)).toEqual(personDef(id));
    for (const bad of ['p.', 'p.fa213h.9.', 'p.xa213h.3.', 'p.fa213h.3.axe', 'p.fa913h.3.', 'unit.farmer', 'p.fa213h.constructor.', 'p.fa213h.3.toString']) expect(personDef(bad), bad).toBeUndefined();
  });
});

describe('the atlas draws people on first use', () => {
  beforeAll(() => {
    (globalThis as any).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData: () => {} }) }) };
  });

  it('once per look and nation colour, and not at all for a wrong id', () => {
    const atlas = new Atlas(), id = personId(body(), '3', 'hoe');
    expect(atlas.holds(id, '#3a7bd5')).toBe(false);
    const blue = atlas.get(id, '#3a7bd5')!;
    expect([blue.w, blue.h, blue.frames, blue.ax, blue.ay]).toEqual([13, 16, 11, 6, 15]);
    expect(atlas.holds(id, '#3a7bd5')).toBe(true);
    expect(atlas.get(id, '#3a7bd5')).toBe(blue);
    expect(atlas.get(id, '#d5443a')).not.toBe(blue);
    expect(atlas.has('p.nobody')).toBe(false);
    expect(atlas.get('p.nobody')).toBeUndefined();
  });

  it('a very long game drops the people together, only between frames, and tells the GPU copy', () => {
    const atlas = new Atlas(), id = personId(body(), '3', 'hoe');
    for (let n = 0; n <= MAX_LOOKS; n++) atlas.get('p.missing' + n);
    expect(atlas.generation).toBe(0);
    const kept = atlas.get(id)!;
    atlas.trimPeople();
    expect(atlas.generation).toBe(1);
    expect(atlas.get(id)).not.toBe(kept);
    atlas.trimPeople();
    expect(atlas.generation).toBe(1); // under the limit nothing is dropped
  });
});
