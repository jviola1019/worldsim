/**
 * Local-first save storage in IndexedDB.
 *
 * Two object stores: `meta` (small slot summaries with thumbnail, name, year,
 * seed, versions, timestamps) and `data` (packed world bytes). Writes are a
 * single transaction over both stores, so an interrupted write never leaves a
 * slot's metadata pointing at missing data. Autosave rotates between two
 * slots so a crash during autosave keeps the previous one intact. When
 * IndexedDB is unavailable (private browsing, quota 0) `available` is false
 * and the game still runs; export/import to files keeps working.
 */
import { countPeoples } from '../sim/peoples';
import type { WorldState } from '../sim/types';
import { encodeWorld, frameWorld, packWorld, unpackWorld, SaveError } from './serialize';
import { ENGINE_VERSION, SAVE_VERSION } from '../config/laws';
import { currentDevice, stampDevice } from './device';

export interface SlotMeta {
  slot: string;
  /** Round 9: the device this save was made on (absent for saves from before round 9). */
  deviceId?: string;
  deviceName?: string;
  /** The device the world started on (the oldest in its device history) and every device that saved it. */
  originId?: string;
  originName?: string;
  devicesSeen?: { id: string; name: string }[];
  name: string;
  year: number;
  seed: string;
  savedAt: number;
  engineVersion: string;
  saveVersion: number;
  bytes: number;
  thumbnail?: string;
  branchOf?: string;
  autosave?: boolean;
  population?: number;
  civs?: number;
}

