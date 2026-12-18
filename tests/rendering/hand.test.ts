/**
 * Round 10 addendum: a pixel hand drops placed people and animals onto the map. Visual only: it lives
 * in sim.fx (never saved or digested) and draws no random numbers; the placement itself happens on the tap.
 */
import { describe, it, expect } from 'vitest';
import { POWERS, applyPower, isPlacingPower } from '../../src/powers/powers';
import { FX_BY_POWER, isSpec } from '../../src/sim/conceptFx';
import { ALL_SPRITES } from '../../src/rendering/art/index';
import { HAND_SPRITES, HAND_MATERIALS } from '../../src/rendering/art/hand';
import { PALETTE, outlineKeys, hexToRgb } from '../../src/rendering/art/palette';
import { FxLayer } from '../../src/rendering/layers/fx';
import { encodeWorld, decodeWorld } from '../../src/persistence/serialize';
import { Simulation } from '../../src/sim/simulation';
import { makeSim } from '../helpers';

const PLACING = POWERS.filter((p) => p.id.startsWith('spawn_') && p.id !== 'spawn_army' || p.id.startsWith('animal_'));
const ctx = { selectedCiv: 0 };
const land = (sim: Simulation) => {
  const m = sim.w.map;
  for (let i = 0; i < m.n; i++) if (m.isLand(i) && m.hasFreshWater(i)) return [m.xOf(i), m.yOf(i)] as const;
  throw new Error('no land');
};

describe('placing hand', () => {
  it('every placing power shows the hand, carrying a sprite the atlas has', () => {
    expect(PLACING.length).toBeGreaterThan(20);
    for (const p of PLACING) {
      expect(isPlacingPower(p.id), p.id).toBe(true);
      const e = FX_BY_POWER[p.id];
      expect(isSpec(e) && e.kind, p.id).toBe('fx.hand');
      const sprite = isSpec(e) ? e.sprite : undefined;
      expect(sprite && ALL_SPRITES[sprite], `${p.id} sprite ${sprite}`).toBeTruthy();
    }
    expect(isPlacingPower('spawn_army')).toBe(false);
    expect(isPlacingPower('raise')).toBe(false);
    expect((FX_BY_POWER.animal_deer as { sprite: string }).sprite).toBe('ani.deer');
  });

  it('fx.hand is an alias of the open pose: two frames, rest and fingers flexed', () => {
    expect(ALL_SPRITES['fx.hand'].frames.length).toBe(2);
    expect(ALL_SPRITES['fx.hand']).toBe(ALL_SPRITES['fx.hand.open']);
  });

  it('a placement plays the hand with the placed sprite; a refused one plays none', () => {
    const sim = makeSim('hand-1', 48, (c) => { c.settings.startCivs = 0; });
    const [x, y] = land(sim);
    expect(applyPower(sim, 'animal_fish', x, y, 1, ctx)).not.toBeNull(); // fish on land: refused
    expect(sim.fx.some((f) => f.kind === 'fx.hand')).toBe(false);
    expect(applyPower(sim, 'animal_deer', x, y, 1, ctx)).toBeNull();
    const hand = sim.fx.find((f) => f.kind === 'fx.hand');
    expect(hand?.sprite).toBe('ani.deer');
  });

  it('the hand changes no history: the same placement with and without its effect leaves the same world', () => {
    const a = makeSim('hand-2', 48, (c) => { c.settings.startCivs = 0; });
    a.syncRng();
    const b = new Simulation(decodeWorld(encodeWorld(a.w)));
    const [x, y] = land(a);
    applyPower(a, 'spawn_human', x, y, 1, ctx);
    applyPower(b, 'spawn_human', x, y, 1, ctx);
    b.fx.length = 0; // no hand in this copy
    a.runYears(5);
    b.runYears(5);
    expect(a.digest()).toBe(b.digest());
  });
});

// Fix round 1 (task 1 review, findings 3 to 6). Cells are compared by class, so the lit and dark steps do not matter.
const cellsOf = (frame: string[]) => frame.map((r) => [...r]);
const CLASS: Record<string, string> = { '.': '.', '¤': '.', a: 'O', E: 'C', 'ŝ': 'N' };
const classesOf = (frame: string[]) => cellsOf(frame).map((r) => r.map((c) => CLASS[c] ?? 'F'));
const HAND_KEYS_NEUTRAL = /[0-7]/;

