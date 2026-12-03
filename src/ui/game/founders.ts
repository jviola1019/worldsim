/** Founders (round 11): the copy, alternation and hover label of the Humans picker. Pure, so the tests need no DOM. */
import type { AgeBand, PersonChoice } from '../../population/bands';

export const PICKER = {
  sex: [
    { female: true, label: 'Woman' },
    { female: false, label: 'Man' },
  ],
  age: [
    { age: 'child', label: 'Child' },
    { age: 'young', label: 'Young adult' },
    { age: 'adult', label: 'Adult' },
    { age: 'elder', label: 'Elder' },
  ] as { age: AgeBand; label: string }[],
  band: 'Band of about 20',
};

export const DEFAULT_PERSON: PersonChoice = { female: true, age: 'young' };

/** The picker is shown while the Humans power is the active tool. */
export const showsPersonPicker = (tool: string): boolean => tool === 'spawn_human';

/** After a successful one-person tap the next person has the other sex (the age is kept). */
export const afterPlacement = (p: PersonChoice): PersonChoice => ({ ...p, female: !p.female });

/** The hover hand's text: who the next tap places. */
export const handLabel = (p: PersonChoice | 'band'): string =>
  p === 'band'
    ? `next: ${PICKER.band.toLowerCase()}`
    : `next: ${p.female ? 'woman' : 'man'}, ${PICKER.age.find((a) => a.age === p.age)!.label.toLowerCase()}`;
