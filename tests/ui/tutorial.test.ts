import { describe, it, expect } from 'vitest';
import { tutorialSteps } from '../../src/ui/game/Tutorial';

describe('tutorial steps follow the start (round 11 play-through)', () => {
  it('Realistic starts empty: the first step says how to place the first people, and no step offers god powers', () => {
    const steps = tutorialSteps('grounded');
    expect(steps[0].text).toMatch(/starts empty/);
    expect(steps[0].text).toMatch(/Humans/);
    expect(steps.some((s) => /pick a power/.test(s.text))).toBe(false);
  });
  it('Observer has no powers, so no step tells the player to use one', () => {
    expect(tutorialSteps('none').some((s) => /power/.test(s.text))).toBe(false);
  });
  it('God mode keeps every step', () => {
    expect(tutorialSteps('all').map((s) => s.title)).toContain('Shape the world');
  });
});
