/**
 * Round 10 addendum: a pixel hand drops placed people and animals onto the map. Visual only: it lives
 * in sim.fx (never saved or digested) and draws no random numbers; the placement itself happens on the tap.
 */
import { describe, it, expect } from 'vitest';
import { POWERS, applyPower, isPlacingPower } from '../../src/powers/powers';
import { FX_BY_POWER, isSpec } from '../../src/sim/conceptFx';
import { ALL_SPRITES } from '../../src/rendering/art/index';
import { personDef } from '../../src/rendering/art/people';
import { HAND_SPRITES, HAND_MATERIALS } from '../../src/rendering/art/hand';
import { PALETTE, outlineKeys, hexToRgb } from '../../src/rendering/art/palette';
import { TILE } from '../../src/rendering/camera';
import { FxLayer } from '../../src/rendering/layers/fx';
import { grabPhase, grabSpot, handAnchorX } from '../../src/rendering/handPose';
import { HAND_GRAB } from '../../src/sim/conceptFx';
import { playGrab } from '../../src/ui/game/grab';
import { addFx, type Sim } from '../../src/sim/context';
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
      expect(sprite && (ALL_SPRITES[sprite] ?? personDef(sprite)), `${p.id} sprite ${sprite}`).toBeTruthy();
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
      if (x >= 4 && x <= 6) continue; // the index: columns 4 to 6
      if (press[y][x] !== rest[y][x]) bad.push(`(${x},${y}) ${rest[y][x]} -> ${press[y][x]}`);
    }
    for (let y = 10; y <= 15; y++) for (let x = 4; x <= 6; x++) {
      // body, not class: the lit and edge steps can change where the index meets the curled fingers
      if ((press[y + 1][x] === '.') !== (rest[y][x] === '.')) bad.push(`index (${x},${y}) not at ${y + 1}`);
    }
    for (let x = 4; x <= 6; x++) if (press[10][x] === '.') bad.push(`index top (${x},10) not refilled from the fist`);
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

  it('the closed fist reads as a fist: four curled fingers side by side, and no cloth below the sleeve (owner, 2026-12-23)', () => {
    const f = cellsOf(HAND_SPRITES['fx.hand.carry'].frames[0]);
    const cloth = new Set<string>(HAND_MATERIALS.linen.ramp);
    const skin = new Set<string>([...HAND_MATERIALS.skin.ramp, ...HAND_MATERIALS.skin.extra]);
    const firstSkin = f.findIndex((r) => r.some((c) => skin.has(c)));
    expect(f.slice(firstSkin + 1).flat().filter((c) => cloth.has(c))).toEqual([]);
    // a finger is a run of skin between outline cells; the thumb may add a fifth run on the same row
    const runs = (r: string[]) => r.map((c) => (skin.has(c) ? 's' : ' ')).join('').trim().split(/ +/).length;
    expect(f.filter((r) => runs(r) >= 4).length).toBeGreaterThanOrEqual(3);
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

// God hand task 3: the drop timeline, the grab on select, and the reduced-motion grab.
describe('god hand task 3: drop, grab on select', () => {
  const drop = (p: number) => {
    const atlas = { has: () => true, get: () => undefined, draw: () => {} };
    const layer = new FxLayer({} as never, atlas as never, () => {});
    return (layer as unknown as { drawHand: (c: unknown, v: unknown, x: number, y: number, p: number, s: string) => string })
      .drawHand({ save() {}, restore() {} }, { reduceMotion: false, cam: { zoom: 1 }, tier: 'far' }, 3, 3, p, 'ani.deer');
  };

  it('the drop signature runs carry (0), the three opening frames (1 to 3), then the open hand (4)', () => {
    expect(drop(0.1)).toMatch(/^hand0y/);
    expect(drop(0.4)).toMatch(/^hand1y/);
    expect(drop(0.5)).toMatch(/^hand2y/);
    expect(drop(0.55)).toMatch(/^hand3y/);
    expect(drop(0.8)).toMatch(/^hand4y/);
  });

  it('the grab on select: a person, herd, settlement, army or band grabs; a tile, a nation or a religion does not', () => {
    const sim = {
      w: {
        settlements: new Map([[7, { x: 4, y: 5 }]]),
        herds: new Map([[2, { x: 6.5, y: 1.5 }]]),
        bands: new Map([[3, { x: 2, y: 2 }]]),
        armies: new Map(),
      },
    } as unknown as Simulation;
    const at = (kind: string, id: number, tool = 'inspect') => grabSpot(sim, tool, { kind, id }, 9, 9);
    expect(at('person', 1)).toEqual({ x: 9, y: 9 }); // no simple position: the tapped tile
    expect(at('herd', 2)).toEqual({ x: 6, y: 1 }); // a herd's x, y is its centre; the grab takes a tile corner
    expect(at('settlement', 7)).toEqual({ x: 9, y: 9 }); // a town is wide: the tapped tile, not its centre under the name label
    expect(at('band', 3)).toEqual({ x: 1.5, y: 1.5 });
    expect(at('army', 99)).toEqual({ x: 9, y: 9 }); // gone: the tapped tile
    expect(at('tile', 0)).toBeNull();
    expect(at('civ', 1)).toBeNull();
    expect(at('religion', 1)).toBeNull();
    expect(grabSpot(sim, 'inspect', null, 9, 9)).toBeNull();
  });

  it('the grab hand is centred on what it grabs, where the map draws it: a moving entity at x * TILE', () => {
    const sim = { w: { settlements: new Map([[7, { x: 4, y: 5 }]]), herds: new Map([[2, { x: 6.3, y: 1.8 }]]), bands: new Map(), armies: new Map() } } as unknown as Simulation;
    expect(handAnchorX(grabSpot(sim, 'inspect', { kind: 'herd', id: 2 }, 6, 1)!.x)).toBeCloseTo(6.3 * TILE, 9);
  });

  it('selecting an entity plays exactly one grab, a second tap replaces it, and a tile or a nation plays none', () => {
    const sim = { cache: {}, fx: [] as Sim['fx'], w: { settlements: new Map(), herds: new Map(), bands: new Map(), armies: new Map() } } as unknown as Simulation;
    addFx(sim, 'fx.smoke', 1, 1);
    playGrab(sim, 'inspect', { kind: 'tile', id: 1 }, 3, 3);
    playGrab(sim, 'inspect', { kind: 'civ', id: 1 }, 3, 3);
    expect(sim.fx.map((f) => f.kind)).toEqual(['fx.smoke']);
    playGrab(sim, 'inspect', { kind: 'person', id: 1 }, 3, 3);
    playGrab(sim, 'inspect', { kind: 'person', id: 2 }, 8, 8);
    expect(sim.fx.map((f) => [f.kind, f.x])).toEqual([['fx.smoke', 1], ['fx.grab', 8]]);
  });

  it('a tool in use never grabs: a tap uses the tool, a brush or a placing tool shows no grab', () => {
    const sim = { w: { settlements: new Map(), herds: new Map(), bands: new Map(), armies: new Map() } } as unknown as Simulation;
    expect(grabSpot(sim, 'spawn_human', { kind: 'person', id: 1 }, 9, 9)).toBeNull();
    expect(grabSpot(sim, 'ocean', { kind: 'person', id: 1 }, 9, 9)).toBeNull();
    expect(grabSpot(sim, 'inspect', { kind: 'person', id: 1 }, 9, 9)).toEqual({ x: 9, y: 9 });
  });

  it('the grab plays the opening sprite backward (fist last) and ends on the carry fist', () => {
    const at = (p: number) => grabPhase(p, false);
    expect([0.05, 0.2, 0.35].map((p) => [at(p).sprite, at(p).frame, at(p).stage])).toEqual([
      ['fx.hand.opening', 2, 0],
      ['fx.hand.opening', 1, 1],
      ['fx.hand.opening', 0, 2],
    ]);
    expect(at(0.6)).toMatchObject({ sprite: 'fx.hand.carry', frame: 0, stage: 3 });
  });

  it('the grab dips onto the target while closing (lowest at the end of the closing frames) and then lifts and fades', () => {
    expect(grabPhase(0, false).dy).toBe(-14); // above the target
    expect(grabPhase(0.4, false).dy).toBeCloseTo(0, 9); // on the top edge
    for (let p = 0.4; p < 1; p += 0.05) expect(grabPhase(p, false).dy).toBeLessThanOrEqual(0);
    expect(grabPhase(0.9, false).dy).toBeLessThan(grabPhase(0.5, false).dy); // lifting moves up (more negative)
    expect(grabPhase(0.95, false).alpha).toBeLessThan(grabPhase(0.5, false).alpha);
  });

  it('the selection pop scales 1 to 1.15 to 1 over the closing frames, and not under reduced motion', () => {
    expect(grabPhase(0, false).pop).toBeCloseTo(1, 9);
    expect(grabPhase(0.2, false).pop).toBeCloseTo(1.15, 9);
    expect(grabPhase(0.4, false).pop).toBeCloseTo(1, 9);
    expect(grabPhase(0.2, true).pop).toBe(1);
  });

  it('under reduced motion the grab is one still: the carry fist on the top edge', () => {
    expect(grabPhase(0.2, true)).toMatchObject({ sprite: 'fx.hand.carry', frame: 0, stage: 3, dy: 0, alpha: 1, pop: 1 });
  });

  /** Runs the fx layer over a grab, one frame per step; returns each frame's motion signature. */
  function runGrab(steps: number, dt: number, reduce: boolean, toggleAt = -1) {
    const sets: Record<string, string> = {};
    const atlas = { has: () => true, get: () => undefined, draw: () => {} };
    const sim = { fx: [] as Sim['fx'], w: { settlements: new Map() } };
    addFx(sim as unknown as Sim, 'fx.grab', 3, 3, HAND_GRAB.dur);
    const layer = new FxLayer(sim as unknown as Sim, atlas as never, (k: string, v: string) => { sets[k] = v; });
    const motions: string[] = [];
    let rm = reduce;
    for (let i = 0; i < steps; i++) {
      if (i === toggleAt) rm = !rm;
      layer.draw({ save() {}, restore() {} } as unknown as CanvasRenderingContext2D, { dt, t: i * dt, reduceMotion: rm, cam: { zoom: 1 }, tier: 'far' } as never);
      motions.push((sets.fxMotion ?? '').replace(/;$/, '')); // one effect per signature; strip the joiner
    }
    return { motions, left: sim.fx.length };
  }

  it('the grab draws the three closing frames, then the carry fist, and then ends', () => {
    const { motions, left } = runGrab(14, 0.1, false);
    const stages = motions.map((m) => (m.match(/grab(\d)y/) ?? [])[1]).filter(Boolean).map(Number);
    const seen = stages.filter((s, i) => i === 0 || s !== stages[i - 1]);
    expect(seen).toEqual([0, 1, 2, 3]);
    expect(left).toBe(0);
  });

  it('reduced motion holds grab-still for 0.5 s, then the grab ends', () => {
    const { motions, left } = runGrab(8, 0.1, true);
    const shown = motions.filter((m) => m !== '');
    expect(shown.length).toBeGreaterThanOrEqual(4);
    expect(shown.length).toBeLessThanOrEqual(5);
    expect(shown.every((m) => m === 'grab-still')).toBe(true);
    expect(left).toBe(0);
  });

  it('toggling reduced motion mid-grab makes the next frame a still', () => {
    const { motions } = runGrab(6, 0.05, false, 3);
    expect(motions.slice(0, 3).every((m) => /grab\dy/.test(m))).toBe(true);
    expect(motions[3]).toBe('grab-still');
    expect(motions[4]).toBe('grab-still');
  });

  it('the grab changes no history: the same world with and without its fx.grab digests the same', () => {
    const a = makeSim('hand-grab', 48, (c) => { c.settings.startCivs = 0; });
    a.syncRng();
    const b = new Simulation(decodeWorld(encodeWorld(a.w)));
    const [x, y] = land(a);
    addFx(a, 'fx.grab', x, y, HAND_GRAB.dur);
    a.runYears(5);
    b.runYears(5);
    expect(a.digest()).toBe(b.digest());
  });
});
