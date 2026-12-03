import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { transferSettlement, transferHook } from '../../src/civilizations/settlement';

// Quiet transfers log no event, so the audit reads each transfer's cause through this hook.
describe('transfer hook', () => {
  it('reports the settlement and cause of each transfer, quiet or not (read by scripts/condition-audit.ts)', () => {
    const sim = makeSim('transfer-hook', 96);
    sim.runYears(60);
    const s = [...sim.w.settlements.values()].find((x) => x.civId && sim.w.civs.get(x.civId)?.alive)!;
    const to = [...sim.w.civs.values()].find((c) => c.alive && c.id !== s.civId)!;
    const seen: [number, string][] = [];
    transferHook.onTransfer = (sid, cause) => seen.push([sid, cause]);
    try {
      transferSettlement(sim, s, to, 'Seized by test', true);
    } finally {
      transferHook.onTransfer = null;
    }
    expect(seen).toEqual([[s.id, 'Seized by test']]);
  });
});
