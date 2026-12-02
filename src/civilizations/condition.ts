/** Building condition: which tiles carry a condition value (TileMap.cond), shared by the save migration and urban code. */
import { B } from './buildingTypes';
import { BLDF, type TileMap } from '../world/tilemap';

/** True for an anchor tile holding a standing building (not ruins, a crater, a construction site or empty). */
export function hasCondition(m: TileMap, i: number): boolean {
  if (m.bldFlags[i] & BLDF.PART) return false;
  const t = m.bld[i];
  return t !== B.NONE && t !== B.RUINS && t !== B.CRATER && t !== B.CONSTRUCTION;
}
