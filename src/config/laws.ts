import type { WorldLaws, WorldSettings } from '../sim/types';
import type { WorldGenParams } from '../world/worldgen';
import { DEFAULT_GEN } from '../world/worldgen';
import { mapShape, type MapShape } from '../world/mapShapes';

export const ENGINE_VERSION = '0.5.0'; // 0.5.0: factories at the edge of towns, fields out of the centre (owner 2026-12-23) change histories; 0.4.0: new buildings, floor repair and builder reserve change histories; 0.3.0: owner decisions 2026-12-14 (rush lean ethos-only, Slow research fade, colony fates, repair order change histories); 0.2.0: round 11 Foundations
export const SAVE_VERSION = 2;

export function defaultLaws(): WorldLaws {
  return {
    disasters: true,
    warfare: true,
    rebellions: true,
    migration: true,
    religiousChange: true,
    pollution: true,
    climateChange: true,
    advancedWeapons: true,
    speculativeTech: false,
    fantasyCreatures: false,
    evolution: true,
    resourceDepletion: true,
    diseases: true,
    populationCap: 0,
    researchSpeed: 1,
    horrors: false,
  };
}

/** Every world law: its name and, in at most 70 letters, what the world is like while it is on. */
export const LAWS: Record<keyof WorldLaws, { label: string; line: string }> = {
  disasters: { label: 'Natural disasters', line: 'Droughts, floods, quakes and eruptions strike by themselves.' },
  warfare: { label: 'War', line: 'Nations can go to war with each other.' },
  rebellions: { label: 'Rebellions', line: 'Unhappy regions can rise up and break away.' },
  migration: { label: 'Migration', line: 'People move to places with more food, work and safety.' },
  religiousChange: { label: 'Changing beliefs', line: 'Prophets found faiths, and faiths spread and fade.' },
  pollution: { label: 'Pollution', line: 'Mines, factories and power plants dirty the land around them.' },
  climateChange: { label: 'Climate change', line: 'Burning coal, oil and gas slowly warms the whole planet.' },
  advancedWeapons: { label: 'Advanced weapons', line: 'Nations can invent, build and use nuclear weapons.' },
  speculativeTech: { label: 'Speculative technology', line: 'The last era of inventions, beyond what science can promise.' },
  fantasyCreatures: { label: 'Fantasy creatures', line: 'Dragons, giants and other monsters move and attack.' },
  evolution: { label: 'Evolution', line: 'Wild animals adapt to the climate and new kinds appear.' },
  resourceDepletion: { label: 'Mines run dry', line: 'Ore, coal, oil and gas get used up.' },
  diseases: { label: 'Epidemics', line: 'Diseases break out, spread along trade routes and can go global.' },
  populationCap: { label: 'Most people', line: 'Hardly any children are born once the world holds this many.' },
  researchSpeed: { label: 'Research speed', line: 'How fast every nation learns.' },
  horrors: { label: 'Horrors', line: 'Now and then the dead rise, ghouls crawl out or a blight spreads.' },
};

export function defaultSettings(): WorldSettings {
  return {
    biodiversity: 1,
    disasterFrequency: 1,
    aggressiveness: 1,
    techSpeed: 1,
    startEra: 1,
    startCivs: 5,
    fantasy: false,
    realism: 'plausible',
    alien: false,
    empty: false,
  };
}

export interface WorldConfig {
  name: string;
  gen: WorldGenParams;
  settings: WorldSettings;
  laws: WorldLaws;
  scenario?: string;
}

export const WORLD_SIZES = [
  { key: 'small', label: 'Small', w: 128, h: 128 },
  { key: 'medium', label: 'Medium', w: 192, h: 192 },
  { key: 'large', label: 'Large', w: 256, h: 256 },
  { key: 'huge', label: 'Huge', w: 320, h: 320 },
] as const;

/** Owner 2026-12-24: every start and scenario reaches the whole future, the speculative last era included. */
export function fullFuture(c: WorldConfig): void {
  c.settings.realism = 'unrestricted';
  c.laws.speculativeTech = true;
}

export type StartKey = 'realistic' | 'god' | 'observer';

export interface Preset {
  key: StartKey;
  name: string;
  /** The one line under the start buttons. */
  description: string;
  apply: (c: WorldConfig) => void;
}

