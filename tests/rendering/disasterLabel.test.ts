/** Round 11 disasters: a disaster says its name on the map for a few seconds. */
import { describe, it, expect } from 'vitest';
import { Camera, TILE } from '../../src/rendering/camera';
import { DisasterNames, LABEL_SECONDS, PLATE, PLATE_ALPHA, WORDS } from '../../src/rendering/disasterNames';
import { hexToRgb } from '../../src/rendering/art/palette';
import { DISASTER_FX, FX_BY_POWER, STATE_FX, eventEntry, isSpec, type FxSpec } from '../../src/sim/conceptFx';
import type { VisualFx } from '../../src/sim/context';

const strike = (label: string | undefined, x: number, y: number, more: Partial<VisualFx> = {}): VisualFx => ({ kind: 'dis.flood', x, y, t: 7, dur: 7, ring: 4, label, ...more });
const cam = (): Camera => { const c = new Camera(); c.resize(400, 700); c.zoom = 2; c.x = 30 * TILE; c.y = 30 * TILE; return c; };
const wide = (s: string) => s.length * 8;
const at = (fx: VisualFx[], t = 0, names = new DisasterNames()) => names.labels(fx, t, cam(), 160, wide);

describe('the name of a disaster', () => {
  it('stands above its centre, inside the view and below the top bar', () => {
    const [l] = at([strike('Flood', 30, 30)]);
    expect(l.text).toBe('Flood');
    expect(Math.abs(l.x - 200)).toBeLessThan(TILE * 2);
    expect(l.y).toBeLessThan(350);
    expect(l.y).toBeGreaterThan(160);
    for (const [x, y] of [[18, 10], [42, 50], [30, 9]]) for (const q of at([strike('Great eruption', x, y, { ring: 9 })])) {
      expect(q.x - q.w / 2).toBeGreaterThanOrEqual(0);
      expect(q.x + q.w / 2).toBeLessThanOrEqual(400);
      expect(q.y - q.h).toBeGreaterThanOrEqual(160);
      expect(q.y).toBeLessThanOrEqual(700);
    }
  });

  it('of a blast stands under it, so the cloud keeps its top', () => {
    for (const kind of ['dis.nuke', 'dis.eruption', 'dis.impact', 'dis.airburst']) {
      const [l] = at([strike('Nuclear blast', 30, 30, { kind })]);
      expect(l.y - l.h, kind).toBeGreaterThan(350 + 4 * TILE * 2 * 0.8);
      expect(l.y, kind).toBeLessThan(500);
    }
  });

  it('is absent for a disaster outside the view, and for an effect without a name', () => {
    expect(at([strike('Flood', 90, 30), strike(undefined, 30, 30)])).toEqual([]);
  });

  it('of a disaster without a place stands in the middle, just below the top bar', () => {
    const [l] = at([strike('Solar storm', -1, -1, { ring: undefined })]);
    expect(l.x).toBe(200);
    expect(l.y - l.h).toBeGreaterThanOrEqual(160);
    expect(l.y).toBeLessThan(220);
  });

  it('shows the newest three, without overlap, and one for the same thing at the same place', () => {
    const fx = [strike('Storm', 30, 20), strike('Flood', 30, 30), strike('Drought', 30, 40), strike('Meteor', 31, 30), strike('Meteor', 32, 31)];
    const out = at(fx);
    expect(out.map((l) => l.text).sort()).toEqual(['Drought', 'Flood', 'Meteor']);
    for (const a of out) for (const b of out) if (a !== b) expect(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= a.h).toBe(true);
  });

  it(`lasts ${LABEL_SECONDS} seconds, also for a flash of lightning`, () => {
    const names = new DisasterNames(), bolt = strike('Lightning', 30, 30, { t: 0.6, dur: 0.6 });
    expect(at([bolt], 1, names).length).toBe(1);
    expect(at([], 1 + LABEL_SECONDS - 0.1, names).length).toBe(1);
    expect(at([], 1 + LABEL_SECONDS + 0.1, names).length).toBe(0);
    expect(at([bolt], 9, names).length, 'the same strike is not named twice').toBe(0);
  });

  it('is readable on any ground: contrast at least 4.5 to 1 over white and over black', () => {
    const lin = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const lum = (rgb: number[]) => 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
    for (const ground of [0, 255]) {
      const plate = hexToRgb(PLATE).map((c) => c * PLATE_ALPHA + ground * (1 - PLATE_ALPHA)), a = lum(hexToRgb(WORDS)), b = lum(plate);
      expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('exists for every disaster, whether nature or a god sends it', () => {
    for (const [k, s] of Object.entries(DISASTER_FX)) expect(s.label, k).toBeTruthy();
    expect(STATE_FX.nuclearBlast.label).toBe('Nuclear blast');
    for (const id of ['dis_lightning', 'dis_fire', 'dis_plague', 'superflare']) expect((FX_BY_POWER[id] as FxSpec).label, id).toBeTruthy();
    expect((FX_BY_POWER.emp as FxSpec).then?.label).toBe('Solar storm');
    const e = eventEntry('superflare');
    expect(isSpec(e) && e.label).toBe('Superflare');
  });
});
