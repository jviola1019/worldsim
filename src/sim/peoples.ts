/**
 * Round 10: who lives in the world, counted honestly. A nation is a living people with a settlement on the map
 * or an off-world colony (round 11); a people that only wanders in bands is a tribe. Used by the HUD, the nations
 * list and statistics.
 */
import type { Civ, Colony, WorldState } from './types';
import { formatNumber } from '../core/math';

export interface PeoplesCount { nations: number; tribes: number; people: number }

/** The body of a landless civ's most populous colony (its off-world nation), or null when it has settlements or no colony. */
export function offworldBody(w: WorldState, civ: Civ): Colony['body'] | null {
  if (!civ.alive || civ.settlements.length > 0) return null;
  let best: Colony | undefined;
  for (const id of civ.space.colonies) {
    const col = w.colonies.get(id);
    if (col && col.pop > 0 && (!best || col.pop > best.pop)) best = col; // a dead colony is no people
  }
  return best ? best.body : null;
}

export function countPeoples(w: WorldState): PeoplesCount {
  let nations = 0, tribes = 0, people = 0;
  for (const c of w.civs.values()) {
    if (!c.alive) continue;
    if (c.settlements.length > 0 || offworldBody(w, c)) nations++;
    else if (c.bands.some((id) => w.bands.get(id)?.members.length)) tribes++; // nobody left: such a people ends at the turn of the year
    // counted from the members, not civ.population: that census (civYearly) already includes the bands, and it refreshes once a year
    for (const id of c.settlements) people += w.settlements.get(id)?.pop ?? 0;
    for (const id of c.space.colonies) people += w.colonies.get(id)?.pop ?? 0;
  }
  for (const b of w.bands.values()) people += b.members.length;
  return { nations, tribes, people };
}

// a no-break space keeps each number with its word when the line wraps ("8 nations", never "8 / nations")
const NB = '\u00a0';
const plural = (n: number, one: string, many: string) => `${n}${NB}${n === 1 ? one : many}`;

/** The HUD line: "Medieval · 1.2M people · 9 nations · 1 tribe" (zero parts left out). */
export function peoplesLine(c: PeoplesCount, eraName: string): string {
  if (c.people <= 0) return 'No people yet';
  const parts = [eraName, `${formatNumber(c.people, 1)}${NB}people`];
  if (c.nations) parts.push(plural(c.nations, 'nation', 'nations'));
  if (c.tribes) parts.push(plural(c.tribes, 'tribe', 'tribes'));
  return parts.join(' · ');
}
