/** The owner's art review of 2026-12-23 (docs/superpowers/plans/2026-12-23-art-review.md): what they asked to bring back or redraw. */
import { describe, expect, it } from 'vitest';
import { ALL_SPRITES } from '../../src/rendering/art/index';
import { luminanceOf, PALETTE, SHADOW_SOFT_KEY } from '../../src/rendering/art/palette';
import type { SpriteDef } from '../../src/rendering/art/types';

const rows = (id: string) => (ALL_SPRITES as Record<string, SpriteDef>)[id].frames[0];
const near = (key: string) => !!PALETTE[key] && luminanceOf(key) >= luminanceOf('6'); // near white or white
const count = (rs: string[], f: (c: string) => boolean) => rs.join('').split('').filter(f).length;

describe('art review: buildings', () => {
  it('the dam spills white foam, and the barn door carries a white X', () => {
    expect(count(rows('bld32.HYDRO.6.front'), near)).toBeGreaterThanOrEqual(8);
    const barn = rows('bld32.FARM.1.front');
    const at = barn.findIndex((r) => /Ɲ..Ɲ/.test(r));
    expect(at, 'the top row of the X').toBeGreaterThan(0);
    const x = barn[at].search(/Ɲ..Ɲ/);
    const lit = [0, 1, 2, 3].map((dy) => [...barn[at + dy].slice(x, x + 4)].map((c) => (near(c) ? 'X' : '.')).join(''));
    expect(lit).toEqual(['X..X', '.XX.', '.XX.', 'X..X']);
  });

  it('the third wooden house is darker than the first, on both facings', () => {
    const wall = (id: string) => { // the most used body colour of the wall rows
      const n = new Map<string, number>();
      for (const c of rows(id).slice(5).join('')) if (c !== '.' && c !== SHADOW_SOFT_KEY && PALETTE[c]) n.set(c, (n.get(c) ?? 0) + 1);
      return [...n].sort((a, b) => b[1] - a[1])[0][0];
    };
    for (const f of ['front', 'back']) expect(luminanceOf(wall(`lot.house.a.2.${f}`)), f).toBeLessThan(luminanceOf(wall(`lot.house.a.0.${f}`)) * 0.75);
  });

  it('a police station has a wide blue sign with a gold badge, and blue windows each side', () => {
    for (const t of [5, 6, 7]) {
      const r = rows(`bld32.POLICE_STATION.${t}.front`);
      const sign = r.filter((x) => /y{2,}o{1,4}y{2,}/.test(x));
      expect(sign.length, `tier ${t}: sign rows with the badge`).toBeGreaterThanOrEqual(2);
      const panes = r.filter((x) => (x.match(/[qz]z/g) ?? []).length === 2);
      expect(panes.length, `tier ${t}: rows with two windows`).toBeGreaterThanOrEqual(2);
    }
  });
});
