import { it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { makeSim } from '../helpers';
import { BALANCE } from '../../src/config/balance';
import { encodeWorld, decodeWorld } from '../../src/persistence/serialize';
import { Simulation } from '../../src/sim/simulation';
import { TECHS } from '../../src/technology/techData';
import { researchYearly } from '../../src/technology/research';
import type { Civ } from '../../src/sim/types';

const clone = (sim: Simulation) => new Simulation(decodeWorld(encodeWorld(sim.w)));

it('PROBE no-contact arm: which techs move', () => {
  const base = makeSim('int-tech-5', 96, (c) => { c.settings.startEra = 4; });
  base.runYears(40);
  const civs = [...base.w.civs.values()].filter((c) => c.alive);
  const learnable = (c: Civ) => TECHS.filter((t) => !c.techs[t.id]?.known && c.knownCivs.some((o) => base.w.civs.get(o)?.techs[t.id]?.known && (base.w.civs.get(o)!.techs[t.id].adoption ?? 0) >= 0.5));
  const target = civs.filter((c) => c.knownCivs.length > 0).sort((a, b) => learnable(b).length - learnable(a).length)[0];
  const ids = learnable(target).map((t) => t.id).filter((id) => id !== target.researchTarget);
  const A = clone(base);
  const ca = A.w.civs.get(target.id)!;
  const keepSer0 = BALANCE.serendipity;
  try { BALANCE.serendipity = 0; researchYearly(A, ca); } finally { BALANCE.serendipity = keepSer0; }
  const B = clone(base);
  const cb = B.w.civs.get(target.id)!;
  cb.knownCivs = [];
  const snap = new Map(Object.entries(cb.techs).map(([k, v]) => [k, (v as any).progress ?? 0]));
  const pre = cb.researchTarget;
  const keepSer = BALANCE.serendipity;
  try { BALANCE.serendipity = 0; researchYearly(B, cb); } finally { BALANCE.serendipity = keepSer; }
  const moved: string[] = [];
  for (const [k, v] of Object.entries(cb.techs)) {
    const d = ((v as any).progress ?? 0) - (snap.get(k) ?? 0);
    if (Math.abs(d) > 1e-9) moved.push(`${k}:${d.toFixed(2)}${k === pre ? '(pre)' : ''}${k === cb.researchTarget ? '(post)' : ''}${ids.includes(k) ? '[learnable]' : ''}`);
  }
  writeFileSync('C:/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/t7-probe-out.txt', `PROBE rate ${cb.researchRate.toFixed(2)} pre ${pre} post ${cb.researchTarget} moved ${moved.join(' ')}
`);
});
