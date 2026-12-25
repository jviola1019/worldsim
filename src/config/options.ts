/**
 * The New World choices (simple start, 2026-12-24): one small object the screen edits, one list that names every
 * three-step choice, and one function that turns it into the WorldConfig the simulation takes. The preset audit
 * (scripts/preset-audit.ts) reads the same list, so nothing can be on screen without a measured effect.
 */
import { clamp } from '../core/math';
import { fnv1a } from '../core/rng';
import type { MapShape } from '../world/mapShapes';
import { applyMapShape, clampStartEra, defaultConfig, eraPeopleDefault, presetByKey, randomSeedString, START_VARIANTS, WORLD_SIZES, type StartKey, type WorldConfig } from './laws';

export type { StartKey };
export type Step = -1 | 0 | 1;
export type StepKey = 'mountains' | 'climate' | 'rain' | 'peoples' | 'conflict' | 'disasters' | 'progress';

export interface Options extends Record<StepKey, Step> {
  start: StartKey;
  era: number;
  size: (typeof WORLD_SIZES)[number]['key'];
  land: MapShape;
  collapse: boolean;
  /** God mode only. */
  fantasy: boolean;
  /** God mode only; brings the fantasy peoples with it. */
  alien: boolean;
  /** Empty: the world is named after its seed. */
  name: string;
  seed: string;
}

export const DEFAULT_OPTIONS: Readonly<Options> = {
  start: 'realistic', era: 1, size: 'medium', land: 'natural',
  mountains: 0, climate: 0, rain: 0, peoples: 0, conflict: 0, disasters: 0, progress: 0,
  collapse: false, fantasy: false, alien: false, name: '', seed: 'epoch',
};

/** Every three-step choice, in the order shown. The middle step leaves the start and the land as they are. */
export const OPTIONS: { key: StepKey; label: string; steps: [string, string, string]; set: (c: WorldConfig, end: -1 | 1) => void }[] = [
  { key: 'mountains', label: 'Mountains', steps: ['Few', 'Normal', 'Many'], set: (c, e) => { c.gen.mountains = e < 0 ? 0 : 1; c.gen.relief = e < 0 ? 1.6 : 0.65; } },
  // 0.7 is about 6 °C, the distance between the last ice age and today
  { key: 'climate', label: 'Climate', steps: ['Cold', 'Mild', 'Hot'], set: (c, e) => { c.gen.temperature = clamp(c.gen.temperature + 0.7 * e, -2, 2); } },
  { key: 'rain', label: 'Rain', steps: ['Dry', 'Normal', 'Wet'], set: (c, e) => { c.gen.moisture = clamp(c.gen.moisture + 0.8 * e, -2, 2); } },
  { key: 'peoples', label: 'Peoples', steps: ['Few', 'Normal', 'Many'], set: (c, e) => { c.settings.startCivs = clamp(Math.round(c.settings.startCivs * (e < 0 ? 0.4 : 1.8)), 2, 20); } },
  { key: 'conflict', label: 'Conflict', steps: ['Peaceful', 'Normal', 'Warlike'], set: (c, e) => { c.settings.aggressiveness = e < 0 ? 0.3 : 1.9; } },
  { key: 'disasters', label: 'Disasters', steps: ['Off', 'Normal', 'Often'], set: (c, e) => { c.settings.disasterFrequency = e < 0 ? 0 : 4; } },
  { key: 'progress', label: 'Progress', steps: ['Slow', 'Normal', 'Fast'], set: (c, e) => { if (e < 0) c.settings.pace = 'slow'; else c.settings.techSpeed = 2.5; } },
];

/** The choices that apply: Realistic keeps the one pace it is calibrated at, and starts empty when Prehistoric. */
export function visibleOptions(o: Pick<Options, 'start' | 'era' | 'collapse'>): StepKey[] {
  const real = o.start === 'realistic', empty = real && tidyEra(o) === 1;
  return OPTIONS.map((x) => x.key).filter((k) => !(real && k === 'progress') && !(empty && k === 'peoples'));
}

/** A collapse needs a past: it cannot begin in the Prehistoric era. */
const tidyEra = (o: Pick<Options, 'era' | 'collapse'>) => (o.collapse && clampStartEra(o.era) < 2 ? 3 : clampStartEra(o.era));
export const tidy = (o: Options): Options => ({ ...o, era: tidyEra(o) });

const PLACES = ['Reach', 'Vale', 'Shores', 'March', 'Haven', 'Expanse', 'Lands', 'Rise'];
/** The name a world takes from its seed: "kestrel-dawn-41" becomes "Kestrel" and a kind of place. */
export function worldNameOf(seed: string): string {
  const word = /[a-z]{2,16}/i.exec(seed)?.[0].toLowerCase() ?? 'new';
  return `${word[0].toUpperCase()}${word.slice(1)} ${PLACES[fnv1a(seed) % PLACES.length]}`;
}

/** Another world with the same choices: a new seed, and a new name unless the player typed one. */
export const rollWorld = (o: Options): Options => ({ ...o, seed: randomSeedString() });

const variant = (key: 'collapse' | 'alien') => START_VARIANTS.find((v) => v.key === key)!;

export function toConfig(input: Options): WorldConfig {
  const o = tidy(input), c = defaultConfig();
  presetByKey(o.start)!.apply(c);
  applyMapShape(c.gen, o.land);
  const size = WORLD_SIZES.find((s) => s.key === o.size) ?? WORLD_SIZES[1];
  c.gen.width = size.w;
  c.gen.height = size.h;
  c.gen.seed = o.seed.trim() || DEFAULT_OPTIONS.seed;
  c.name = o.name.trim() || worldNameOf(c.gen.seed);
  c.settings.startEra = o.era;
  c.settings.startCivs = eraPeopleDefault(o.start, o.era);
  if (o.collapse) variant('collapse').apply(c);
  if (o.start === 'god') {
    if (o.alien) {
      const { startEra, startCivs } = c.settings;
      variant('alien').apply(c);
      if (startEra > 1) Object.assign(c.settings, { startEra, startCivs }); // the chosen era stays
    } else if (o.fantasy) c.gen.fantasy = c.settings.fantasy = c.laws.fantasyCreatures = true;
  }
  const shown = visibleOptions(o);
  for (const x of OPTIONS) {
    const step = o[x.key];
    if (step && shown.includes(x.key)) x.set(c, step);
  }
  return c;
}

