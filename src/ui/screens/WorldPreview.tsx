/**
 * The picture on top of the New World screen: the real map of the world you will get. A new map rolls in from the
 * right while the old one rolls out (Reduce motion: it simply changes). The newest choice wins: an older map that is
 * still being made is stopped.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { WorldConfig } from '../../config/laws';
import { drawPreview } from '../../rendering/preview';
import { generateMap, mapKey, type MadeMap } from '../worldFactory';

const ROLL_MS = 450;

/** The map of `cfg`, remade a moment after the geography changes; the last one stays until the next is ready. */
export function useWorldMap(cfg: WorldConfig): { map: MadeMap | undefined; busy: boolean } {
  const [map, setMap] = useState<MadeMap>();
  const key = mapKey(cfg);
  useEffect(() => {
    if (map?.key === key) return;
    const stop = new AbortController();
    const wait = setTimeout(() => {
      generateMap(cfg, stop.signal).then((m) => !stop.signal.aborted && setMap(m), () => {}); // stopped: a newer map is on its way
    }, map ? 150 : 0);
    return () => { clearTimeout(wait); stop.abort(); };
  }, [key]);
  return { map, busy: map?.key !== key };
}

export function WorldPreview({ map, busy, name, onRoll }: { map: MadeMap | undefined; busy: boolean; name: string; onRoll: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!map || !box.current) return;
    const old = [...box.current.children], next = drawPreview(map.gen.map);
    next.dataset.map = map.key;
    const still = document.documentElement.classList.contains('reduce-motion');
    if (old.length && !still) next.className = 'roll-in';
    old.forEach((c) => (still ? c.remove() : (c.className = 'roll-out')));
    box.current.append(next);
    const t = setTimeout(() => old.forEach((c) => c.remove()), ROLL_MS);
    return () => { clearTimeout(t); old.forEach((c) => c.remove()); };
  }, [map]);
  return (
    <section class="world-pic" aria-busy={busy} data-testid="world-pic">
      <div ref={box} class="world-map" role="img" aria-label={`Map of ${name}`} />
      <p class="world-name">{name}</p>
      <button class="btn roll" onClick={onRoll}><span class="roll-mark" aria-hidden="true">↻</span> Roll a new world</button>
      <p class="sr-only" role="status">{busy ? '' : `${name} is ready`}</p>
    </section>
  );
}
