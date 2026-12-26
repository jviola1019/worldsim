/**
 * Sprite registry: merges every sheet into one id -> SpriteDef map.
 * Sheets live in separate files so they can be authored independently. People are not here: they are drawn from
 * parts on first use (people.ts).
 */
import type { SpriteSheet } from './types';
import { terrainSpritePalette } from '../painters/terrain';
import { TERRAIN_SPRITES } from './terrain';
import { VEGETATION_SPRITES } from './vegetation';
import { NATURE_SPRITES } from './nature';
import { DRESSING_SPRITES } from './dressing';
import { ANIMAL_SPRITES } from './animals';
import { VEHICLE_SPRITES } from './vehicles';
import { EFFECT_SPRITES } from './effects';
import { BUILDING_SPRITES } from './buildings';
import { CIVIC_BUILDING_SPRITES } from './buildings_civic';
import { ICON_SPRITES } from './icons';
import { BUILDING_VENUE_SPRITES } from './buildings_venues';
import { HOUSING_VARIANT_SPRITES } from './buildings_housing';
import { ERA_VEHICLE_SPRITES } from './vehicles_era';
import { CITY_LOT_SPRITES } from './city_lots';
import { CLOSE_HOUSING_SPRITES } from './close_housing';
import { FUTURE_LOT_SPRITES, FUTURE_MAP_SPRITES } from './future';
import { CLOSE_CIVIC_SPRITES } from './close_civic';
import { CLOSE_INDUSTRY_SPRITES } from './close_industry';
import { CLOSE_GROUND_SPRITES } from './close_ground';

/** Every sheet, in registration order (also used by tests to detect duplicate ids). */
export const SPRITE_SHEETS: Readonly<Record<string, SpriteSheet>> = {
  terrain: TERRAIN_SPRITES,
  vegetation: VEGETATION_SPRITES,
  nature: NATURE_SPRITES,
  dressing: DRESSING_SPRITES,
  animals: ANIMAL_SPRITES,
  vehicles: VEHICLE_SPRITES,
  vehiclesEra: ERA_VEHICLE_SPRITES,
  effects: EFFECT_SPRITES,
  buildings: BUILDING_SPRITES,
  housing: HOUSING_VARIANT_SPRITES,
  civic: CIVIC_BUILDING_SPRITES,
  venues: BUILDING_VENUE_SPRITES,
  icons: ICON_SPRITES,
  cityLots: CITY_LOT_SPRITES,
  closeHousing: CLOSE_HOUSING_SPRITES,
  futureLots: FUTURE_LOT_SPRITES,
  futureMap: FUTURE_MAP_SPRITES,
  closeCivic: CLOSE_CIVIC_SPRITES,
  closeIndustry: CLOSE_INDUSTRY_SPRITES,
  closeGround: CLOSE_GROUND_SPRITES,
};

export const ALL_SPRITES: SpriteSheet = Object.assign({}, ...Object.values(SPRITE_SHEETS)) as SpriteSheet;

// Task 8: the 8-px terrain sprites take their terrain's ramp (painters/terrain.ts midLetterColours). Only ter.* sprites are
// overridden, so buildings, units and effects that share the same letters keep PALETTE.
for (const id of Object.keys(ALL_SPRITES)) {
  if (id.startsWith('ter.')) ALL_SPRITES[id] = { ...ALL_SPRITES[id], palette: terrainSpritePalette(id, ALL_SPRITES[id].frames) };
}
