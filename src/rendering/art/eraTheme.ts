/**
 * Era groups (style pass layer 2): the 16 eras fall into 8 groups that theme the look of the land and the art. A tile's
 * group is its owning nation's group; unowned land is wild. Pure: it reads the sim and never writes it.
 */
import type { Sim } from '../../sim/context';

export type EraGroup = 'wild' | 'farmland' | 'classical' | 'medieval' | 'industrial' | 'modern' | 'digital' | 'future';
export const ERA_GROUPS: readonly EraGroup[] = ['wild', 'farmland', 'classical', 'medieval', 'industrial', 'modern', 'digital', 'future'];

/** The group of an era index (0 to 15). Era 0 (no era) is wild, as is era 1. */
export function eraGroupOf(era: number): EraGroup {
  if (era <= 1) return 'wild';
  if (era <= 3) return 'farmland';
  if (era === 4) return 'classical';
  if (era <= 6) return 'medieval';
  if (era <= 8) return 'industrial';
  if (era <= 10) return 'modern';
  if (era <= 12) return 'digital';
  return 'future';
}

/** The five late eras each have their own buildings (art/future.ts): Digital e, Near Future f, Advanced g, Spacefaring h, Speculative i. */
export type LateBand = 'e' | 'f' | 'g' | 'h' | 'i';
export const lateBand = (era: number): LateBand | null => (era >= 11 && era <= 15 ? ('efghi'[era - 11] as LateBand) : null);
/** The colours a building is drawn in: its era group's, or from Digital on its own era's. */
export type Look = EraGroup | LateBand;
export const LOOKS: readonly Look[] = [...ERA_GROUPS, 'e', 'f', 'g', 'h', 'i'];
export const lookOf = (era: number): Look => lateBand(era) ?? eraGroupOf(era);
/** The share of homes, shops and offices that keep their old look in each late era: a town keeps some of its past, until there is none. */
export const OLD_HOMES = [0.35, 0.25, 0.15, 0.05, 0] as const;
/** Is the home with hash `h` (32 bit) redrawn in its nation's late style? Drawing only: the simulation's building stays what it is. */
export const renewed = (era: number, h: number): boolean => lateBand(era) !== null && (h >>> 0) / 4294967296 >= OLD_HOMES[era - 11];
/** A nation's look as a number: it changes with its era group, and from Digital on with every era. */
export const eraLook = (era: number): number => LOOKS.indexOf(lookOf(era));

/**
 * A hash of every nation's id and era look: it moves only when a nation's look changes (or a nation appears). Shared by
 * the close and mid layers (fix round 1: one stamp, one definition), so a change inside one group re-plans nothing.
 */
export function civEraStamp(sim: Sim): number {
  let h = 0;
  for (const c of sim.w.civs.values()) h = (Math.imul(h, 31) + c.id * 16 + eraLook(c.era)) | 0;
  return h;
}

/** The era group of tile i: its owner's group, or wild when the tile is unowned. */
export function tileEraGroup(sim: Sim, i: number): EraGroup {
  const owner = sim.w.map.owner[i];
  const civ = owner ? sim.w.civs.get(owner) : undefined;
  return civ ? eraGroupOf(civ.era) : 'wild';
}

/** The look of tile i's buildings: its owner's, or wild when the tile is unowned. */
export function tileLook(sim: Sim, i: number): Look {
  const owner = sim.w.map.owner[i];
  const civ = owner ? sim.w.civs.get(owner) : undefined;
  return civ ? lookOf(civ.era) : 'wild';
}

/**
 * Style pass layer 3a: per-era material swaps for building sprites. The swap unit is a material RAMP (palette.ts RAMPS):
 * a group swaps a material's steps 1 to n-1 together (face, lit and dark), never its outline step 0. These are the building
 * keys of each material, by ramp step. Slate is not swapped: its step 1 is the cast-shadow key (¤).
 */
export type SwapMaterial = 'stone' | 'timber' | 'thatch' | 'terracotta' | 'brick' | 'concrete' | 'glass';

export const MATERIAL_STEP_KEYS: Readonly<Record<SwapMaterial, Readonly<Record<number, readonly string[]>>>> = {
  stone: { 1: ['s'], 2: ['t'], 3: ['u'] },
  timber: { 1: ['b'], 2: ['c'], 3: ['d'], 4: ['e'] },
  thatch: { 1: ['&'], 2: ['*'], 3: ['+'] },
  terracotta: { 1: ['#'], 2: ['%'], 3: ['^'] },
  brick: { 1: ['='], 2: ['<'], 3: ['>'] },
  concrete: { 1: ['['], 2: [']', 'ǀ'], 3: ['{', 'ƒ'], 4: ['}'] },
  glass: { 1: ['('], 2: [')'], 3: [','], 4: [';'] },
};

