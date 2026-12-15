/**
 * Ruling A (art sub-project 2, Task 3): under a food deficit the seven new building types rank below every farm
 * candidate, as repairs already do (R-C1). Their wants keep the brief's formulas; only their rank is capped.
 */
import { describe, it, expect } from 'vitest';
import { rankCandidates } from '../../src/civilizations/urban';
import { B } from '../../src/civilizations/buildingTypes';

type C = { type: number; score: number; repair?: boolean };
const idx = (list: C[], type: number) => list.findIndex((c) => c.type === type);
const NEW = [B.FIRE_STATION, B.POLICE_STATION, B.LIGHTHOUSE, B.GUILD_HALL, B.STOCK_EXCHANGE, B.MINT, B.PLAZA];

describe('rankCandidates: the food floor for the new building types', () => {
  it('while hungry, every new type ranks below every farm, even with a higher score', () => {
    const cands: C[] = [
      { type: B.POLICE_STATION, score: 4.5 },
      { type: B.PLAZA, score: 2 },
      { type: B.GUILD_HALL, score: 2.5 },
      { type: B.STOCK_EXCHANGE, score: 1.5 },
      { type: B.MINT, score: 1.5 },
      { type: B.FIRE_STATION, score: 3 },
      { type: B.LIGHTHOUSE, score: 1.2 },
      { type: B.FARM, score: 1.2 },
      { type: B.FARM, score: 1.6 },
    ];
    const ranked = rankCandidates(cands, true);
    const farmPositions = ranked.map((c, i) => (c.type === B.FARM ? i : -1)).filter((i) => i >= 0);
    const lastFarm = Math.max(...farmPositions);
    for (const t of NEW) if (idx(ranked, t) >= 0) expect(idx(ranked, t), `type ${t}`).toBeGreaterThan(lastFarm);
  });

  it('while hungry, a farm is tried before the police station, plaza, guild hall, exchange and mint', () => {
    const cands: C[] = [
      { type: B.POLICE_STATION, score: 4.5 },
      { type: B.PLAZA, score: 2 },
      { type: B.GUILD_HALL, score: 2.5 },
      { type: B.STOCK_EXCHANGE, score: 1.5 },
      { type: B.MINT, score: 1.5 },
      { type: B.FARM, score: 1.1 },
    ];
    const ranked = rankCandidates(cands, true);
    expect(ranked[0].type).toBe(B.FARM);
    expect(ranked.slice(1).map((c) => c.type).sort((a, b) => a - b)).toEqual([B.POLICE_STATION, B.PLAZA, B.GUILD_HALL, B.STOCK_EXCHANGE, B.MINT].sort((a, b) => a - b));
  });

  it('not hungry, the new types keep their score order (the cap does not apply)', () => {
    const cands: C[] = [{ type: B.FARM, score: 1.2 }, { type: B.POLICE_STATION, score: 4.5 }];
    expect(rankCandidates(cands, false)[0].type).toBe(B.POLICE_STATION);
  });

  it('hungry with no farm candidate, the new types keep their score order', () => {
    const cands: C[] = [{ type: B.PLAZA, score: 2 }, { type: B.POLICE_STATION, score: 4.5 }];
    expect(rankCandidates(cands, true)[0].type).toBe(B.POLICE_STATION);
  });

  it('the repair rule is unchanged: a repair still ranks below every farm while hungry', () => {
    const cands: C[] = [{ type: B.HOUSE, score: 9, repair: true }, { type: B.FARM, score: 1.1 }];
    expect(rankCandidates(cands, true)[0].type).toBe(B.FARM);
  });

  it('does not mutate its input', () => {
    const cands: C[] = [{ type: B.POLICE_STATION, score: 4.5 }, { type: B.FARM, score: 1 }];
    const before = cands.map((c) => ({ ...c }));
    rankCandidates(cands, true);
    expect(cands).toEqual(before);
  });
});
