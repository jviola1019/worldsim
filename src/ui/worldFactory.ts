/** Create a simulation, generating geography in a Web Worker when available. */
import { normalizeReal } from '../powers/powerSet';
import type { WorldConfig } from '../config/laws';
import { clampStartEra } from '../config/laws';
import { TileMap } from '../world/tilemap';
import { generateWorld, type WorldGenResult } from '../world/worldgen';
import { createSimulation } from '../sim/bootstrap';
import type { Simulation } from '../sim/simulation';

/** The config the world is really made from: a copy, clamped, and without fiction in the real-world starts. */
export function readyConfig(input: WorldConfig): WorldConfig {
  const cfg = structuredClone(input);
  normalizeReal(cfg); // before the map is generated in the worker (fantasy and alien maps differ)
  cfg.settings.startEra = clampStartEra(cfg.settings.startEra);
  return cfg;
}

/** A map and the exact geography it was made from. */
export interface MadeMap { key: string; gen: WorldGenResult }
export const mapKey = (cfg: WorldConfig): string => JSON.stringify(readyConfig(cfg).gen);

function genInWorker(cfg: WorldConfig, stop?: AbortSignal): Promise<WorldGenResult> {
  return new Promise((resolve, reject) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL('../workers/worldgen.worker.ts', import.meta.url), { type: 'module' });
    } catch (e) {
      reject(e);
      return;
    }
    const timer = setTimeout(() => {
      worker.terminate();
      reject(new Error('worker timeout'));
    }, 30000);
    stop?.addEventListener('abort', () => {
      clearTimeout(timer);
      worker.terminate();
      reject(new Error('no longer needed'));
    });
    worker.onmessage = (e) => {
      clearTimeout(timer);
      worker.terminate();
      try {
        const { w, h, latSpan, arrays } = e.data;
        const map = new TileMap(w, h);
        for (const f of TileMap.FIELDS) (map as any)[f] = arrays[f];
        resolve({ map, latSpan });
      } catch (err) {
        reject(err); // never leave world creation hanging (the caller falls back to the main thread)
      }
    };
    worker.onmessageerror = () => {
      clearTimeout(timer);
      worker.terminate();
      reject(new Error('worker message could not be read'));
    };
    worker.onerror = (err) => {
      clearTimeout(timer);
      worker.terminate();
      reject(err);
    };
    worker.postMessage(cfg.gen);
  });
}

/** Make the map of a config. An aborted call rejects without falling back to the main thread. */
export async function generateMap(input: WorldConfig, stop?: AbortSignal): Promise<MadeMap> {
  const cfg = readyConfig(input), key = mapKey(input);
  try {
    return { key, gen: await genInWorker(cfg, stop) };
  } catch (e) {
    if (stop?.aborted) throw e;
    return { key, gen: generateWorld(cfg.gen) }; // fallback: main thread
  }
}

/** `made`: the map already on screen. It is used only when it is this very config's map; the world then owns it. */
export async function createWorldAsync(input: WorldConfig, made?: MadeMap): Promise<Simulation> {
  const map = made?.key === mapKey(input) ? made : await generateMap(input);
  return createSimulation(readyConfig(input), map.gen);
}
