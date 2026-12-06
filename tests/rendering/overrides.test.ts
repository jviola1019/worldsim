import { describe, it, expect, vi, afterEach } from 'vitest';
import { acceptOverride, loadOverrides, within, type OverrideEntry, type OverrideIo } from '../../src/rendering/overrides';
import type { RgbaImage } from '../../src/rendering/art/raster';

const FILE = 'sprites/overrides/veh.bus.png';
const entry: OverrideEntry = { id: 'veh.bus', file: FILE, w: 8, h: 6, frames: 2 };
const code = { w: 8, h: 6, frames: 2, team: false };
const img = (width: number, height: number): RgbaImage => ({ width, height, data: new Uint8ClampedArray(width * height * 4) });

/** A loader with the given behaviour; the default returns a correctly sized strip. */
function io(over: { load?: OverrideIo['load']; codeSize?: OverrideIo['codeSize'] } = {}): OverrideIo {
  return {
    load: over.load ?? (async () => img(16, 6)),
    codeSize: over.codeSize ?? ((id) => (id === 'veh.bus' ? code : undefined)),
  };
}
const manifest = (...overrides: OverrideEntry[]) => ({ overrides });

afterEach(() => vi.restoreAllMocks());

describe('override acceptance', () => {
  it('acceptOverride rejects wrong size, wrong frame count and unknown id', () => {
    expect(acceptOverride(entry, code)).toEqual({ ok: true });
    expect(acceptOverride(entry, { ...code, w: 9 })).toEqual({ ok: false, reason: 'size' });
    expect(acceptOverride(entry, { ...code, h: 7 })).toEqual({ ok: false, reason: 'size' });
    expect(acceptOverride(entry, { ...code, frames: 3 })).toEqual({ ok: false, reason: 'frames' });
    expect(acceptOverride(entry, undefined)).toEqual({ ok: false, reason: 'unknown-id' });
  });

  it('acceptOverride rejects a team-colour sprite (team slots cannot be overridden yet)', () => {
    expect(acceptOverride(entry, { ...code, team: true })).toEqual({ ok: false, reason: 'team' });
  });

  it('acceptOverride rejects any path that is not sprites/overrides/<name>.png', () => {
    for (const file of [
      'https://example.com/a.png', // scheme
      '//example.com/a.png', // protocol-relative
      '/sprites/overrides/veh.bus.png', // absolute
      'sprites/overrides/../veh.bus.png', // climbing
      'sprites/overrides/..png', // dots only
      'sprites/overrides/sub/veh.bus.png', // a sub-folder
      'sprites/overrides/veh.bus.jpg', // not a PNG
      'sprites/overrides/veh bus.png', // space
      'data:image/png;base64,AAAA', // data URL
    ]) {
      expect(acceptOverride({ ...entry, file }, code), file).toEqual({ ok: false, reason: 'path' });
    }
  });

  it('applies a matching override and warns about nothing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const out = await loadOverrides(manifest(entry), io());
    expect(out.map((o) => o.id)).toEqual(['veh.bus']);
    expect(warn).not.toHaveBeenCalled();
  });

  it('an empty manifest adds no sprites, no loads and no warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const load = vi.fn(async () => img(16, 6));
    expect(await loadOverrides(manifest(), io({ load }))).toEqual([]);
    expect(load).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('a missing or corrupt override keeps the code sprite (Review Focus 4)', () => {
  it('a missing PNG (load rejects) keeps the code sprite, with one warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await loadOverrides(manifest(entry), io({ load: async () => Promise.reject(new Error('404')) }))).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('bytes that will not decode (load rejects) keep the code sprite, with one warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const load = async () => {
      throw new Error('not a PNG');
    };
    expect(await loadOverrides(manifest(entry), io({ load }))).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('a decoded image of the wrong size keeps the code sprite, with one warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    // the strip must be w * frames x h = 16 x 6; this one is 8 x 6 (a single frame)
    expect(await loadOverrides(manifest(entry), io({ load: async () => img(8, 6) }))).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('a manifest entry whose size no longer matches the code is skipped without loading, with one warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const load = vi.fn(async () => img(16, 6));
    expect(await loadOverrides(manifest(entry), io({ load, codeSize: () => ({ ...code, w: 10 }) }))).toEqual([]);
    expect(load).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('a team-colour sprite is skipped without loading, with one warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const load = vi.fn(async () => img(16, 6));
    expect(await loadOverrides(manifest(entry), io({ load, codeSize: () => ({ ...code, team: true }) }))).toEqual([]);
    expect(load).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('an entry with an unsafe path is never loaded, with one warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const load = vi.fn(async () => img(16, 6));
    const bad = { ...entry, file: '../../etc/passwd.png' };
    expect(await loadOverrides(manifest(bad), io({ load }))).toEqual([]);
    expect(load).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('the start is never held longer than the timeout', () => {
  it('within() resolves undefined when the work is late', async () => {
    const late = new Promise<number>(() => {});
    expect(await within(late, 10)).toBeUndefined();
  });

  it('within() passes through work that finishes in time', async () => {
    expect(await within(Promise.resolve(3), 1000)).toBe(3);
  });
});
