/**
 * God hand (owner request 2026-12-18): which pose the hand takes for each tool, and the sprites each pose names.
 */
import { describe, it, expect } from 'vitest';
import { POWERS, isPlacingPower } from '../../src/powers/powers';
import { handPoseFor, HAND_SPRITE, type HandPose } from '../../src/rendering/handPose';
import { ALL_SPRITES } from '../../src/rendering/art/index';

const FRAMES: Record<HandPose, number> = { open: 2, carry: 1, point: 2, palm: 2 };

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

describe('HAND_SPRITE', () => {
  it('names one sprite per pose, each in the atlas with the frame count the spec gives', () => {
    expect(Object.keys(HAND_SPRITE).sort()).toEqual(Object.keys(FRAMES).sort());
    for (const pose of Object.keys(FRAMES) as HandPose[]) {
      const id = HAND_SPRITE[pose];
      expect(id, pose).toBe(`fx.hand.${pose}`);
      expect(ALL_SPRITES[id], id).toBeTruthy();
      expect(ALL_SPRITES[id].frames.length, id).toBe(FRAMES[pose]);
    }
  });

  it('the drop opening (closed to open) has three frames and the carry is one closed frame', () => {
    expect(ALL_SPRITES['fx.hand.opening'].frames.length).toBe(3);
    expect(ALL_SPRITES['fx.hand.carry'].frames.length).toBe(1);
  });
});
