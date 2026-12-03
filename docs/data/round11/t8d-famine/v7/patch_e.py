import sys
root=sys.argv[1]
p=root+'/src/sim/bootstrap.ts'
s=open(p,encoding='utf8').read()
def rep(a,b,n=1):
    global s
    assert s.count(a)==n,(a[:60],s.count(a))
    s=s.replace(a,b)
rep("import { cohortTotal } from '../population/demography';",
    "import { cohortTotal, workforceFromCohorts } from '../population/demography';\nimport { BLDF } from '../world/tilemap';\nimport { markSitesDirty } from '../economy/production';")
rep("  fitNationToLand(sim, civ);\n  for (let k = 0; k < 6; k++) infrastructureYearly(sim, civ);",
    "  fitNationToLand(sim, civ);\n  capFarmsToLabour(sim, civ);\n  for (let k = 0; k < 6; k++) infrastructureYearly(sim, civ);")
rep("/**\n * Round 11 (famine v2, owner decision): a developed nation feeds",
"""/** v7 option E-post (probe, uncommitted): after the fit, remove farms a town's post-fit workforce cannot staff (farmLabor per tile). */
function capFarmsToLabour(sim: Sim, civ: Civ): void {
  const w = sim.w;
  const labourPerTile = BALANCE.farmLabor * Math.max(0.03, 1 - clamp(civ.caps.farmMechanization, 0, 0.97));
  let towns = 0, farmsOut = 0;
  for (const id of civ.settlements) {
    const s = w.settlements.get(id)!;
    if (s.mode !== 'cohort') continue;
    const wf = workforceFromCohorts(s.cohorts, civ.caps.industry >= 0.5 ? 0.05 : 0.45);
    const excess = getSites(sim, s).farms - Math.floor(wf / labourPerTile);
    if (excess <= 0) continue;
    const tiles: number[] = [];
    w.map.forRadius(s.x, s.y, Math.max(2, s.radius + 1), (i) => {
      if (w.map.settle[i] === s.id && w.map.bld[i] === B.FARM && !(w.map.bldFlags[i] & BLDF.PART)) tiles.push(i);
    });
    for (const t of tiles.slice(0, excess)) removeBuilding(sim, t);
    markSitesDirty(sim, s.id);
    towns++; farmsOut += Math.min(excess, tiles.length);
  }
  if (towns > 0) console.error(`FARMCAP civ=${civ.id} towns=${towns} farmsRemoved=${farmsOut}`);
}

/**
 * Round 11 (famine v2, owner decision): a developed nation feeds""")
open(p,'w',encoding='utf8').write(s)
print('ok',root)