describe('god hand fix round 1 (task 1 review)', () => {
  it('finding 3: point frame 1 is the press, the index finger moved 1 px down and nothing else', () => {
    const [rest, press] = HAND_SPRITES['fx.hand.point'].frames.map(classesOf);
    const bad: string[] = [];
    for (let y = 0; y < rest.length; y++) for (let x = 0; x < rest[y].length; x++) {
      if (x >= 4 && x <= 5) continue; // the index: columns 4 and 5
      if (press[y][x] !== rest[y][x]) bad.push(`(${x},${y}) ${rest[y][x]} -> ${press[y][x]}`);
    }
    for (let y = 11; y <= 15; y++) for (let x = 4; x <= 5; x++) {
      // body, not class: the lit and edge steps can change where the index meets the curled fingers
      if ((press[y + 1][x] === '.') !== (rest[y][x] === '.')) bad.push(`index (${x},${y}) not at ${y + 1}`);
    }
    for (let x = 4; x <= 5; x++) if (press[11][x] === '.') bad.push(`index top (${x},11) not refilled from the fist`);
    expect(bad).toEqual([]);
  });

  it('finding 4: no hand face uses the neutral keys 0 to 7 (ruling d)', () => {
    const bad: string[] = [];
    for (const [id, def] of Object.entries(HAND_SPRITES)) {
      def.frames.forEach((f, i) => cellsOf(f).forEach((r, y) => r.forEach((c, x) => {
        if (HAND_KEYS_NEUTRAL.test(c)) bad.push(`${id}[${i}] (${x},${y}) uses '${c}'`);
      })));
    }
    expect(bad).toEqual([]);
  });

  it('finding 5: each hand material has its own keys, rising luminance, and lit, dark and mid cells in place', () => {
    const lum = (k: string) => {
      const [r, g, b] = hexToRgb(PALETTE[k]);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const owner = new Map<string, string>();
    const problems: string[] = [];
    for (const [m, spec] of Object.entries(HAND_MATERIALS)) {
      const keys = [...spec.ramp, ...spec.extra];
      for (const k of keys) {
        if (!(k in PALETTE)) problems.push(`${m}: key '${k}' is not in the palette`);
        if (owner.has(k)) problems.push(`'${k}' is used by ${owner.get(k)} and ${m}`);
        if (HAND_KEYS_NEUTRAL.test(k) || outlineKeys().has(k)) problems.push(`${m}: '${k}' is a neutral or outline key`);
        owner.set(k, m);
      }
      for (let i = 1; i < spec.ramp.length; i++) {
        if (!(lum(spec.ramp[i]) > lum(spec.ramp[i - 1]))) problems.push(`${m}: ramp step ${spec.ramp[i]} is not lighter than ${spec.ramp[i - 1]}`);
      }
    }
    const face = new Set(owner.keys());
    for (const [id, def] of Object.entries(HAND_SPRITES)) {
      def.frames.forEach((f, i) => {
        const g = cellsOf(f);
        const at = (x: number, y: number) => (y >= 0 && y < g.length && x >= 0 && x < g[y].length ? g[y][x] : '.');
        const isFace = (x: number, y: number) => face.has(at(x, y));
        g.forEach((r, y) => r.forEach((c, x) => {
          if (!face.has(c)) return;
          const m = owner.get(c)!;
          const spec = HAND_MATERIALS[m as keyof typeof HAND_MATERIALS];
          const where = `${id}[${i}] (${x},${y}) '${c}'`;
          if (c === spec.ramp[1]) {
            if (!(isFace(x - 1, y) && isFace(x + 1, y) && isFace(x, y - 1) && isFace(x, y + 1))) problems.push(`${where}: mid cell on an edge`);
          } else if (c === spec.ramp[2]) {
            if (isFace(x - 1, y) && isFace(x, y - 1)) problems.push(`${where}: lit cell with no lit edge (top or left)`);
          } else if (c === spec.ramp[0]) {
            if (isFace(x + 1, y) && isFace(x, y + 1)) problems.push(`${where}: dark cell with no shaded edge (bottom or right)`);
          }
        }));
      });
    }
    expect(problems).toEqual([]);
  });

  it('finding 6: the drop draws the closed carry while descending, the opening frames as it opens, then the open hand', () => {
    const drawn: string[] = [];
    const atlas = {
      has: () => true,
      get: () => undefined,
      draw: (_c: unknown, id: string) => { drawn.push(id); },
    };
    const layer = new FxLayer({} as never, atlas as never, () => {});
    const view = { reduceMotion: false, cam: { zoom: 1 } } as never;
    const hand = (p: number) => {
      drawn.length = 0;
      (layer as unknown as { drawHand: (c: unknown, v: unknown, x: number, y: number, p: number, s: string) => string })
        .drawHand({ save() {}, restore() {} }, view, 3, 3, p, 'ani.deer');
      return drawn.filter((id) => id.startsWith('fx.hand'));
    };
    expect(hand(0.1)).toEqual(['fx.hand.carry']);
    expect(hand(0.5)).toEqual(['fx.hand.opening']);
    expect(hand(0.8)).toEqual(['fx.hand.open']);
    expect(hand(0.1).includes('fx.hand')).toBe(false);
  });
});
