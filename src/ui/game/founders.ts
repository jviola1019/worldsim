/** Placing people: the two choices of the Humans tool and the line that says who came. Pure, so the tests need no DOM. */
import type { Simulation } from '../../sim/simulation';
import type { Placing } from '../../population/bands';

/** The choices, each with the looks (art/people.ts) of the people walking on its button. */
export const PLACE: { key: Placing; label: string; line: string; looks: string[] }[] = [
  { key: 'one', label: 'One person', line: 'a woman or a man', looks: ['p.fa213h.0.basket'] },
  { key: 'tribe', label: 'A tribe', line: 'about 20 people', looks: ['p.ma321h.0.spear', 'p.fa110h.0.', 'p.mc210h.0.'] },
];

/** The choices are shown while the Humans power is the active tool. */
export const showsPersonPicker = (tool: string): boolean => tool === 'spawn_human';

/** Who the last tap brought: the people with an id above `before` (sim.w.ids.person when the tap came). */
export function placedLine(sim: Simulation, before: number): string {
  const w = sim.w, n = (w.ids.person ?? 0) - before;
  if (n > 1) return `A tribe of ${n} people`;
  const p = w.persons.get(before + 1);
  if (!p) return 'Somebody joined the city'; // a big city counts its people, it does not name each one
  const age = sim.year - p.born;
  const who = age < 16 ? (p.female ? 'a girl' : 'a boy') : age < 26 ? (p.female ? 'a young woman' : 'a young man') : age < 55 ? (p.female ? 'a woman' : 'a man') : p.female ? 'an old woman' : 'an old man';
  const town = p.settlementId ? w.settlements.get(p.settlementId)?.name : undefined;
  return `${p.name}, ${who}, ${town ? `joined ${town}` : (w.bands.get(p.bandId)?.members.length ?? 1) > 1 ? 'joined the tribe' : 'starts a new tribe'}`;
}