const DB = 'epoch-saves';
const VERSION = 1;

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((res, rej) => {
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

export class SaveStore {
  private db: IDBDatabase | null = null;
  private asked = false;
  available = false;
  error = '';
  /** Whether the browser keeps saves under pressure; null when unknown or unsupported. */
  persisted: boolean | null = null;

  async open(): Promise<boolean> {
    try {
      if (typeof indexedDB === 'undefined') throw new Error('IndexedDB is not available in this browser');
      const open = indexedDB.open(DB, VERSION);
      open.onupgradeneeded = () => {
        const db = open.result;
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'slot' });
        if (!db.objectStoreNames.contains('data')) db.createObjectStore('data');
      };
      // never hang: a blocked upgrade (another tab) or a stalled store degrades to "unavailable"
      const db = await new Promise<IDBDatabase>((res, rej) => {
        const timer = setTimeout(() => rej(new Error('Browser storage did not respond')), 8000);
        open.onblocked = () => { clearTimeout(timer); rej(new Error('Storage is in use by another tab of this game')); };
        req(open).then((d) => { clearTimeout(timer); res(d); }, (e) => { clearTimeout(timer); rej(e); });
      });
      db.onversionchange = () => db.close(); // let a newer tab upgrade instead of blocking it
      this.db = db;
      this.available = true;
    } catch (e) {
      this.available = false;
      this.error = e instanceof Error ? e.message : String(e);
    }
    return this.available;
  }

  /** Ask the browser to keep saves (once per store, from a manual save only). Never throws. */
  async requestPersistence(): Promise<boolean | null> {
    const storage = globalThis.navigator?.storage;
    if (!storage?.persist) return (this.persisted = null);
    let kept: boolean;
    try {
      kept = await storage.persisted();
    } catch {
      return (this.persisted = null); // the probe failed: unknown, and nothing was asked
    }
    if (kept) return (this.persisted = true);
    if (!this.asked) {
      this.asked = true;
      try {
        this.persisted = await storage.persist();
      } catch {
        this.persisted = false; // denied or rejected
      }
    }
    return this.persisted;
  }

  async list(): Promise<SlotMeta[]> {
    if (!this.db) return [];
    const tx = this.db.transaction('meta', 'readonly');
    const all = (await req(tx.objectStore('meta').getAll())) as SlotMeta[];
    return all.sort((a, b) => b.savedAt - a.savedAt);
  }

  /**
   * Stamp the device, then encode and summarise the world at one instant, so the slot's summary always
   * describes its bytes (C1). `restore` undoes the stamp when the write fails (A1).
   */
  private snapshot(w: WorldState, slot: string, extra: Partial<SlotMeta>) {
    const { origin, devices } = w.meta;
    const restore = () => { w.meta.origin = origin; w.meta.devices = devices; };
    const device = currentDevice();
    stampDevice(w, device);
    let raw: Uint8Array;
    try {
      raw = encodeWorld(w);
    } catch (e) {
      restore(); // an encode that throws must not leave the stamp behind either (A1)
      throw saveFailure(e);
    }
    const alive = [...w.civs.values()].filter((c) => c.alive);
    const meta: SlotMeta = {
      slot,
      name: w.meta.name,
      year: w.meta.startYear + Math.floor(w.tick / 120),
      seed: w.meta.seed,
      savedAt: Date.now(),
      engineVersion: ENGINE_VERSION,
      saveVersion: SAVE_VERSION,
      bytes: 0, // filled in once the bytes are framed
      population: Math.round(alive.reduce((a, c) => a + c.population, 0)),
      civs: countPeoples(w).nations, // nations as the HUD counts them: a people with no settlement is a tribe
      branchOf: w.meta.branchOf?.name,
      deviceId: device.id,
      deviceName: device.name,
      originId: w.meta.origin?.id,
      originName: w.meta.origin?.name,
      devicesSeen: w.meta.devices?.map((d) => ({ id: d.id, name: d.name })),
      ...extra,
    };
    return { raw, meta, restore };
  }

  /**
   * One strict readwrite transaction over both stores. Any failure aborts all of it (never data without its entry).
   * `fail` aborts with the real cause, so the caller sees that error rather than the generic abort message.
   */
  private write(body: (tx: IDBTransaction, fail: (e: unknown) => void) => void): Promise<void> {
    if (!this.db) return Promise.reject(new SaveError('Saving is unavailable: ' + (this.error || 'storage not open')));
    const tx = this.db.transaction(['meta', 'data'], 'readwrite', { durability: 'strict' });
    return new Promise<void>((res, rej) => {
      let failure: SaveError | undefined;
      const fail = (e: unknown) => {
        failure ??= saveFailure(e);
        tx.abort();
      };
      tx.oncomplete = () => res();
      tx.onerror = () => rej(new SaveError('Save failed: ' + (tx.error?.message ?? 'storage error')));
      tx.onabort = () => rej(failure ?? new SaveError('Save aborted (storage full?)'));
      try {
        body(tx, fail);
      } catch (e) {
        fail(e);
      }
    });
  }

  async save(slot: string, w: WorldState, extra: Partial<SlotMeta> = {}): Promise<SlotMeta> {
    if (!this.db) throw new SaveError('Saving is unavailable: ' + (this.error || 'storage not open'));
    const s = this.snapshot(w, slot, extra);
    try {
      const bytes = await frameWorld(s.raw);
      s.meta.bytes = bytes.length;
      await this.write((tx) => {
        tx.objectStore('data').put(bytes, slot);
        tx.objectStore('meta').put(s.meta);
      });
    } catch (e) {
      s.restore();
      throw saveFailure(e);
    }
    return s.meta;
  }

  async load(slot: string): Promise<WorldState> {
    if (!this.db) throw new SaveError('Saving is unavailable');
    const other = slot === 'auto-a' ? 'auto-b' : slot === 'auto-b' ? 'auto-a' : undefined;
    const tx = this.db.transaction(['meta', 'data'], 'readonly');
    const [meta, stored, otherMeta] = (await Promise.all([
      req(tx.objectStore('meta').get(slot)),
      req(tx.objectStore('data').get(slot)),
      other ? req(tx.objectStore('meta').get(other)) : undefined,
    ])) as [SlotMeta | undefined, Uint8Array | ArrayBuffer | undefined, SlotMeta | undefined];
    if (!stored) throw new SaveError('Save slot is empty');
    const bytes = stored instanceof Uint8Array ? stored : new Uint8Array(stored);
    if (meta && typeof meta.bytes === 'number' && meta.bytes !== bytes.length) {
      const intact = otherMeta ? ` The other autosave (${other}, year ${otherMeta.year}) is intact.` : '';
      throw new SaveError('This save is damaged (size mismatch)' + intact);
    }
    return unpackWorld(bytes);
  }

  async remove(slot: string): Promise<void> {
    if (!this.db) return;
    const tx = this.db.transaction(['meta', 'data'], 'readwrite', { durability: 'strict' });
    tx.objectStore('meta').delete(slot);
    tx.objectStore('data').delete(slot);
    await new Promise<void>((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error ?? new SaveError('Delete failed'));
      tx.onabort = () => rej(tx.error ?? new SaveError('Delete aborted'));
    });
  }

  /** Autosave alternates between two slots so one good copy always survives. */
  async autosave(w: WorldState, thumbnail?: string): Promise<SlotMeta> {
    if (!this.db) throw new SaveError('Saving is unavailable: ' + (this.error || 'storage not open'));
    const s = this.snapshot(w, '', { autosave: true, thumbnail });
    try {
      const bytes = await frameWorld(s.raw); // awaited before the transaction opens: it would auto-commit otherwise
      s.meta.bytes = bytes.length;
      // the slot is chosen inside the transaction, so two tabs can never pick the same one (I1)
      await this.write((tx, fail) => {
        const metas = tx.objectStore('meta');
        const ra = metas.get('auto-a');
        const rb = metas.get('auto-b');
        rb.onsuccess = () => {
          try {
            const a = ra.result as SlotMeta | undefined;
            const b = rb.result as SlotMeta | undefined;
            s.meta.slot = !a ? 'auto-a' : !b ? 'auto-b' : a.savedAt < b.savedAt ? 'auto-a' : 'auto-b';
            tx.objectStore('data').put(bytes, s.meta.slot);
            metas.put(s.meta);
          } catch (e) {
            fail(e); // a throw in a request callback would otherwise surface as the generic abort
          }
        };
      });
    } catch (e) {
      s.restore();
      throw saveFailure(e);
    }
    return s.meta;
  }
}

