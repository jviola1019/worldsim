/**
 * Task 8 Part C pre-review fix: what holds seal numbers, and how the seal:fish ratio compares with the land predators'
 * ratio to their prey. For each wild-audit world (Realistic, natural wildlife, no people) at the given years:
 * - seals: total, herds, the mean herd as a share of its capacity (herdCapacity), and the share of their monthly need
 *   that the fish in reach could give them (sum of preyShare over need, capped at 1);
 * - fish: total;
 * - land: predators and prey (herbivores that are not birds) by head and by biomass (count x meat);
 * - herds: land, sea, total, against the cap.
 *
 *   npx tsx docs/data/round10/t8c-probes/balance.ts [worlds=2] [years=100] [size=128] [from=0]
 */
import { defaultConfig, PRESETS } from '../../../../src/config/laws';
import { createSimulation } from '../../../../src/sim/bootstrap';
import { herdCapacity, herdsNear, preyShare, huntNeed, hunts } from '../../../../src/ecology/ecology';
import { SPECIES_BY_KEY } from '../../../../src/ecology/species';
import { BALANCE } from '../../../../src/config/balance';
const worlds = Number(process.argv[2] ?? 2), years = Number(process.argv[3] ?? 100), size = Number(process.argv[4] ?? 128), from = Number(process.argv[5] ?? 0);
for (let k = from; k < from + worlds; k++) {
  const c = defaultConfig(); PRESETS.find((p) => p.key === 'realistic')!.apply(c);
  c.gen.seed = `wild-${k}`; c.gen.width = size; c.gen.height = size;
  const sim = createSimulation(c);
  let y = 0;
  for (const cp of [0, 25, 50, years]) {
    sim.runYears(cp - y); y = cp;
    const hs = [...sim.w.herds.values()];
    const seals = hs.filter((h) => h.species === 'seal');
    const seal = SPECIES_BY_KEY.seal;
    let fill = 0, fed = 0;
    for (const h of seals) {
      fill += h.count / herdCapacity(sim, h, seal);
      let got = 0;
      for (const p of herdsNear(sim, h.x, h.y, BALANCE.huntReach)) if (p !== h && hunts(seal, SPECIES_BY_KEY[p.species])) got += preyShare(sim, p, h);
      fed += Math.min(1, got / huntNeed(h, seal));
    }
    const sum = (f: (h: (typeof hs)[number]) => boolean, w = (_: string) => 1) => hs.filter(f).reduce((t, h) => t + h.count * w(h.species), 0);
    const meat = (key: string) => SPECIES_BY_KEY[key].meat;
    const landPred = (h: (typeof hs)[number]) => SPECIES_BY_KEY[h.species].diet === 'predator' && !SPECIES_BY_KEY[h.species].aquatic;
    const landPrey = (h: (typeof hs)[number]) => SPECIES_BY_KEY[h.species].diet === 'herbivore' && !SPECIES_BY_KEY[h.species].aquatic && !SPECIES_BY_KEY[h.species].flying;
    const sealN = sum((h) => h.species === 'seal'), fishN = sum((h) => h.species === 'fish');
    const lpN = sum(landPred), lqN = sum(landPrey), lpB = sum(landPred, meat), lqB = sum(landPrey, meat);
    const sea = hs.filter((h) => SPECIES_BY_KEY[h.species].aquatic).length;
    console.log(`wild-${k} y${cp}: seals ${Math.round(sealN)} in ${seals.length} herds (mean ${(fill / Math.max(1, seals.length) * 100).toFixed(0)}% of herd capacity, fish in reach could feed ${(fed / Math.max(1, seals.length) * 100).toFixed(0)}% of need) · fish ${Math.round(fishN)} · seals per fish by head ${(sealN / fishN * 100).toFixed(2)}% · land predators per prey by head ${(lpN / lqN * 100).toFixed(2)}%, by biomass ${(lpB / lqB * 100).toFixed(2)}% · herds land ${hs.length - sea} sea ${sea} total ${hs.length} (cap ${Math.floor(sim.w.map.n / 30)})`);
  }
}
