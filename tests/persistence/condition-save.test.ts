import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { encodeWorld, decodeWorld, SaveError } from '../../src/persistence/serialize';
import { hasCondition } from '../../src/civilizations/condition';
import { placeBuilding } from '../../src/civilizations/urban';
import { B } from '../../src/civilizations/buildingTypes';
import { BLDF } from '../../src/world/tilemap';
import { TileMap } from '../../src/world/tilemap';

// Header editing helpers (same layout as tests/security/hardening.test.ts).
const split = (b: Uint8Array) => {
  const hlen = new DataView(b.buffer, b.byteOffset).getUint32(4, true);
  const header = JSON.parse(new TextDecoder().decode(b.subarray(8, 8 + hlen)));
  const binStart = 8 + hlen + ((4 - ((8 + hlen) % 4)) % 4);
  return { header, bin: b.slice(binStart) };
};
const build = (header: unknown, bin: Uint8Array) => {
  const h = new TextEncoder().encode(JSON.stringify(header));
  const pad = (4 - ((8 + h.length) % 4)) % 4;
  const out = new Uint8Array(8 + h.length + pad + bin.length);
  out.set(new TextEncoder().encode('EPCH'), 0);
  new DataView(out.buffer).setUint32(4, h.length, true);
  out.set(h, 8);
  out.set(bin, 8 + h.length + pad);
  return out;
};
const dropCond = (header: any) => {
  header.table = header.table.filter((e: { key: string }) => e.key !== 'map.cond');
};

describe('building condition layer (save v2)', () => {
  it('round-trips the cond layer', () => {
    const a = makeSim('cond-save', 64);
    a.runYears(40);
    const m = a.w.map;
    let anchor = -1;
    for (let i = 0; i < m.n; i++) if (hasCondition(m, i)) { anchor = i; break; }
    expect(anchor).toBeGreaterThanOrEqual(0);
    m.cond[anchor] = 77;
    const bytes = encodeWorld(a.w);
    const b = decodeWorld(bytes);
    expect(b.map.cond[anchor]).toBe(77);
    expect(encodeWorld(b)).toEqual(bytes);
    expect(encodeWorld(a.w)).toEqual(bytes); // same world, same bytes
  }, 90000);

  it('loads a version-1 save at full condition', () => {
    const a = makeSim('cond-v1', 64);
    a.runYears(40);
    const { header, bin } = split(encodeWorld(a.w));
    header.saveVersion = 1;
    dropCond(header);
    const b = decodeWorld(build(header, bin));
    const m = b.map;
    let anchors = 0;
    for (let i = 0; i < m.n; i++) {
      const expected = hasCondition(m, i) ? 255 : 0;
      if (expected) anchors++;
      expect(m.cond[i], `tile ${i}`).toBe(expected);
    }
    expect(anchors).toBeGreaterThan(0);
  }, 90000);

  it('rejects a version-2 save missing the cond layer', () => {
    const a = makeSim('cond-missing', 48);
    const { header, bin } = split(encodeWorld(a.w));
    dropCond(header);
    expect(() => decodeWorld(build(header, bin))).toThrow(SaveError);
    expect(() => decodeWorld(build(header, bin))).toThrow(/missing map layer "cond"/);
  });

  it('ignores synthLayers in a version-2 header', () => {
    const a = makeSim('cond-forged', 48);
    const { header, bin } = split(encodeWorld(a.w));
    dropCond(header);
    header.synthLayers = ['cond'];
    expect(() => decodeWorld(build(header, bin))).toThrow(/missing map layer "cond"/);
  });

  it('new buildings start at full condition (anchor only)', () => {
    const a = makeSim('cond-place', 64);
    a.runYears(5);
    const sim: any = a;
    const m: TileMap = a.w.map;
    const s = [...a.w.settlements.values()][0];
    let tile = -1;
    for (let i = 0; i < m.n && tile < 0; i++) if (m.isLand(i) && m.bld[i] === 0 && m.settle[i] === 0) tile = i;
    expect(s).toBeDefined();
    expect(tile).toBeGreaterThanOrEqual(0);
    placeBuilding(sim, s, B.HOUSE, tile, 0);
    expect(m.cond[tile]).toBe(255);
    expect(m.bldFlags[tile] & BLDF.PART).toBe(0);
  });
});