type RampTargets = Readonly<Partial<Record<SwapMaterial, Readonly<Record<number, string>>>>>;
/** The target hex of each swapped material step, per group (the wild group swaps nothing: the base art is earth and thatch). */
export const ERA_RAMP_TARGETS: Readonly<Record<EraGroup, RampTargets>> = {
  wild: {},
  // mud brick walls, straw roofs, terracotta
  farmland: {
    stone: { 1: '#7a5a36', 2: '#a8824f', 3: '#c9a46a' },
    thatch: { 1: '#a07a33', 2: '#c9a24e', 3: '#e8cc7e' },
    terracotta: { 1: '#b5562f', 2: '#d9784a', 3: '#efa57a' },
  },
  // white stone, red tile, bronze trim
  classical: {
    stone: { 1: '#c8c0b0', 2: '#e2dacb', 3: '#f2ede2' },
    terracotta: { 1: '#9e3f2a', 2: '#c25a3c', 3: '#e8906c' },
    timber: { 1: '#6b5226', 2: '#9a7a3c', 3: '#c4a25c', 4: '#e0c788' },
  },
  // slate roofs (the timber frame is the base timber, not swapped)
  medieval: {
    thatch: { 1: '#4d5d6e', 2: '#6f8197', 3: '#94a6b9' },
  },
  // brick, soot
  industrial: {
    brick: { 1: '#7f3c2e', 2: '#9a4e3a', 3: '#b8664c' }, // the outline contrast rule needs a light top step
    concrete: { 1: '#5a5852', 2: '#7b7770', 3: '#9c9891', 4: '#b9b6ae' },
  },
  // concrete, steel
  modern: {
    concrete: { 1: '#7d8184', 2: '#a7abae', 3: '#c9ccce', 4: '#e6e8ea' },
  },
  // pale grey walls, blue glass, green roofs
  digital: {
    glass: { 1: '#2b66a0', 2: '#4a90cc', 3: '#8cc6ee', 4: '#d3ecfb' },
    brick: { 1: '#73828f', 2: '#a0afbf', 3: '#ccd8e3' },
    terracotta: { 1: '#3f5f8a', 2: '#5f86b4', 3: '#94b8da' },
    concrete: { 1: '#70859e', 2: '#9db1c8', 3: '#c4d4e4', 4: '#e8f0f8' },
    thatch: { 1: '#2a6b3a', 2: '#3f8a4d', 3: '#6cb063' },
  },
  // white and crystal, glow lines
  future: {
    brick: { 1: '#93a9bb', 2: '#cbdae6', 3: '#f3f9fd' },
    terracotta: { 1: '#1f6f7c', 2: '#37a9b5', 3: '#8ff0ee' },
    concrete: { 1: '#8ea0b6', 2: '#c2cfdd', 3: '#e4ecf4', 4: '#ffffff' },
    stone: { 1: '#dfe6ee', 2: '#eef3f8', 3: '#fbfdff' },
    glass: { 1: '#3a7fb8', 2: '#7fb4e8', 3: '#b8d8f8', 4: '#e6f4ff' },
    thatch: { 1: '#8fa6c4', 2: '#b7c9de', 3: '#dfe9f5' },
    timber: { 1: '#1d6f7a', 2: '#2fa6b0', 3: '#5ed8e0', 4: '#b9fbff' },
  },
};

/** The late eras, one palette each (homes, shops and offices are also redrawn: art/future.ts). */
export const LATE_RAMP_TARGETS: Readonly<Record<LateBand, RampTargets>> = {
  e: ERA_RAMP_TARGETS.digital,
  // white walls grown green
  f: {
    brick: { 1: '#8fa392', 2: '#cbdacb', 3: '#f2f8ef' },
    terracotta: { 1: '#2f7a3f', 2: '#4fa356', 3: '#92d480' },
    concrete: { 1: '#7f9a80', 2: '#b6cdb4', 3: '#dfecda', 4: '#ffffff' },
    stone: { 1: '#a9bba8', 2: '#d3dfcf', 3: '#f3f8ee' },
    glass: { 1: '#2b7f74', 2: '#4fb09c', 3: '#9adfc8', 4: '#dcf7ea' },
    thatch: { 1: '#2a6b3a', 2: '#3f8a4d', 3: '#6cb063' },
  },
  g: ERA_RAMP_TARGETS.future,
  // bare silver hulls, amber lamps
  h: {
    brick: { 1: '#5a5f68', 2: '#878d96', 3: '#b9bec5' },
    terracotta: { 1: '#a8641f', 2: '#e09337', 3: '#f8cf7a' },
    concrete: { 1: '#565d66', 2: '#858c95', 3: '#b4bac1', 4: '#e6e9ec' },
    stone: { 1: '#6d7887', 2: '#a2adba', 3: '#d6dde4' },
    glass: { 1: '#a86a20', 2: '#dd9a3c', 3: '#f6c866', 4: '#fdeeb8' },
    thatch: { 1: '#5b6675', 2: '#8d99a8', 3: '#c2ccd6' },
    timber: { 1: '#6b4c22', 2: '#a8762f', 3: '#e0a848', 4: '#f8dc94' },
  },
  // violet crystal
  i: {
    brick: { 1: '#5a3a9e', 2: '#8d69d4', 3: '#bfa2f3' },
    terracotta: { 1: '#8a2f9e', 2: '#c060dc', 3: '#eba9f7' },
    concrete: { 1: '#7a62b8', 2: '#ab93e0', 3: '#d5c6f6', 4: '#f6f0ff' },
    stone: { 1: '#9d8acb', 2: '#c9bbe9', 3: '#efe8fc' },
    glass: { 1: '#3f52c0', 2: '#7b8cf0', 3: '#b4bfff', 4: '#e8ebff' },
    thatch: { 1: '#5a3a9e', 2: '#8d69d4', 3: '#bfa2f3' },
    timber: { 1: '#3a5fb0', 2: '#5f9fe0', 3: '#9ad6f5', 4: '#dcf6ff' },
  },
};

