import { it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { makeSim } from '../helpers';
import { BALANCE } from '../../src/config/balance';
import { encodeWorld, decodeWorld } from '../../src/persistence/serialize';
import { Simulation } from '../../src/sim/simulation';
import { TECHS } from '../../src/technology/techData';
import { researchYearly } from '../../src/technology/research';
import type { Civ } from '../../src/sim/types';

// Task 7 fix round 1 probe (temporary, copied to docs/data/round11/condition/task7/ and removed from the tree).
const clone = (s: Simulation) => { s.syncRng(); return new Simulation(decodeWorld(encodeWorld(s.w))); }; // as causal2.test.ts

it('PROBE causal2 #10 third test, no-contacts arm: which skip set the subtraction uses', () => {
  const base = makeSim('int-tech-5', 96, (c) => { c.settings.startEra = 4; });
  base.runYears(40);
  const civs = [...base.w.civs.values()].filter((c) => c.alive);
  const learnable = (c: Civ) => TECHS.filter((t) => !c.techs[t.id]?.known && c.knownCivs.some((o) => base.w.civs.get(o)?.techs[t.id]?.known && (base.w.civs.get(o)!.techs[t.id].adoption ?? 0) >= 0.5));
  const target = civs.filter((c) => c.knownCivs.length > 0).sort((a, b) => learnable(b).length - learnable(a).length)[0];
  const ids = learnable(target).map((t) => t.id).filter((id) => id !== target.researchTarget);
  // arm A first, as in the test (it runs before arm B and may share state with it)
  const A = clone(base);
  const ca = A.w.civs.get(target.id)!;
  const keepSerA = BALANCE.serendipity;
  try { BALANCE.serendipity = 0; researchYearly(A, ca); } finally { BALANCE.serendipity = keepSerA; }
  const B = clone(base);
  const cb = B.w.civs.get(target.id)!;
  cb.knownCivs = [];
  const preB = cb.researchTarget;
  const snapB = Object.fromEntries(ids.map((id) => [id, cb.techs[id]?.progress ?? 0]));
  const keepSer = BALANCE.serendipity;
  try { BALANCE.serendipity = 0; researchYearly(B, cb); } finally { BALANCE.serendipity = keepSer; }
  const postB = cb.researchTarget;
  const skipB = new Set([preB, postB]);
  const pb0 = ids.reduce((a, id) => a + (skipB.has(id) ? 0 : snapB[id]), 0);
  const progressAll = ids.reduce((a, id) => a + (cb.techs[id]?.progress ?? 0), 0);
  const progressSkip = ids.reduce((a, id) => a + (skipB.has(id) ? 0 : cb.techs[id]?.progress ?? 0), 0);
  const perTech = ids.map((id) => `${id}: start ${snapB[id].toFixed(2)} end ${(cb.techs[id]?.progress ?? 0).toFixed(2)}${skipB.has(id) ? ' (skipped by the arm)' : ''}`);
  writeFileSync(
    'C:/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/t8-causal-probe-out.txt',
    [
      `researchRate ${cb.researchRate.toFixed(4)}`,
      `preTarget ${preB} postTarget ${postB}`,
      `test expression (progress(cb, new Set()) - pb0): ${(progressAll - pb0).toFixed(4)}`,
      `matched skip set (progress(cb, skipB) - pb0): ${(progressSkip - pb0).toFixed(4)}`,
      ...perTech,
      '',
    ].join('\n'),
  );
});
