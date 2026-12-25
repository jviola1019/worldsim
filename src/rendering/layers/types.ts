/**
 * Round 11 Foundations: the frame view every layer draws from, and the layer contract. The renderer builds one View per
 * frame; layers never read the renderer's fields. Read-only sim access is by the layer's own `sim` (see the boundary test).
 */
import type { Camera } from '../camera';
import type { Quality } from '../quality';
import type { HandColour } from '../art/hand';

/** Zoom tier by screen px per tile: far (overview), mid (sprites and people as dots), close (the city blocks and actors). */
export type Tier = 'far' | 'mid' | 'close';

export interface View {
  cam: Camera;
  tilePx: number;
  tier: Tier;
  /** The close cross-fade, 0..1, timed by tiers.ts stepFade (1 once the close tier is reached). */
  closeAlpha: number;
  vis: [number, number, number, number];
  dt: number;
  t: number;
  reduceMotion: boolean;
  /** Graphics quality (quality.ts): Low halves the ambient walkers, herds, vehicles and smoke. Rendering only. */
  quality: Quality;
  dpr: number;
  /** The god hand's colour (Settings; gold when absent). */
  handColour?: HandColour;
}

/** A layer draws into a target: a DrawSink for the sink layers, the raw 2D context for the rest (T defaults to the ctx). */
export interface Layer<T = CanvasRenderingContext2D> {
  draw(target: T, view: View): void;
  invalidate?(chunk: number): void;
}

/** A test hook on the canvas (the renderer's setData): written only when the value changes. */
export type DataSink = (key: string, value: string) => void;
