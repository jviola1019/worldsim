import { flagUrl, type FlagSpec } from '../rendering/flag';
import { Atlas } from '../rendering/atlas';
import { formatNumber } from '../core/math';
import type { Medium } from '../sim/types';

let atlas: Atlas | null = null;
export function getAtlas(): Atlas {
  if (!atlas) atlas = new Atlas();
  return atlas;
}

export function Icon({ id, size = 32, alt = '' }: { id: string; size?: number; alt?: string }) {
  const a = getAtlas();
  const url = a.iconUrl(a.has(id) ? id : 'ico.info', 4);
  return <img class="px" src={url} width={size} height={size} alt={alt} draggable={false} />;
}

/** The picture of a medium: the painted rock, the clay tablet, the scroll and quill, the press ... */
export const newsIcon = (m: Medium): string => (m === 'newspaper' ? 'ico.newspaper' : `ico.news_${m}`);

/** A sprite's first frames, played by CSS (four are a person's stride); still under Reduce motion. */
export function Walker({ id, scale = 3, frames = 4 }: { id: string; scale?: number; frames?: number }) {
  const s = getAtlas().get(id);
  if (!s) return null;
  const w = s.w * scale, h = s.h * scale;
  return <span class="walker" style={{ width: `${w}px`, height: `${h}px`, '--walk': `${-frames * w}px`, animationDuration: `${frames * 0.175}s`, animationTimingFunction: `steps(${frames})`, backgroundImage: `url(${s.canvas.toDataURL()})`, backgroundSize: `${w * s.frames}px ${h}px` }} />;
}

export function Sprite({ id, scale = 3, color }: { id: string; scale?: number; color?: string }) {
  const a = getAtlas();
  const s = a.get(id, color);
  if (!s) return null;
  const c = document.createElement('canvas');
  c.width = s.w * scale;
  c.height = s.h * scale;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(s.canvas, 0, 0, s.w, s.h, 0, 0, c.width, c.height);
  return <img class="px" src={c.toDataURL()} width={c.width} height={c.height} alt="" />;
}

/** A row of a few exclusive choices, all visible. */
export function Seg<T extends string | number>({ label, value, of, onPick }: { label: string; value: T; of: [T, string][]; onPick: (v: T) => void }) {
  const id = `opt-${label.toLowerCase()}`;
  return (
    <div class="opt">
      <span id={id}>{label}</span>
      <div class="steps" role="group" aria-labelledby={id}>
        {of.map(([v, name]) => <button key={v} aria-pressed={v === value} onClick={() => onPick(v)}>{name}</button>)}
      </div>
    </div>
  );
}

export function Switch({ label, on, set }: { label: string; on: boolean; set: (on: boolean) => void }) {
  return (
    <label class="opt switch">
      {label}
      <input type="checkbox" role="switch" checked={on} onChange={(e) => set((e.target as HTMLInputElement).checked)} />
    </label>
  );
}

export const fmt = (n: number, d = 1) => formatNumber(n, d);
export const pct = (x: number) => `${Math.round(x * 100)}%`;

export function Kv({ rows }: { rows: [string, string | number | preact.JSX.Element][] }) {
  return (
    <dl class="kv">
      {rows.map(([k, v]) => [<dt key={k + 'k'}>{k}</dt>, <dd key={k + 'v'}>{v}</dd>])}
    </dl>
  );
}

/** A 0..1 meter. Round 10: `label` is required, so every meter has an accessible name (WCAG 4.1.2). */
export function Bar({ value, color, label }: { value: number; color?: string; label: string }) {
  return (
    <div class="bar" role="meter" aria-label={label} aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100} aria-valuetext={`${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`}>
      <i style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: color }} />
    </div>
  );
}

/** Pixel flag of a civilization (generated from its emblem). */
export function Flag({ civ, size = 24 }: { civ: FlagSpec | undefined; size?: number }) {
  if (!civ) return null;
  return <img class="flag" src={flagUrl(civ)} width={size * 1.5} height={size} alt="" style={{ imageRendering: 'pixelated' }} />;
}
