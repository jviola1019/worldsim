/**
 * Founders (round 11, task 3): the Humans picker and the hover hand's label. The UI tests run without a DOM,
 * so the copy, the alternation and the label text live in a pure module that Dock and Game use.
 */
import { describe, it, expect } from 'vitest';
import { PICKER, afterPlacement, handLabel, nextOneAfterTap, nextSpoken, showsPersonPicker } from '../../src/ui/game/founders';
import { POWER_BY_ID } from '../../src/powers/powers';

describe('founders picker', () => {
  it('the picker shows for Humans only, as two labelled radio groups and a Band option', () => {
    expect(showsPersonPicker('spawn_human')).toBe(true);
    expect(showsPersonPicker('spawn_sylvan')).toBe(false);
    expect(showsPersonPicker('inspect')).toBe(false);
    expect(PICKER.sex.map((o) => o.label)).toEqual(['Woman', 'Man']);
    expect(PICKER.age.map((o) => o.label)).toEqual(['Child', 'Young adult', 'Adult', 'Elder']);
    expect(PICKER.band).toBe('Band of about 20');
  });

  it('after a tap the next sex flips, and choosing a sex restarts the alternation', () => {
    const first = { female: true, age: 'young' as const };
    const second = afterPlacement(first);
    expect(second.female).toBe(false);
    expect(afterPlacement(second).female).toBe(true);
    // the player chooses Man: the alternation continues from that choice
    const chosen = { ...first, female: false };
    expect(afterPlacement(chosen).female).toBe(true);
    expect(afterPlacement(chosen).age).toBe('young');
  });

  it('the hover label reads "next: woman, young adult"', () => {
    expect(handLabel({ female: true, age: 'young' })).toBe('next: woman, young adult');
    expect(handLabel({ female: false, age: 'elder' })).toBe('next: man, elder');
    expect(handLabel('band')).toBe('next: band of about 20');
  });

  it('the Humans power description is true for one person or a band', () => {
    const desc = POWER_BY_ID.spawn_human.desc;
    expect(desc).toMatch(/person/i);
    expect(desc).not.toMatch(/a band of hunter-gatherers/);
  });
});

describe('founders alternation wiring (Game applyAt)', () => {
  const one = { female: true, age: 'young' as const };
  it('a successful one-person tap flips the sex', () => {
    expect(nextOneAfterTap(one, false, null, true).female).toBe(false);
  });
  it('a band tap leaves the sex unchanged', () => {
    expect(nextOneAfterTap(one, true, null, true)).toEqual(one);
  });
  it('a failed tap ("They need dry land") leaves the sex unchanged', () => {
    expect(nextOneAfterTap(one, false, 'They need dry land', true)).toEqual(one);
  });
  it('a tap with another tool leaves the sex unchanged', () => {
    expect(nextOneAfterTap(one, false, null, false)).toEqual(one);
  });
});

describe('founders spoken next person (screen readers)', () => {
  it('the live text names the next person', () => {
    expect(nextSpoken({ female: true, age: 'young' })).toBe('Next: a woman, young adult');
    expect(nextSpoken({ female: false, age: 'elder' })).toBe('Next: a man, elder');
    expect(nextSpoken('band')).toBe('Next: a band of about 20');
  });
});
