/** The painted disasters by effect kind: their painter, how far they reach and the moment that shows them best. */
import { storm, rain, blizzard, hurricane, tornado } from './weather';
import { flood, tsunami, drought, quake, warm, cool } from './ground';
import { impact, airburst, eruption, nuke, gamma, blast, pulse } from './blasts';
import { aurora } from './aurora';
import type { Painter } from './scene';

export interface DisasterArt {
  paint: Painter;
  /** How far the drawing reaches from the centre, in radii: to each side, up and down. */
  side: number;
  up: number;
  down: number;
  /** The progress shown under Reduce motion. */
  still: number;
  /** Stands above the ground: town names under it are hidden. */
  tall?: true;
  /** Lies still on the ground: one picture, with room for more and finer cells (layers/dry.ts draws it). */
  steady?: true;
  /** Hangs over the cold ends of the map instead of at a place. */
  bands?: true;
  /** When the screen flashes (progress), for a blast that comes after its rock is seen falling. */
  hit?: number;
}

export const DISASTER_ART: Readonly<Record<string, DisasterArt>> = {
  'dis.flood': { paint: flood, side: 1.5, up: 1.5, down: 1.5, still: 0.5 },
  'dis.tsunami': { paint: tsunami, side: 1.3, up: 1.3, down: 1.3, still: 0.45 },
  'dis.drought': { paint: drought, side: 1.2, up: 1.2, down: 1.2, still: 1, steady: true },
  'dis.quake': { paint: quake, side: 1.1, up: 0.9, down: 0.9, still: 0.5 },
  'dis.warm': { paint: warm, side: 1, up: 1, down: 1, still: 0.5 },
  'dis.cool': { paint: cool, side: 1, up: 1, down: 1, still: 0.5 },
  'dis.storm': { paint: storm, side: 1.3, up: 1.1, down: 1.1, still: 0.55, tall: true },
  'dis.rain': { paint: rain, side: 1.3, up: 1.1, down: 1.1, still: 0.55, tall: true },
  'dis.blizzard': { paint: blizzard, side: 1.3, up: 1.1, down: 1.1, still: 0.6, tall: true },
  'dis.hurricane': { paint: hurricane, side: 1.35, up: 1.35, down: 1.35, still: 0.5, tall: true },
  'dis.tornado': { paint: tornado, side: 1, up: 1, down: 1, still: 0.5, tall: true },
  'dis.impact': { paint: impact, side: 1.35, up: 1.75, down: 0.95, still: 0.34, tall: true, hit: 0.13 },
  'dis.airburst': { paint: airburst, side: 1.5, up: 2, down: 0.95, still: 0.3, tall: true, hit: 0.12 },
  'dis.eruption': { paint: eruption, side: 1.6, up: 2.15, down: 1.05, still: 0.6, tall: true },
  'dis.nuke': { paint: nuke, side: 1.25, up: 2.05, down: 0.95, still: 0.45, tall: true },
  'dis.blast': { paint: blast, side: 1.3, up: 1.6, down: 0.9, still: 0.35, tall: true },
  'dis.pulse': { paint: pulse, side: 1.15, up: 0.95, down: 0.95, still: 0.35 },
  'dis.gamma': { paint: gamma, side: 1, up: 1, down: 1, still: 0.15 },
  'dis.aurora': { paint: aurora(1), side: Infinity, up: 1, down: 0, still: 0.5, bands: true },
  'dis.superflare': { paint: aurora(1.6), side: Infinity, up: 1, down: 0, still: 0.5, bands: true },
};
