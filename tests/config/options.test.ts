/** The New World choices (config/options.ts): what each start shows, what each choice changes, and what stays alone. */
import { describe, expect, it } from 'vitest';
import { applyMapShape, defaultConfig, eraPeopleDefault, MAX_START_ERA, PRESETS, type WorldConfig } from '../../src/config/laws';
import { DEFAULT_OPTIONS, OPTIONS, rollWorld, tidy, toConfig, visibleOptions, worldNameOf, type Options, type StartKey } from '../../src/config/options';
import { MAP_SHAPES } from '../../src/world/mapShapes';

const STARTS: StartKey[] = ['realistic', 'god', 'observer'];
const base = (o: Partial<Options> = {}): Options => ({ ...DEFAULT_OPTIONS, seed: 'kestrel-dawn-41', ...o });

/** The fields in which two configs differ, as dotted paths. */
function diff(a: WorldConfig, b: WorldConfig): string[] {
  const out: string[] = [];
  const walk = (x: any, y: any, at: string) => {
    if (x && y && typeof x === 'object' && typeof y === 'object') for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[k], y[k], at ? `${at}.${k}` : k);
    else if (x !== y) out.push(at);
  };
  walk(a, b, '');
  return out.sort();
}

describe('New World choices', () => {
  for (const start of STARTS)
    it(`${start}: untouched choices give exactly the start's own world`, () => {
      const want = defaultConfig();
      PRESETS.find((p) => p.key === start)!.apply(want);
      applyMapShape(want.gen, 'natural');
      want.gen.seed = 'kestrel-dawn-41';
      want.name = worldNameOf('kestrel-dawn-41');
      expect(diff(toConfig(base({ start })), want)).toEqual([]);
    });

  it('every step moves only what it is named after, and the two ends differ', () => {
    const fields: Record<string, string[]> = {
      mountains: ['gen.mountains', 'gen.relief'], climate: ['gen.temperature'], rain: ['gen.moisture'], peoples: ['settings.startCivs'],
      conflict: ['settings.aggressiveness'], disasters: ['settings.disasterFrequency'], progress: ['settings.pace', 'settings.techSpeed'],
    };
    expect(OPTIONS.map((o) => o.key).sort()).toEqual(Object.keys(fields).sort());
    for (const opt of OPTIONS) {
      const mid = toConfig(base({ start: 'god' })), low = toConfig(base({ start: 'god', [opt.key]: -1 })), high = toConfig(base({ start: 'god', [opt.key]: 1 }));
      for (const end of [low, high]) {
        expect(diff(mid, end).length, opt.key).toBeGreaterThan(0);
        for (const f of diff(mid, end)) expect(fields[opt.key], `${opt.key} changed ${f}`).toContain(f);
      }
      expect(diff(low, high).length, opt.key).toBeGreaterThan(0);
    }
  });

  it('a start shows only the choices that apply to it', () => {
    const all = OPTIONS.map((o) => o.key);
    expect(visibleOptions(base({ start: 'god' }))).toEqual(all);
    expect(visibleOptions(base({ start: 'observer' }))).toEqual(all);
    // Realistic is calibrated at one pace, and a Prehistoric Realistic world waits for the people you place
    expect(visibleOptions(base({ start: 'realistic' }))).toEqual(all.filter((k) => k !== 'progress' && k !== 'peoples'));
    expect(visibleOptions(base({ start: 'realistic', era: 5 }))).toEqual(all.filter((k) => k !== 'progress'));
  });

  it('a choice that is not shown has no effect', () => {
    const plain = toConfig(base({ start: 'realistic' }));
    expect(diff(plain, toConfig(base({ start: 'realistic', progress: 1, peoples: 1, fantasy: true, alien: true })))).toEqual([]);
    const watch = toConfig(base({ start: 'observer' }));
    expect(diff(watch, toConfig(base({ start: 'observer', fantasy: true, alien: true })))).toEqual([]);
  });

  it('a later era brings its usual number of peoples; few and many move it', () => {
    for (const start of STARTS) for (let era = 2; era <= MAX_START_ERA; era++) {
      const n = (peoples: -1 | 0 | 1) => toConfig(base({ start, era, peoples })).settings.startCivs;
      expect(n(0)).toBe(eraPeopleDefault(start, era));
      expect(n(-1)).toBeGreaterThanOrEqual(2);
      expect(n(-1)).toBeLessThan(n(0));
      expect(n(1)).toBeGreaterThan(n(0));
      expect(n(1)).toBeLessThanOrEqual(20);
    }
  });

  it('a collapse needs a past: Prehistoric moves to the Bronze age, a later era stays', () => {
    expect(tidy(base({ collapse: true })).era).toBe(3);
    expect(tidy(base({ collapse: true, era: 7 })).era).toBe(7);
    const c = toConfig(base({ collapse: true }));
    expect([c.scenario, c.settings.startEra]).toEqual(['collapse', 3]);
  });

  it('the alien planet and the fantasy peoples belong to God mode, and the chosen era stays', () => {
    const a = toConfig(base({ start: 'god', alien: true, era: 4 }));
    expect([a.gen.alien, a.settings.alien, a.settings.fantasy, a.gen.fantasy, a.laws.fantasyCreatures, a.settings.startEra]).toEqual([true, true, true, true, true, 4]);
    const f = toConfig(base({ start: 'god', fantasy: true }));
    expect([f.gen.alien, f.settings.fantasy, f.gen.fantasy, f.laws.fantasyCreatures]).toEqual([false, true, true, true]);
  });

  it('every land shape keeps its own climate and relief as the middle that the steps move from', () => {
    for (const s of MAP_SHAPES) {
      const mid = toConfig(base({ land: s.key })).gen;
      expect(mid.shape).toBe(s.key);
      for (const [k, v] of Object.entries(s.knobs)) expect((mid as any)[k], `${s.key} ${k}`).toBe(v);
      expect(toConfig(base({ land: s.key, climate: -1 })).gen.temperature).toBeLessThanOrEqual(mid.temperature);
      expect(toConfig(base({ land: s.key, climate: 1 })).gen.temperature).toBeGreaterThan(mid.temperature);
    }
  });

  it('rolling changes the seed alone; the name follows the seed until you type one', () => {
    const o = base({ start: 'god', land: 'donut', era: 4, rain: 1 });
    const r = rollWorld(o);
    expect(r.seed).not.toBe(o.seed);
    expect({ ...r, seed: o.seed }).toEqual(o);
    expect(toConfig(o).name).toBe(worldNameOf(o.seed));
    expect(toConfig(rollWorld({ ...o, name: 'My World' })).name).toBe('My World');
    expect(toConfig({ ...o, name: '   ' }).name).toBe(worldNameOf(o.seed)); // only spaces is no name
  });

  it('a name made from any seed is short and never empty', () => {
    expect(worldNameOf('kestrel-dawn-41')).toMatch(/^Kestrel [A-Z][a-z]+$/);
    for (const s of ['', '12345', '   ', 'x'.repeat(64), '<b>', 'Épée 7']) {
      expect(worldNameOf(s).trim().length, s).toBeGreaterThan(0);
      expect(worldNameOf(s).length, s).toBeLessThanOrEqual(40);
    }
    expect(toConfig(base({ seed: '  ' })).gen.seed.trim().length).toBeGreaterThan(0); // an empty seed still makes a world
  });
});
