/**
 * Round 10 addendum: a pixel hand drops placed people and animals onto the map. Visual only: it lives
 * in sim.fx (never saved or digested) and draws no random numbers; the placement itself happens on the tap.
 */
import { describe, it, expect } from 'vitest';
import { POWERS, applyPower, isPlacingPower } from '../../src/powers/powers';
import { FX_BY_POWER, isSpec } from '../../src/sim/conceptFx';
import { ALL_SPRITES } from '../../src/rendering/art/index';
import { personDef } from '../../src/rendering/art/people';
import { BREATH, HAND_COLOURS, HAND_SPRITES, OPENING, handSpriteId } from '../../src/rendering/art/hand';
import { hexToRgb } from '../../src/rendering/art/palette';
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

  it('fx.hand is an alias of the open pose', () => {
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

// The chunky hand (owner 2026-12-24): simple shapes, one outline, five colours, fingers that move.
describe('the hand drawing', () => {
  const POSES = ['open', 'carry', 'opening', 'point', 'palm'];
  const body = (f: string[]) => f.map((r) => [...r].map((c) => c !== '.'));
  /** Rows of the lowest drawn cell per column (-1: none), left to right. */
  const profile = (f: string[]) => { const b = body(f); return b[0].map((_, x) => b.reduce((low, r, y) => (r[x] ? y : low), -1)); };
  /** Separate runs of drawn cells per row, each [first column, last column]. */
  const runs = (r: string) => [...r.matchAll(/[^.]+/g)].map((m) => [m.index, m.index + m[0].length - 1]);

  it('has every pose in five colours: the same drawing, other tones; gold is the plain name', () => {
    expect(HAND_COLOURS).toEqual(['gold', 'white', 'sky', 'violet', 'mint']);
    for (const pose of POSES) {
      const tones = new Set<string>();
      for (const c of HAND_COLOURS) {
        const d = HAND_SPRITES[handSpriteId(pose, c)];
        expect(d.frames, `${pose} ${c}`).toBe(HAND_SPRITES[`fx.hand.${pose}`].frames);
        tones.add(JSON.stringify(d.palette));
        expect(new Set(d.frames.flat().join('').replace(/\./g, '')).size).toBeLessThanOrEqual(8);
        for (const k of new Set(d.frames.flat().join('').replace(/\./g, ''))) expect(d.palette![k], `${pose} ${c} '${k}'`).toBeTruthy();
      }
      expect(tones.size).toBe(5);
    }
  });

  it('reads as a hand: the open one shows a thumb and three fingers, the pointing one a single long finger', () => {
    const open = HAND_SPRITES['fx.hand.open'].frames[0], fingers = open.find((r) => runs(r).length === 3)!;
    expect(fingers, 'three fingers apart').toBeTruthy();
    expect(Math.min(...open.map((r) => runs(r)[0]?.[0] ?? 99)), 'the thumb, out to the side').toBeLessThanOrEqual(runs(fingers)[0][0] - 4);
    for (const f of HAND_SPRITES['fx.hand.point'].frames) {
      const low = profile(f), deepest = Math.max(...low);
      expect(low.filter((y) => y >= deepest - 5).length).toBeLessThanOrEqual(6); // the finger and its outline
    }
    const width = (f: string[]) => { const xs = profile(f).flatMap((y, x) => (y >= 0 ? [x] : [])); return Math.max(...xs) - Math.min(...xs) + 1; };
    expect(width(HAND_SPRITES['fx.hand.carry'].frames[0])).toBeLessThan(width(HAND_SPRITES['fx.hand.open'].frames[0]));
  });

  it('fingertips are round, never claws, and the dark outline closes around every frame', () => {
    const bad: string[] = [];
    for (const pose of POSES) HAND_SPRITES[`fx.hand.${pose}`].frames.forEach((f, i) => {
      const at = (x: number, y: number) => f[y]?.[x] ?? '.';
      f.forEach((row, y) => [...row].forEach((c, x) => {
        if (c === '.' || c === '0') return;
        if ([at(x + 1, y), at(x - 1, y), at(x, y + 1), at(x, y - 1)].includes('.')) bad.push(`${pose}[${i}] open edge at ${x},${y}`);
        if (at(x, y + 1) === '0' && at(x - 1, y) === '0' && at(x + 1, y) === '0' && at(x, y + 2) === '.') bad.push(`${pose}[${i}] claw at ${x},${y}`);
      }));
    });
    expect(bad).toEqual([]);
  });

  it('the fingers move: a breath changes a little from frame to frame and joins up again', () => {
    for (const pose of ['open', 'carry', 'point', 'palm']) {
      const f = HAND_SPRITES[`fx.hand.${pose}`].frames.slice(0, BREATH), size = f[0].join('').replace(/\./g, '').length;
      expect(new Set(f.map((x) => x.join())).size, pose).toBeGreaterThanOrEqual(4);
      f.forEach((a, i) => {
        const b = f[(i + 1) % BREATH].join('');
        expect([...a.join('')].filter((c, k) => c !== b[k]).length / size, `${pose} ${i}`).toBeLessThan(0.35);
      });
    }
  });

  it('the opening runs from the closed to the open hand', () => {
    const f = HAND_SPRITES['fx.hand.opening'].frames;
    expect(f.length).toBe(OPENING);
    expect(f[0]).toEqual(HAND_SPRITES['fx.hand.carry'].frames[0]);
    expect(f.at(-1)).toEqual(HAND_SPRITES['fx.hand.open'].frames[0]);
  });

  it('every colour stands out: its lit and dark tones differ from its outline by at least 3 to 1 and 2 to 1', () => {
    const lum = (hex: string) => { const [r, g, b] = hexToRgb(hex).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    for (const c of HAND_COLOURS) {
      const p = HAND_SPRITES[handSpriteId('open', c)].palette!;
      expect(ratio(p['6'], p['0']), c).toBeGreaterThan(3);
      expect(ratio(p['5'], p['0']), c).toBeGreaterThan(2);
    }
  });
});

// God hand task 3: the drop timeline, the grab on select, and the reduced-motion grab.
describe('god hand task 3: drop, grab on select', () => {
  const drop = (p: number) => {
    const drawn: string[] = [];
    const atlas = { has: () => true, get: () => undefined, draw: (_c: unknown, id: string) => { drawn.push(id); } };
    const layer = new FxLayer({} as never, atlas as never, () => {});
    const f = { kind: 'fx.hand', x: 3, y: 3, t: 1 - p, dur: 1, sprite: 'ani.deer', placed: { person: [1, 0], herd: [4, 4] } };
    const motion = (layer as unknown as { drawHand: (c: unknown, v: unknown, f: unknown, p: number) => string })
      .drawHand({ save() {}, restore() {} }, { reduceMotion: false, cam: { zoom: 1 }, tier: 'far', t: 0, handColour: 'sky' }, f, p);
    return { motion, drawn };
  };

  it('the drop runs from the closed hand (0) through the opening frames (1 to 6) to the open hand (7), in the chosen colour', () => {
    const stages: number[] = [];
    for (let p = 0; p < 1; p += 0.01) { const s = Number(drop(p).motion.match(/^hand(\d)y/)![1]); if (stages.at(-1) !== s) stages.push(s); }
    expect(stages).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(drop(0.1).drawn).toEqual(['fx.hand.carry.sky']);
    expect(drop(0.3).drawn).toEqual(['fx.hand.opening.sky']);
    expect(drop(0.9).drawn).toEqual(['fx.hand.open.sky']);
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
    const seen: string[] = [];
    for (let p = 0; p < 1; p += 0.01) { const g = grabPhase(p, false), k = `${g.pose} ${g.frame} ${g.stage}`; if (seen.at(-1) !== k) seen.push(k); }
    expect(seen).toEqual(['opening 5 0', 'opening 4 1', 'opening 3 2', 'opening 2 3', 'opening 1 4', 'opening 0 5', 'carry 0 6']);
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
    expect(grabPhase(0.2, true)).toMatchObject({ pose: 'carry', frame: 0, stage: 6, dy: 0, alpha: 1, pop: 1 });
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

  it('the grab draws the closing frames, then the carry fist, and then ends', () => {
    const { motions, left } = runGrab(30, 0.04, false);
    const stages = motions.map((m) => (m.match(/grab(\d)y/) ?? [])[1]).filter(Boolean).map(Number);
    const seen = stages.filter((s, i) => i === 0 || s !== stages[i - 1]);
    expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6]);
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