function saveFailure(e: unknown): SaveError {
  return e instanceof SaveError ? e : new SaveError('Save failed: ' + (e instanceof Error ? e.message : String(e)));
}

export function storageLine(persisted: boolean | null): string {
  if (persisted === true) return 'Saves are kept until you delete them.';
  if (persisted === false) return 'The browser may clear saves when space is low. Export important worlds.';
  return 'This browser does not say whether saves are kept. Export important worlds.';
}

export async function exportBlob(w: WorldState): Promise<Blob> {
  stampDevice(w, currentDevice());
  return new Blob([(await packWorld(w)) as BlobPart], { type: 'application/octet-stream' });
}

export async function importBytes(bytes: Uint8Array): Promise<WorldState> {
  return unpackWorld(bytes);
}

/** Duplicate a world as an alternate timeline (same seed & state, new identity). */
export function branchMeta(w: WorldState, newName: string): void {
  w.meta.branchOf = { name: w.meta.name, year: w.meta.startYear + Math.floor(w.tick / 120), tick: w.tick };
  w.meta.name = newName;
}

/** Saves grouped for the load screen: worlds started on this device first, then by the device they came from. */
export function groupByDevice(slots: SlotMeta[], here: string): { title: string; here: boolean; slots: SlotMeta[] }[] {
  const groups = new Map<string, { title: string; here: boolean; slots: SlotMeta[] }>();
  for (const s of slots) {
    const origin = s.originId ?? here; // saves from before device labels were made in this browser
    const key = origin === here ? 'here' : origin;
    const g = groups.get(key) ?? { title: origin === here ? 'Started on this device' : `Started on ${s.originName ?? 'another device'}`, here: origin === here, slots: [] };
    g.slots.push(s);
    groups.set(key, g);
  }
  return [...groups.values()].sort((a, b) => Number(b.here) - Number(a.here) || a.title.localeCompare(b.title));
}
