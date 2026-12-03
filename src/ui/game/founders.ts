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

/** The one-person choice after a tap: only a successful tap with the Humans tool flips the sex (a band or a failed tap keeps it). */
export const nextOneAfterTap = (one: PersonChoice, band: boolean, msg: string | null, person: boolean): PersonChoice =>
  person && !band && msg === null ? afterPlacement(one) : one;

/** The text a screen reader hears for the next person (the hover hand's canvas label is not in the DOM). */
export const nextSpoken = (p: PersonChoice | 'band'): string =>
  p === 'band'
    ? `Next: a ${PICKER.band.toLowerCase()}`
    : `Next: a ${p.female ? 'woman' : 'man'}, ${PICKER.age.find((a) => a.age === p.age)!.label.toLowerCase()}`;
