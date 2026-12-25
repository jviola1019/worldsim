/**
 * God hand (owner request 2026-12-18): which pose the hand takes for each tool, and the sprites each pose names.
 */
import { describe, it, expect } from 'vitest';
import { POWERS, isPlacingPower } from '../../src/powers/powers';
import { handPoseFor } from '../../src/rendering/handPose';
import { ALL_SPRITES } from '../../src/rendering/art/index';

describe('handPoseFor', () => {
  it('no tool gives the open hand (select and inspect; the owner amendment dropped the pinch pose)', () => {
    expect(handPoseFor(null)).toBe('open');
  });

  it('every placing power gives the open hand', () => {
    const placing = POWERS.filter((p) => isPlacingPower(p.id));
    expect(placing.length).toBeGreaterThan(20);
    for (const p of placing) expect(handPoseFor(p.id), p.id).toBe('open');
  });

  it('every other tap tool points', () => {
    const taps = POWERS.filter((p) => !isPlacingPower(p.id) && p.kind === 'tap');
    expect(taps.length).toBeGreaterThan(0);
    for (const p of taps) expect(handPoseFor(p.id), p.id).toBe('point');
  });

  it('every brush tool gives the flat palm', () => {
    const brushes = POWERS.filter((p) => !isPlacingPower(p.id) && p.kind === 'brush');
    expect(brushes.length).toBeGreaterThan(0);
    for (const p of brushes) expect(handPoseFor(p.id), p.id).toBe('palm');
  });

  it('every power maps to a pose, and the guard holds', () => {
    expect(POWERS.length).toBeGreaterThan(50);
    for (const p of POWERS) expect(['open', 'point', 'palm']).toContain(handPoseFor(p.id));
    expect(isPlacingPower('spawn_human')).toBe(true);
    expect(handPoseFor('spawn_human')).toBe('open');
    expect(handPoseFor('no_such_power')).toBe('open'); // an unknown id is no tool
  });
});

describe('hand sprites', () => {
  it('the atlas has every pose: a breath of 8 frames, the point one more for the press, the opening 6', () => {
    for (const [pose, n] of [['open', 8], ['carry', 8], ['palm', 8], ['point', 9], ['opening', 6]] as const) expect(ALL_SPRITES[`fx.hand.${pose}`].frames.length, pose).toBe(n);
  });
});
