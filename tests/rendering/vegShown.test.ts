/**
 * 2026-12-10 frame budget: the drawn vegetation look has a margin around each threshold (40, 70, 150, 200), so grazing
 * and regrowth that wobble a tile across a threshold do not re-dirty its chunk every few ticks (1,304 new chunk marks in
 * 10 s at mid zoom, emulated phone). Render hint only: the sim's veg values are untouched.
 */
import { describe, it, expect } from 'vitest';
import { vegLook, vegShownLook, VEG_MARGIN, setVeg } from '../../src/sim/context';
import { makeSim } from '../helpers';

describe('vegShownLook', () => {
  it('keeps the shown look while the value stays within the margin of the threshold', () => {
    expect(vegShownLook(2, 70 - VEG_MARGIN + 1)).toBe(2); // shown tree, value just under 70: still a tree
    expect(vegShownLook(1, 70 + VEG_MARGIN - 1)).toBe(1);
  });
  it('moves once the value is past the margin, across several looks at once', () => {
    expect(vegShownLook(1, 70 + VEG_MARGIN + 1)).toBe(2);
    expect(vegShownLook(2, 70 - VEG_MARGIN)).toBe(1);
    expect(vegShownLook(0, 255)).toBe(4);
    expect(vegShownLook(4, 0)).toBe(0);
  });
  it('never strays more than the margin from the true look', () => {
    for (let shown = 0; shown <= 4; shown++) for (let v = 0; v <= 255; v++) {
      const s = vegShownLook(shown, v);
      expect(s >= vegLook(Math.max(0, v - VEG_MARGIN)) && s <= vegLook(Math.min(255, v + VEG_MARGIN)), `shown ${shown} v ${v}`).toBe(true);
    }
  });
});

describe('setVeg and the shown look', () => {
  it('a value wobbling across 70 marks the chunk once, not on every crossing', () => {
    const sim = makeSim('veg-shown', 32);
    const i = 5 * 32 + 5;
    setVeg(sim, i, 60);
    setVeg(sim, i, 90); // past the margin: a tree appears
    expect(sim.vegShown[i]).toBe(2);
    sim.chunkDirty.fill(0);
    for (let k = 0; k < 20; k++) setVeg(sim, i, k % 2 ? 72 : 67);
    expect(sim.chunkDirty[0]).toBe(0);
    expect(sim.vegShown[i]).toBe(2);
  });
  it('a new sim starts from the true look of every tile', () => {
    const sim = makeSim('veg-shown-init', 32);
    for (let i = 0; i < sim.w.map.n; i++) expect(sim.vegShown[i]).toBe(vegLook(sim.w.map.veg[i]));
  });
});