/**
 * The older map drawings (factories, schools, hospitals, works: most of a late town) are built from the plain greys 0 (outline) to 7 and
 * three light keys, which belong to no material. A late era tints that whole ramp, so the shading keeps its order; L is glass, G and H are lamps.
 */
export const LATE_GREYS: Readonly<Record<LateBand, Readonly<Record<'0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | 'L' | 'G' | 'H', string>>>> = {
  e: { 0: '#16223e', 1: '#24345a', 2: '#35486a', 3: '#587099', 4: '#839fc4', 5: '#b0c7e0', 6: '#d8e6f4', 7: '#f5faff', L: '#5fa8e0', G: '#4a90cc', H: '#d3ecfb' },
  f: { 0: '#17352a', 1: '#285040', 2: '#3f5a48', 3: '#64866c', 4: '#94b597', 5: '#c6dcc3', 6: '#e9f3e4', 7: '#ffffff', L: '#9adfc8', G: '#4fa356', H: '#cdf09a' },
  g: { 0: '#24465a', 1: '#355d74', 2: '#46657a', 3: '#6f95aa', 4: '#9dc3d4', 5: '#cfe6ee', 6: '#eef8fb', 7: '#ffffff', L: '#8ff0ee', G: '#3fd6e0', H: '#b9fbff' },
  h: { 0: '#23262c', 1: '#2f343c', 2: '#3a3f48', 3: '#5f666f', 4: '#868d96', 5: '#a9afb7', 6: '#ced2d7', 7: '#f4f7fa', L: '#f6c866', G: '#f6a945', H: '#fdeeb8' },
  i: { 0: '#28154f', 1: '#341f66', 2: '#43307a', 3: '#5a3a9e', 4: '#8d69d4', 5: '#bfa2f3', 6: '#dccbfb', 7: '#f6f0ff', L: '#9ad6f5', G: '#c060dc', H: '#eba9f7' },
};

/** Palette key to hex for one set of ramps (whole ramps, so every swapped key comes from a swap). */
function swapsOf(targets: RampTargets): Partial<Record<string, string>> {
  const swaps: Partial<Record<string, string>> = {};
  for (const [m, steps] of Object.entries(targets) as [SwapMaterial, Readonly<Record<number, string>>][])
    for (const [s, keys] of Object.entries(MATERIAL_STEP_KEYS[m])) for (const k of keys) swaps[k] = steps[Number(s)];
  return swaps;
}
const table = <K extends string, V>(keys: readonly K[], of: (k: K) => V) => Object.fromEntries(keys.map((k) => [k, of(k)])) as Record<K, V>;
export const ERA_SWAPS: Readonly<Record<EraGroup, Partial<Record<string, string>>>> = table(ERA_GROUPS, (g) => swapsOf(ERA_RAMP_TARGETS[g]));
export const LOOK_SWAPS: Readonly<Record<Look, Partial<Record<string, string>>>> = { ...ERA_SWAPS, ...table(['e', 'f', 'g', 'h', 'i'], (b) => ({ ...swapsOf(LATE_RAMP_TARGETS[b]), ...LATE_GREYS[b] })) };

/** Building sprites take the era swaps: bld.* and bld32.* (the close hand-drawn art) and the lots that are buildings. */
const NON_BUILDING_LOT = /^lot\.(tree|fence|hedge|car|bench|lamp|fountain|pool|park)\./;
export function isBuildingSprite(id: string): boolean {
  if (id.startsWith('bld.') || id.startsWith('bld32.')) return true;
  return id.startsWith('lot.') && !NON_BUILDING_LOT.test(id);
}
