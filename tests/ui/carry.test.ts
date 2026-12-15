// Round 11 WebGL fix round 3: the camera carried across a Game unmount belongs to one world and one renderer switch.
import { describe, expect, it } from 'vitest';
import { forgetCarriedCamera, setCarriedView, takeCarriedView, worldKey } from '../../src/ui/game/carry';

const A = worldKey({ createdAt: 1000, seed: 'alpha' });
const B = worldKey({ createdAt: 2000, seed: 'beta' });
const view = { world: A, x: 10, y: 20, zoom: 2.5, backend: 'canvas' };

describe('camera carry (Game unmount to the next mount)', () => {
  it('a renderer switch of the same world carries the view once', () => {
    forgetCarriedCamera();
    setCarriedView(view);
    expect(takeCarriedView(A, 'webgl')).toEqual(view);
    expect(takeCarriedView(A, 'webgl')).toBeNull();
  });

  it('loading a different world does not inherit the camera', () => {
    forgetCarriedCamera();
    setCarriedView(view);
    expect(takeCarriedView(B, 'webgl')).toBeNull();
  });

  it('a remount on the same backend does not carry (a whole-world open)', () => {
    forgetCarriedCamera();
    setCarriedView(view);
    expect(takeCarriedView(A, 'canvas')).toBeNull();
  });

  it('the view of a different world is dropped, so a later same-world mount does not get it either', () => {
    forgetCarriedCamera();
    setCarriedView(view);
    takeCarriedView(B, 'webgl');
    expect(takeCarriedView(A, 'webgl')).toBeNull();
  });

  it('worldKey tells two worlds apart by creation time and seed', () => {
    expect(worldKey({ createdAt: 1000, seed: 'alpha' })).not.toBe(worldKey({ createdAt: 2000, seed: 'alpha' }));
    expect(worldKey({ createdAt: 1000, seed: 'alpha' })).not.toBe(worldKey({ createdAt: 1000, seed: 'beta' }));
  });
});
