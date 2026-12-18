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

/**
 * A hash of every nation's id and era GROUP: it moves only when a nation changes era group (or a nation appears). Shared by
 * the close and mid layers (fix round 1: one stamp, one definition), so a change inside one group re-plans nothing.
 */
export function civEraStamp(sim: Sim): number {
  let h = 0;
  for (const c of sim.w.civs.values()) h = (Math.imul(h, 31) + c.id * 16 + ERA_GROUPS.indexOf(eraGroupOf(c.era))) | 0;
  return h;
}

/** The era group of tile i: its owner's group, or wild when the tile is unowned. */
export function tileEraGroup(sim: Sim, i: number): EraGroup {
  const owner = sim.w.map.owner[i];
  const civ = owner ? sim.w.civs.get(owner) : undefined;
  return civ ? eraGroupOf(civ.era) : 'wild';
}

/**
 * Style pass layer 3a: per-era material swaps for building sprites. The swap unit is a material RAMP (palette.ts RAMPS):
 * a group swaps a material's steps 1 to n-1 together (face, lit and dark), never its outline step 0. These are the building
 * keys of each material, by ramp step. Slate is not swapped: its step 1 is the cast-shadow key (¤).
 */
export type SwapMaterial = 'stone' | 'timber' | 'thatch' | 'terracotta' | 'brick' | 'concrete' | 'iron' | 'glass';

export const MATERIAL_STEP_KEYS: Readonly<Record<SwapMaterial, Readonly<Record<number, readonly string[]>>>> = {
  stone: { 1: ['s', 'υ'], 2: ['t', 'φ'], 3: ['u', 'χ'] },
  timber: { 1: ['b', 'κ'], 2: ['c', 'λ'], 3: ['d', 'μ'], 4: ['e'] },
  thatch: { 1: ['&'], 2: ['*', 'Ɵ'], 3: ['+'] },
  terracotta: { 1: ['#'], 2: ['%'], 3: ['^'] },
  brick: { 1: ['='], 2: ['<'], 3: ['>'] },
  concrete: { 1: ['['], 2: [']', 'ǀ'], 3: ['{', 'ƒ'], 4: ['}'] },
  iron: { 1: ['ɡ'], 2: ['3'], 3: ['4'] },
  glass: { 1: ['('], 2: [')'], 3: [','], 4: [';'] },
};

/** The target hex of each swapped material step, per group (the wild group swaps nothing: the base art is earth and thatch). */
export const ERA_RAMP_TARGETS: Readonly<Record<EraGroup, Readonly<Partial<Record<SwapMaterial, Readonly<Record<number, string>>>>>>> = {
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
    iron: { 1: '#5d7184', 2: '#8198ad', 3: '#a8bccd' },
  },
  // glass trim, green roofs
  digital: {
    glass: { 1: '#1f6f7f', 2: '#2fa0b0', 3: '#6fd8e0', 4: '#c4f6fa' },
    thatch: { 1: '#2a6b3a', 2: '#3f8a4d', 3: '#6cb063' },
  },
  // white and crystal, glow lines
  future: {
    stone: { 1: '#dfe6ee', 2: '#eef3f8', 3: '#fbfdff' },
    glass: { 1: '#3a7fb8', 2: '#7fb4e8', 3: '#b8d8f8', 4: '#e6f4ff' },
    thatch: { 1: '#8fa6c4', 2: '#b7c9de', 3: '#dfe9f5' },
    timber: { 1: '#1d6f7a', 2: '#2fa6b0', 3: '#5ed8e0', 4: '#b9fbff' },
  },
};

/** Palette key to hex for each group, generated from the whole-ramp targets (so every swapped key comes from a swap). */
export const ERA_SWAPS: Readonly<Record<EraGroup, Partial<Record<string, string>>>> = Object.fromEntries(
  ERA_GROUPS.map((g) => {
    const swaps: Partial<Record<string, string>> = {};
    for (const [m, steps] of Object.entries(ERA_RAMP_TARGETS[g]) as [SwapMaterial, Readonly<Record<number, string>>][])
      for (const [s, keys] of Object.entries(MATERIAL_STEP_KEYS[m])) for (const k of keys) swaps[k] = steps[Number(s)];
    return [g, swaps];
  }),
) as Record<EraGroup, Partial<Record<string, string>>>;

/** Building sprites take the era swaps: bld.* and bld32.* (the close hand-drawn art) and the lots that are buildings. */
const NON_BUILDING_LOT = /^lot\.(tree|fence|hedge|car|bench|lamp|fountain|pool|park)\./;
export function isBuildingSprite(id: string): boolean {
  if (id.startsWith('bld.') || id.startsWith('bld32.')) return true;
  return id.startsWith('lot.') && !NON_BUILDING_LOT.test(id);
}
