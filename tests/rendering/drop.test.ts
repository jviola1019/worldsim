/** The hand lets go of the very people and animals the tap placed (owner 2026-12-25): the effect only says who is in the air. */
import { describe, it, expect } from 'vitest';
import { applyPower } from '../../src/powers/powers';
import { dropPhase } from '../../src/rendering/handPose';
import { ActorsLayer } from '../../src/rendering/layers/actors';
import { BlockPlans } from '../../src/rendering/cityLayer';
import { FRAME } from '../../src/rendering/art/people';
import { TILE } from '../../src/rendering/camera';
import type { Simulation } from '../../src/sim/simulation';
import { makeSim } from '../helpers';

const ctx = { selectedCiv: 0 };
const empty = (seed: string) => makeSim(seed, 48, (c) => { c.settings.startCivs = 0; });
const land = (sim: Simulation) => {
  const m = sim.w.map;
  for (let y = 4; y < m.h - 4; y++) for (let x = 4; x < m.w - 4; x++) {
    let ok = true;
    for (let j = -2; j <= 2 && ok; j++) for (let i = -2; i <= 2 && ok; i++) ok = m.isLand(m.idx(x + i, y + j));
    if (ok) return [x, y] as const;
  }
  throw new Error('no land');
};
/** What the actors layer draws `p` of the way through the drop: [sprite, x, y, frame]. */
function drawnAt(sim: Simulation, p: number, reduceMotion = false) {
  const f = sim.fx.find((e) => e.kind === 'fx.hand')!;
  f.t = f.dur * (1 - p);
  const out: [string, number, number, number][] = [];
  const put = (id: string, x: number, y: number, frame: number) => { out.push([id, x, y, frame]); };
  const layer = new ActorsLayer(sim, { holds: () => true } as never, new BlockPlans(), () => {});
  const cam = { zoom: 9, viewW: 900, viewH: 700, worldToScreen: (x: number, y: number) => [x, y] };
  layer.drawWalkers({ sprite: put, spriteScaled: put } as never, { cam, tilePx: 72, tier: 'close', vis: [0, 0, 48, 48], t: 3, dt: 0, reduceMotion, quality: 'high' } as never);
  return out;
}
const folk = (l: [string, number, number, number][]) => l.filter(([id]) => id.startsWith('p.'));

describe('dropPhase', () => {
  it('everybody starts in the hand, falls once, lands once and then stays on the ground', () => {
    for (const of of [1, 2, 24]) for (let n = 0; n < of; n++) {
      const seen: string[] = [];
      let last = -1;
      for (let p = 0; p <= 1.0001; p += 0.005) {
        const d = dropPhase(p, n, of);
        const s = !d ? 'ground' : d.fall < 0 ? 'hand' : d.fall < 1 ? 'air' : 'landing';
        if (seen.at(-1) !== s) seen.push(s);
        if (d) { expect(d.fall).toBeGreaterThanOrEqual(last); last = d.fall; }
      }
      expect(seen, `${n} of ${of}`).toEqual(['hand', 'air', 'landing', 'ground']);
    }
  });
  it('a tribe comes out one after another, nobody before the hand opens', () => {
    const start = (n: number) => { let p = 0; while ((dropPhase(p, n, 24)?.fall ?? 1) < 0) p += 0.001; return p; };
    expect(start(0)).toBeGreaterThan(0.2);
    for (let n = 1; n < 24; n++) expect(start(n)).toBeGreaterThan(start(n - 1));
  });
});

describe('placing', () => {
  it('the effect names exactly the people a tap placed, and the herd', () => {
    const sim = empty('drop-1'), [x, y] = land(sim);
    applyPower(sim, 'spawn_human', x, y, 1, ctx);
    const band = [...sim.w.bands.values()][0], placed = sim.fx.find((f) => f.kind === 'fx.hand')!.placed!;
    expect([placed.person[0], placed.person[1]]).toEqual([Math.min(...band.members), Math.max(...band.members)]);
    expect(placed.person[1] - placed.person[0] + 1).toBe(band.members.length);
    sim.fx.length = 0;
    applyPower(sim, 'animal_deer', x, y, 1, ctx);
    const h = Math.max(...sim.w.herds.keys());
    expect(sim.fx.find((f) => f.kind === 'fx.hand')!.placed!.herd).toEqual([h, h]);
  });

  it('a second person joining the tribe is the only one in the air', () => {
    const sim = empty('drop-2'), [x, y] = land(sim);
    applyPower(sim, 'spawn_human', x, y, 1, ctx);
    sim.fx.length = 0;
    applyPower(sim, 'spawn_human', x, y, 1, { ...ctx, person: { female: true, age: 'adult' } } as never);
    const n = [...sim.w.bands.values()][0].members.length;
    expect(n).toBeGreaterThan(18);
    expect(folk(drawnAt(sim, 0)).length).toBe(n - 1); // all but the new one
    expect(folk(drawnAt(sim, 0.99)).length).toBe(n);
  });

  it('nobody stands on the ground before the hand opens; then they fall from the hand, land, and are all there', () => {
    const sim = empty('drop-3'), [x, y] = land(sim);
    applyPower(sim, 'spawn_human', x, y, 1, ctx);
    const n = [...sim.w.bands.values()][0].members.length;
    expect(folk(drawnAt(sim, 0.1))).toEqual([]);
    const air = folk(drawnAt(sim, 0.5));
    expect(air.length).toBeGreaterThan(0);
    expect(air.length).toBeLessThan(n);
    expect(air.some(([, , , f]) => f === FRAME.fall)).toBe(true);
    const end = folk(drawnAt(sim, 0.99));
    expect(end.length).toBe(n);
    expect(end.some(([, , , f]) => f === FRAME.fall)).toBe(false);
    for (const [, px, py] of end) expect(Math.hypot(px / TILE - x - 0.5, py / TILE - y - 0.5)).toBeLessThan(2.5);
  });

  it('animals fall too, and Reduce motion shows everybody standing at once', () => {
    const sim = empty('drop-4'), [x, y] = land(sim);
    sim.w.herds.clear();
    applyPower(sim, 'animal_deer', x, y, 1, ctx);
    const deer = (p: number, still = false) => drawnAt(sim, p, still).filter(([id]) => id === 'ani.deer').length;
    expect(deer(0.1)).toBe(0);
    expect(deer(0.99)).toBeGreaterThan(0);
    expect(deer(0.1, true)).toBe(deer(0.99));
  });

  it('somebody who died in the air is skipped', () => {
    const sim = empty('drop-5'), [x, y] = land(sim);
    applyPower(sim, 'spawn_human', x, y, 1, ctx);
    const b = [...sim.w.bands.values()][0];
    b.members = b.members.slice(1);
    expect(folk(drawnAt(sim, 0.99)).length).toBe(b.members.length);
  });
});