export const PRESETS: Preset[] = [
  {
    key: 'realistic',
    name: 'Realistic',
    description: 'A lifelike world at a slow pace. You place the first people and animals; nature and history do the rest.',
    apply: (c) => {
      c.settings.startEra = 1;
      c.settings.startCivs = 0; // you place the first humans
      fullFuture(c);
      c.settings.fantasy = false;
      c.settings.alien = false;
      c.settings.disasterFrequency = 1;
      c.settings.observer = false;
      c.settings.powerSet = 'grounded';
      c.settings.pace = 'slow';
      c.laws.fantasyCreatures = false;
      c.laws.advancedWeapons = true;
      c.laws.disasters = true;
      c.laws.diseases = true;
      c.laws.horrors = false;
    },
  },
  {
    key: 'god',
    name: 'God mode',
    description: 'Every power is yours: shape the land, send storms, guide peoples. Dragons and alien worlds if you like.',
    apply: (c) => {
      c.settings.startEra = 1;
      c.settings.startCivs = 5;
      fullFuture(c);
    },
  },
  {
    key: 'observer',
    name: 'Observer',
    description: 'A lifelike world left to itself. You have no powers: you watch history happen.',
    apply: (c) => {
      c.settings.powerSet = 'none';
      c.settings.startEra = 1;
      c.settings.startCivs = 5;
      fullFuture(c);
      c.settings.fantasy = false;
      c.settings.alien = false;
      c.settings.disasterFrequency = 1;
      c.settings.observer = true;
      c.laws.fantasyCreatures = false;
      c.laws.disasters = true;
      c.laws.diseases = true;
      c.laws.horrors = false; // fictional threats never appear in observer worlds
    },
  },
];

/** The three starts. Renamed from the old Primitive Earth: 'primitive' stays an alias for old callers. */
export function presetByKey(key: string): Preset | undefined {
  return PRESETS.find((p) => p.key === (key === 'primitive' ? 'god' : key));
}

/** Highest era a new world may start in (Atomic & Space). Digital and later are reached by playing. */
export const MAX_START_ERA = 10;

export function clampStartEra(era: number): number {
  const e = Math.round(Number.isFinite(era) ? era : 1);
  return Math.max(1, Math.min(MAX_START_ERA, e));
}

/** Default number of starting peoples for a start at a given era. */
export function eraPeopleDefault(startKey: StartKey, era: number): number {
  const e = clampStartEra(era);
  if (e === 1) return startKey === 'realistic' ? 0 : 5;
  if (e >= 10) return 10;
  return 8;
}

export interface StartVariant {
  key: 'kingdoms' | 'industrial' | 'modern' | 'collapse' | 'alien';
  name: string;
  description: string;
  apply(c: WorldConfig): void;
}

/** The old era and theme presets, now applied on top of a start (they were presets before the three starts). */
export const START_VARIANTS: StartVariant[] = [
  {
    key: 'kingdoms',
    name: 'Age of Kingdoms',
    description: 'Bronze- and iron-age kingdoms with towns, temples and rivalries already in place.',
    apply: (c) => {
      c.settings.startEra = 4;
      c.settings.startCivs = 8;
    },
  },
  {
    key: 'industrial',
    name: 'Industrializing World',
    description: 'Steam-age nations at the dawn of industry. Coal decides who pulls ahead.',
    apply: (c) => {
      c.settings.startEra = 7;
      c.settings.startCivs = 8;
      c.gen.resources = 1.1;
    },
  },
  {
    key: 'modern',
    name: 'Modern Geopolitics',
    description: 'Nation-states with industry, alliances and tense borders in the atomic age.',
    apply: (c) => {
      c.settings.startEra = 10;
      c.settings.startCivs = 10;
    },
  },
  {
    key: 'collapse',
    name: 'After the Collapse',
    description: 'A once-advanced world fell apart. Ruins, lost knowledge and scattered survivors.',
    apply: (c) => {
      c.settings.startEra = c.settings.startEra === 1 ? 3 : c.settings.startEra;
      c.settings.startCivs = 9;
      c.scenario = 'collapse';
    },
  },
  {
    key: 'alien',
    name: 'Alien Planet',
    description: 'Violet meadows and crystal spires on a strange world with several intelligent species.',
    apply: (c) => {
      c.gen.alien = true;
      c.settings.alien = true;
      c.settings.fantasy = true;
      c.gen.fantasy = true;
      c.laws.fantasyCreatures = true;
      c.settings.startEra = 1;
      c.settings.startCivs = 6;
    },
  },
];

/** Geography knobs a map shape may set; reset to defaults when a shape is chosen. */
const SHAPE_KNOBS = ['landmass', 'oceanCoverage', 'fragmentation', 'mountains', 'rivers', 'climateVariation', 'temperature', 'moisture'] as const;

/** Select a map shape: geography knobs go back to defaults, then take the shape's values. */
export function applyMapShape(gen: WorldGenParams, key: MapShape): WorldGenParams {
  const defaults = Object.fromEntries(SHAPE_KNOBS.map((k) => [k, DEFAULT_GEN[k]]));
  return Object.assign(gen, defaults, mapShape(key).knobs, { shape: key });
}

export function defaultConfig(): WorldConfig {
  return {
    name: 'New World',
    gen: { ...DEFAULT_GEN, seed: randomSeedString() },
    settings: defaultSettings(),
    laws: defaultLaws(),
  };
}

export function randomSeedString(): string {
  const words = ['amber', 'basalt', 'cedar', 'dawn', 'ember', 'fjord', 'glade', 'harbor', 'iris', 'jade', 'kestrel', 'lumen', 'meadow', 'nimbus', 'onyx', 'pine', 'quartz', 'river', 'sable', 'tundra', 'umber', 'vale', 'willow', 'zephyr'];
  const r = () => Math.floor(Math.random() * words.length);
  return `${words[r()]}-${words[r()]}-${Math.floor(Math.random() * 1000)}`;
}
