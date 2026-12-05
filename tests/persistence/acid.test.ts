/**
 * ACID guarantees of the save store (spec 2026-12-04-acid-saves): a failed save leaves the world's device
 * history unchanged (A1), the summary is taken from the same instant as the bytes (C1), a damaged slot is
 * detected on load (C2), autosave picks its slot inside its own transaction (I1), and saves ask for strict
 * durability (D1). Each test starts from an empty database.
 */
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { makeSim } from '../helpers';
import { encodeWorld, packWorld, SaveError } from '../../src/persistence/serialize';
import { SaveStore, storageLine, type SlotMeta } from '../../src/persistence/saves';
import { ENGINE_VERSION, SAVE_VERSION } from '../../src/config/laws';
import { countPeoples } from '../../src/sim/peoples';

// encodeWorld passes through unless a test queues a failure (the stamp-rollback test needs an encode that throws)
vi.mock('../../src/persistence/serialize', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/persistence/serialize')>();
  return { ...actual, encodeWorld: vi.fn(actual.encodeWorld) };
});

const DB = 'epoch-saves';

/** Overwrite a slot's meta record in a raw transaction, bypassing SaveStore (simulates an old or damaged record). */
async function rawPutMeta(meta: Partial<SlotMeta>): Promise<void> {
  const db = await new Promise<IDBDatabase>((res, rej) => {
    const r = indexedDB.open(DB);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  await new Promise<void>((res, rej) => {
    const tx = db.transaction('meta', 'readwrite');
    tx.objectStore('meta').put(meta);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
  db.close();
}

function deleteDb(): Promise<void> {
  return new Promise((res, rej) => {
    const r = indexedDB.deleteDatabase(DB);
    r.onsuccess = () => res();
    r.onerror = () => rej(r.error);
  });
}

/** Overwrite a slot's data bytes in a raw transaction, bypassing SaveStore (simulates damage). */
async function rawPutData(slot: string, value: Uint8Array): Promise<void> {
  const db = await new Promise<IDBDatabase>((res, rej) => {
    const r = indexedDB.open(DB);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  await new Promise<void>((res, rej) => {
    const tx = db.transaction('data', 'readwrite');
    tx.objectStore('data').put(value, slot);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
  db.close();
}

describe('save store ACID guarantees', () => {
  beforeEach(async () => {
    await deleteDb();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('a failed save leaves the world\'s device history unchanged', async () => {
    const sim = makeSim('acid-a1', 48);
    const w = sim.w;
    const store = new SaveStore();
    await store.open();
    const origin = w.meta.origin;
    const devices = w.meta.devices;

    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
    await expect(store.save('s1', w)).rejects.toThrow();

    expect(w.meta.devices).toEqual(devices);
    expect(w.meta.origin).toEqual(origin);
    expect((await store.list()).find((m) => m.slot === 's1')).toBeUndefined();
  });

  it('the summary counts nations the way the HUD does: a people with no settlement is a tribe, not a nation', async () => {
    const sim = makeSim('acid-nations', 48);
    sim.runYears(5);
    const settled = [...sim.w.civs.values()].find((c) => c.alive && c.settlements.length > 0)!;
    const wanderer = [...sim.w.civs.values()].find((c) => c !== settled)!;
    wanderer.alive = true;
    wanderer.settlements = []; // a band-only people: the HUD calls it a tribe
    const store = new SaveStore();
    await store.open();
    const meta = await store.save('s1', sim.w);
    expect(meta.civs).toBe(countPeoples(sim.w).nations);
    expect(meta.civs).toBeLessThan([...sim.w.civs.values()].filter((c) => c.alive).length);
  });

  it('summary matches the bytes when the world ticks during save', async () => {
    const sim = makeSim('acid-c1', 48);
    sim.runYears(20);
    const store = new SaveStore();
    await store.open();

    // save() encodes and summarises synchronously, then awaits the frame; the world ticks in that gap.
    const pending = store.save('s1', sim.w);
    sim.runYears(1);
    const meta = await pending;

    const loaded = await store.load('s1');
    expect(meta.year).toBe(loaded.meta.startYear + Math.floor(loaded.tick / 120));
    const pop = [...loaded.civs.values()].filter((c) => c.alive).reduce((a, c) => a + c.population, 0);
    expect(meta.population).toBe(Math.round(pop));
  });

  it('a meta write that fails after the data write leaves neither record and restores the stamp', async () => {
    const sim = makeSim('acid-a1-abort', 48);
    const w = sim.w;
    const store = new SaveStore();
    await store.open();
    const origin = w.meta.origin;
    const devices = w.meta.devices;
    const realPut = IDBObjectStore.prototype.put;
    let puts = 0;
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore['put']>) {
      if (++puts === 2) throw new DOMException('Quota exceeded', 'QuotaExceededError'); // 1st put: data, 2nd: meta
      return realPut.apply(this, args);
    });
    await expect(store.save('s1', w)).rejects.toThrow();

    expect(puts).toBe(2); // the data put was issued before the meta put failed
    expect(w.meta.devices).toEqual(devices);
    expect(w.meta.origin).toEqual(origin);
    expect((await store.list()).find((m) => m.slot === 's1')).toBeUndefined();
    await expect(store.load('s1')).rejects.toThrow('Save slot is empty');
  });

  it('a size mismatch fails to load', async () => {
    const sim = makeSim('acid-c2', 48);
    const store = new SaveStore();
    await store.open();
    await store.save('s1', sim.w);

    await rawPutData('s1', new Uint8Array(3));
    await expect(store.load('s1')).rejects.toThrow('This save is damaged (size mismatch)');
  });

  it('a damaged autosave names the other autosave', async () => {
    const store = new SaveStore();
    await store.open();
    await store.autosave(makeSim('acid-i1-a', 48).w);
    const second = await store.autosave(makeSim('acid-i1-b', 48).w);
    expect(second.slot).toBe('auto-b');

    await rawPutData('auto-a', new Uint8Array(3));
    const err = await store.load('auto-a').catch((e: Error) => e);
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toContain('auto-b');
    expect((err as Error).message).toContain(`year ${(await store.list()).find((m) => m.slot === 'auto-b')!.year}`);
  });

  it('an encode that throws in save leaves the device history unchanged and rejects with a SaveError', async () => {
    const w = makeSim('acid-a1-encode', 48).w;
    const store = new SaveStore();
    await store.open();
    const origin = w.meta.origin;
    const devices = w.meta.devices;
    vi.mocked(encodeWorld).mockImplementationOnce(() => { throw new Error('encode boom'); });

    const err = await store.save('s1', w).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SaveError);
    expect((err as Error).message).toContain('encode boom');
    expect(w.meta.devices).toEqual(devices);
    expect(w.meta.origin).toEqual(origin);
  });

  it('an encode that throws in autosave leaves the device history unchanged and rejects with a SaveError', async () => {
    const w = makeSim('acid-a1-encode-auto', 48).w;
    const store = new SaveStore();
    await store.open();
    const origin = w.meta.origin;
    const devices = w.meta.devices;
    vi.mocked(encodeWorld).mockImplementationOnce(() => { throw new Error('encode boom'); });

    const err = await store.autosave(w).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SaveError);
    expect(w.meta.devices).toEqual(devices);
    expect(w.meta.origin).toEqual(origin);
  });

  it('a failing put inside the autosave slot handler reports the real error, not the abort message', async () => {
    const store = new SaveStore();
    await store.open();
    await store.autosave(makeSim('acid-i1-handler-a', 48).w); // one record already exists, so the handler runs
    const realPut = IDBObjectStore.prototype.put;
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args: Parameters<IDBObjectStore['put']>) {
      if (this.name === 'data') throw new DOMException('Quota exceeded', 'QuotaExceededError');
      return realPut.apply(this, args);
    });
    const err = await store.autosave(makeSim('acid-i1-handler-b', 48).w).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(SaveError);
    expect((err as Error).message).toContain('Quota exceeded');
    expect((err as Error).message).not.toContain('storage full?');
  });

  it('removing a save opens a strict-durability transaction', async () => {
    const store = new SaveStore();
    await store.open();
    await store.save('s1', makeSim('acid-d1-remove', 48).w);
    const spy = vi.spyOn(IDBDatabase.prototype, 'transaction');
    await store.remove('s1');
    expect(spy).toHaveBeenCalledWith(['meta', 'data'], 'readwrite', { durability: 'strict' });
  });

  it('a meta record without a byte count still loads', async () => {
    const store = new SaveStore();
    await store.open();
    await store.save('s1', makeSim('acid-c2-nobytes', 48).w);
    const meta = (await store.list()).find((m) => m.slot === 's1')!;
    const noBytes: Partial<SlotMeta> = { ...meta };
    delete noBytes.bytes;
    await rawPutMeta(noBytes);
    await expect(store.load('s1')).resolves.toBeDefined();
  });

  it('two tabs autosaving at once use both slots', async () => {
    const s1 = new SaveStore();
    const s2 = new SaveStore();
    await s1.open();
    await s2.open();
    const [m1, m2] = await Promise.all([
      s1.autosave(makeSim('acid-tab-1', 48).w),
      s2.autosave(makeSim('acid-tab-2', 48).w),
    ]);
    expect(new Set([m1.slot, m2.slot])).toEqual(new Set(['auto-a', 'auto-b']));
    const metas = await s1.list();
    const a = metas.find((m) => m.slot === 'auto-a')!;
    const b = metas.find((m) => m.slot === 'auto-b')!;
    expect(a.seed).not.toBe(b.seed);
  });

  it('saves open a strict-durability transaction', async () => {
    const store = new SaveStore();
    await store.open();
    const spy = vi.spyOn(IDBDatabase.prototype, 'transaction');
    await store.save('s1', makeSim('acid-d1', 48).w);
    expect(spy).toHaveBeenCalledWith(['meta', 'data'], 'readwrite', { durability: 'strict' });
  });

  it('a slot saved by the old code path loads', async () => {
    const sim = makeSim('acid-old', 48);
    const bytes = await packWorld(sim.w);
    const meta: SlotMeta = {
      slot: 'old',
      name: sim.w.meta.name,
      year: sim.w.meta.startYear,
      seed: sim.w.meta.seed,
      savedAt: Date.now(),
      engineVersion: ENGINE_VERSION,
      saveVersion: SAVE_VERSION,
      bytes: bytes.length,
    };
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => {
        if (!r.result.objectStoreNames.contains('meta')) r.result.createObjectStore('meta', { keyPath: 'slot' });
        if (!r.result.objectStoreNames.contains('data')) r.result.createObjectStore('data');
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    await new Promise<void>((res, rej) => {
      const tx = db.transaction(['meta', 'data'], 'readwrite');
      tx.objectStore('meta').put(meta);
      tx.objectStore('data').put(bytes, 'old');
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
    db.close();

    const store = new SaveStore();
    await store.open();
    await expect(store.load('old')).resolves.toBeDefined();
  });

  it('encoding a world is identical before and after a save', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000); // holds with a fixed clock only: the device stamp time changes on every real save
    const sim = makeSim('acid-enc', 48);
    sim.w.meta.createdAt = 0;
    const store = new SaveStore();
    await store.open();
    await store.save('s1', sim.w);
    const before = encodeWorld(sim.w);
    await store.save('s1', sim.w);
    const after = encodeWorld(sim.w);
    expect(after).toEqual(before);
  });

  it('persist is asked once on the first manual save', async () => {
    const persist = vi.fn(async () => true);
    vi.stubGlobal('navigator', { storage: { persisted: async () => false, persist } });
    const store = new SaveStore();
    await store.open();
    await store.requestPersistence();
    await store.requestPersistence();
    expect(persist).toHaveBeenCalledTimes(1);
    expect(store.persisted).toBe(true);
  });

  it('autosave never asks for persistence', async () => {
    const persist = vi.fn(async () => true);
    vi.stubGlobal('navigator', { storage: { persisted: async () => false, persist } });
    const store = new SaveStore();
    await store.open();
    await store.autosave(makeSim('acid-p-auto', 48).w);
    expect(persist).not.toHaveBeenCalled();
  });

  it('persist rejection does not fail the save', async () => {
    vi.stubGlobal('navigator', { storage: { persisted: async () => false, persist: async () => { throw new Error('denied'); } } });
    const store = new SaveStore();
    await store.open();
    await expect(store.requestPersistence()).resolves.toBe(false);
    expect(store.persisted).toBe(false);
  });

  it('a throwing persisted() probe is unknown (null), and does not ask', async () => {
    const persist = vi.fn(async () => true);
    vi.stubGlobal('navigator', { storage: { persisted: async () => { throw new Error('no probe'); }, persist } });
    const store = new SaveStore();
    await store.open();
    await expect(store.requestPersistence()).resolves.toBeNull();
    expect(store.persisted).toBeNull();
    expect(persist).not.toHaveBeenCalled();
  });

  it('storage line with no navigator.storage', async () => {
    vi.stubGlobal('navigator', {});
    const store = new SaveStore();
    await store.open();
    await expect(store.requestPersistence()).resolves.toBeNull();
    expect(store.persisted).toBeNull();
  });

  it('storageLine copy', () => {
    expect(storageLine(true)).toBe('Saves are kept until you delete them.');
    expect(storageLine(false)).toBe('The browser may clear saves when space is low. Export important worlds.');
    expect(storageLine(null)).toBe('This browser does not say whether saves are kept. Export important worlds.');
  });
});
