import { makeSim } from '../../../../../tests/helpers';
import { presetByKey } from '../../../../../src/config/laws';
import { spawnBand } from '../../../../../src/population/bands';
import { BALANCE } from '../../../../../src/config/balance';
function meet(seed: string): number {
  const sim = makeSim(seed, 64, (c) => presetByKey('realistic')!.apply(c));
  const m = sim.w.map; let p: number[] | null = null;
  for (let y = 10; y < m.h - 10 && !p; y++) for (let x = 6; x + 16 < m.w - 6 && !p; x++) { let ok = true; for (let k = 0; k <= 16 && ok; k++) ok = !m.isWater(m.idx(x + k, y)) && !m.owner[m.idx(x + k, y)]; if (ok) p = [x, y, x + 16]; }
  const a = spawnBand(sim, p![0], p![1], 'human', 5, undefined, true)!, b = spawnBand(sim, p![2], p![1], 'human', 5, undefined, true)!;
  const fa = a.members.slice(), fb = b.members.slice();
  for (let yr = 1; yr <= 40; yr++) { sim.runYears(1); if (fa.some((id) => sim.w.persons.get(id)?.bandId === b.id) || fb.some((id) => sim.w.persons.get(id)?.bandId === a.id)) return yr; }
  return -1;
}
const seeds = Array.from({ length: 12 }, (_, i) => `meet-${i + 1}`);
for (const pull of [10, 0]) { (BALANCE as any).bandSeekPull = pull; console.log('pull', pull, seeds.map(meet).join(' ')); }
