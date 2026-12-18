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

/** The era group of tile i: its owner's group, or wild when the tile is unowned. */
export function tileEraGroup(sim: Sim, i: number): EraGroup {
  const owner = sim.w.map.owner[i];
  const civ = owner ? sim.w.civs.get(owner) : undefined;
  return civ ? eraGroupOf(civ.era) : 'wild';
}
