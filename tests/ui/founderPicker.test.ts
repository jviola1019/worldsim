/**
 * Placing people (owner 2026-12-25: "One person or a tribe", woman or man by chance). The UI tests run without a DOM, so the
 * copy, the spoken line and the message rule live in pure modules that Dock and Game use.
 */
import { describe, it, expect } from 'vitest';
import { PLACE, placedLine, showsPersonPicker } from '../../src/ui/game/founders';
import { TOAST_MS, pushToast, type Toast } from '../../src/ui/game/toasts';
import { POWER_BY_ID, applyPower } from '../../src/powers/powers';
import { rollPerson } from '../../src/population/bands';
import { Rng } from '../../src/core/rng';
import type { Simulation } from '../../src/sim/simulation';
import { makeSim } from '../helpers';

const empty = (seed: string) => makeSim(seed, 48, (c) => { c.settings.startCivs = 0; });
const spot = (sim: Simulation, water = false) => { const m = sim.w.map; for (let i = m.w * 10 + 10; i < m.n; i++) if (m.isWater(i) === water) return [m.xOf(i), m.yOf(i)] as const; throw new Error('no spot'); };
const tap = (sim: Simulation, x: number, y: number, person: 'one' | 'tribe') => { const before = sim.w.ids.person ?? 0; const msg = applyPower(sim, 'spawn_human', x, y, 1, { selectedCiv: 0, person }); return { msg, said: placedLine(sim, before) }; };

describe('who a tap places', () => {
  it('the panel has two choices and nothing to set about sex or age; it shows for Humans only', () => {
    expect(PLACE.map((p) => p.key)).toEqual(['one', 'tribe']);
    expect(PLACE.map((p) => p.label)).toEqual(['One person', 'A tribe']);
    expect(showsPersonPicker('spawn_human')).toBe(true);
    expect(showsPersonPicker('spawn_sylvan')).toBe(false);
    expect(showsPersonPicker('inspect')).toBe(false);
    expect(POWER_BY_ID.spawn_human.desc).not.toMatch(/choose/);
  });

  it('woman or man is a fair coin, and most are young adults', () => {
    const rng = new Rng(7), n = 4000, seen: Record<string, number> = {};
    for (let i = 0; i < n; i++) { const p = rollPerson(rng); seen[p.age] = (seen[p.age] ?? 0) + 1; seen[String(p.female)] = (seen[String(p.female)] ?? 0) + 1; }
    expect(seen.true / n).toBeGreaterThan(0.47);
    expect(seen.true / n).toBeLessThan(0.53);
    for (const [age, share] of [['young', 0.45], ['adult', 0.35], ['child', 0.12], ['elder', 0.08]] as const) expect(Math.abs(seen[age] / n - share), age).toBeLessThan(0.03);
  });

  it('the same world and the same taps give the same people', () => {
    const run = () => { const sim = empty('place-1'), [x, y] = spot(sim); for (let i = 0; i < 6; i++) tap(sim, x, y, 'one'); return [...sim.w.persons.values()].map((p) => [p.name, p.female, p.born]); };
    const a = run();
    expect(a.length).toBe(6);
    expect(run()).toEqual(a);
  });

  it('a tap on water places nobody and draws no random number', () => {
    const sim = empty('place-2'), [x, y] = spot(sim, true), before = JSON.stringify(sim.rng);
    expect(tap(sim, x, y, 'one').msg).toBe('They need dry land');
    expect(sim.w.persons.size).toBe(0);
    expect(JSON.stringify(sim.rng)).toBe(before);
  });

  it('the line says who came and where they went', () => {
    const sim = empty('place-3'), [x, y] = spot(sim);
    const first = tap(sim, x, y, 'one').said, p = [...sim.w.persons.values()][0];
    expect(first).toMatch(new RegExp(`^${p.name}, an? (girl|boy|young woman|young man|woman|man|old woman|old man), starts a new tribe$`));
    expect(tap(sim, x, y, 'one').said).toMatch(/ joined the tribe$/);
    const m = sim.w.map, far = [...Array(m.n).keys()].find((i) => m.isLand(i) && Math.hypot(m.xOf(i) - x, m.yOf(i) - y) > 15)!;
    expect(tap(sim, m.xOf(far), m.yOf(far), 'tribe').said).toMatch(/^A tribe of (1[89]|2\d) people$/);
  });
});

describe('messages on the map', () => {
  it('shows one at a time; the same one again only stays longer', () => {
    let t: Toast[] = [];
    t = pushToast(t, 'They need dry land', true, 1000);
    const [first] = t;
    t = pushToast(t, 'They need dry land', true, 2000);
    expect(t).toEqual([{ ...first, until: 2000 + TOAST_MS }]);
    t = pushToast(t, 'Undid the last terrain edit', false, 2500);
    expect(t.map((x) => x.text)).toEqual(['Undid the last terrain edit']);
    expect(t[0].id).not.toBe(first.id);
  });
});
