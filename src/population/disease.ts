/**
 * Abstract public-health model.
 *
 * Pathogens EMERGE with a probability that rises with population density,
 * livestock contact (zoonosis) and poor sanitation; they SPREAD between
 * settlements along trade/road links, with migrants and with armies; within a
 * settlement they follow SIR dynamics (Kermack–McKendrick) with an effective
 * reproduction rate scaled by density, sanitation, medicine and quarantine
 * policy. Recovered people are immune for a while. No real pathogen biology is
 * modelled — parameters are abstract (r0, lethality, duration, immunity).
 */
import { mediaHealthPenalty } from '../media/media';
import { flow } from './ledger';
import { onEpidemicSurvived } from './development';
import type { Sim } from '../sim/context';
import type { Civ, Disease, Settlement } from '../sim/types';
import { BALANCE } from '../config/balance';
import { clamp, clamp01 } from '../core/math';
import { removePeople } from './demography';
import { logEvent } from '../history/events';
import { makeName } from '../culture/language';
import { phonOfCulture } from './persons';
import { B } from '../civilizations/buildingTypes';
import { addPressure } from '../civilizations/endings';

const NAMES = ['Fever', 'Pox', 'Plague', 'Cough', 'Flux', 'Sweating Sickness', 'Blight', 'Ague', 'Wasting'];

/** A new natural pathogen named in the settlement's language; `over` replaces drawn traits (world pandemics set r0 and lethality). */
export function emergeNovel(sim: Sim, s: Settlement, civ: Civ, over: Partial<Disease> = {}): Disease {
  const w = sim.w;
  const rng = sim.rng;
  const phon = phonOfCulture(sim, s.cultures[0]?.id ?? civ.cultureId);
  const d: Disease = {
    id: ++w.ids.disease,
    name: `${phon ? makeName(rng, phon, 'word') : 'Red'} ${rng.pick(NAMES)}`,
    r0: rng.range(1.4, 4.5),
    lethality: rng.chance(0.15) ? rng.range(0.15, 0.4) : rng.range(0.01, 0.12),
    duration: rng.range(0.5, 2),
    immunity: rng.chance(0.6) ? 1200 : rng.int(24, 240),
    origin: s.id,
    emerged: sim.year,
    zoonotic: s.bld[B.PASTURE] > 0 && rng.chance(0.6),
    totalDeaths: 0,
    ...over,
  };
  w.diseases.set(d.id, d);
  return d;
}

/** Population density term: about 0.5 for villages up to 5 for megacities. */
const densityOf = (s: Settlement) => Math.log10(Math.max(10, s.pop)) - 1;

/**
 * What a settlement does to transmission: crowding, sanitation, medicine and quarantine (and misinformation
 * undermining them). An epidemic's effective reproduction number there is r0 times this.
 */
export function transmissionFactor(s: Settlement, civ: Civ): number {
  const caps = civ.caps;
  const sanitation = clamp01(caps.sanitation);
  const control = clamp01(caps.diseaseControl);
  const quarantine = caps.healthcare > 0.3 ? 0.15 : 0;
  const crowd = clamp(0.55 + densityOf(s) * 0.18, 0.5, 1.5);
  // false claims undermine distancing, treatment and vaccination
  const misinfo = mediaHealthPenalty(civ);
  return crowd * (1 - sanitation * BALANCE.sanitationTransmissionCut) * (1 - control * BALANCE.medicineTransmissionCut * (1 - misinfo * 0.5)) * (1 - quarantine * (1 - misinfo));
}

/** What a settlement's medicine and healthcare leave of a pathogen's lethality (1 = none, about 0.09 at full strength). */
export function lethalityFactor(civ: Civ): number {
  const control = clamp01(civ.caps.diseaseControl);
  const misinfo = mediaHealthPenalty(civ);
  return (1 - control * 0.85 * (1 - misinfo * 0.4)) * (1 - clamp01(civ.caps.healthcare) * 0.4);
}

export function infect(sim: Sim, s: Settlement, d: Disease, fraction: number): void {
  if (s.epidemics.some((e) => e.diseaseId === d.id)) return;
  const immune = clamp01(s.immunity[d.id] ?? 0);
  s.epidemics.push({ diseaseId: d.id, s: 1 - immune - fraction, i: fraction, r: immune, deaths: 0 });
}

export function diseaseMonthly(sim: Sim, s: Settlement, civ: Civ): void {
  const w = sim.w;
  if (!w.laws.diseases) return;
  // hamlets under 30 people raise no new diseases, but an epidemic already there runs its course (it used to freeze)
  if (s.pop < 30 && !s.epidemics.length) return;
  const rng = sim.rng;
  const caps = civ.caps;
  // emergence
  const density = densityOf(s);
  const livestock = 1 + (s.bld[B.PASTURE] > 0 ? 0.8 : 0);
  const sanitation = clamp01(caps.sanitation);
  const pEmerge = (BALANCE.pathogenEmergence / 12) * density * livestock * (1.3 - sanitation) * (1 + s.links.length * 0.1);
  if (s.pop >= 30 && rng.float() < pEmerge) {
    const d = emergeNovel(sim, s, civ);
    infect(sim, s, d, 0.002);
  }
  if (!s.epidemics.length) {
    // immunity wanes
    for (const k in s.immunity) {
      s.immunity[k] *= 0.995;
      if (s.immunity[k] < 0.02) delete s.immunity[k];
    }
    return;
  }
  const control = clamp01(caps.diseaseControl);
  const trans = transmissionFactor(s, civ);
  const lethF = lethalityFactor(civ);
  for (const e of s.epidemics) {
    const d = w.diseases.get(e.diseaseId);
    if (!d) continue;
    const gamma = 1 / Math.max(0.3, d.duration); // recoveries per month
    const beta = d.r0 * gamma * trans;
    const newInf = Math.min(e.s, beta * e.s * e.i);
    const rec = gamma * e.i;
    const lethal = d.lethality * lethF;
    const dead = rec * lethal;
    e.s -= newInf;
    e.i += newInf - rec;
    e.r += rec - dead;
    // an infertility pathogen leaves most of the recovered sterile
    if (d.sterilizing) s.sterility = clamp01((s.sterility ?? 0) + (rec - dead) * 0.85 * (1 - (s.sterility ?? 0)));
    const deaths = dead * s.pop;
    if (deaths > 0.01) {
      const removed = removePeople(sim, s, deaths, d.name.toLowerCase());
      e.deaths += removed;
      d.totalDeaths += removed;
      flow(sim, s, 'disease', removed);
      addPressure(sim, s.civId, d.sterilizing ? 'infertility' : d.engineered ? 'engineered_pandemic' : 'pandemic', removed, `The ${d.name}${d.engineered ? ' (engineered)' : ''}`);
    }
    // export infection to linked settlements (a world pandemic travels along them more readily: travellers and trade)
    if (e.i > 0.01) {
      const travel = d.pandemic ? BALANCE.pandemicLinkSpread : 1;
      for (const lid of s.links) {
        const o = w.settlements.get(lid);
        if (o && rng.chance(e.i * 0.4 * travel * (1 - control * 0.5))) infect(sim, o, d, 0.001);
      }
    }
  }
  // finished epidemics leave immunity behind and are recorded if deadly
  s.epidemics = s.epidemics.filter((e) => {
    if (e.i > 0.0005) return true;
    const d = w.diseases.get(e.diseaseId);
    s.immunity[e.diseaseId] = Math.max(s.immunity[e.diseaseId] ?? 0, e.r);
    const notable = d && e.deaths > Math.max(20, s.pop * BALANCE.epidemicLogShare);
    if (d && notable) onEpidemicSurvived(sim, s.id, d.name);
    // a world pandemic is logged once, as a whole, when it ends (pandemic.ts), not town by town
    if (d && notable && !d.pandemic)
      logEvent(sim, {
        type: 'epidemic',
        cat: 'demography',
        title: `The ${d.name} killed ${Math.round(e.deaths).toLocaleString('en-US')} in ${s.name}`,
        civs: [civ.id],
        settlements: [s.id],
        x: s.x,
        y: s.y,
        importance: e.deaths > 5000 ? 3 : 2,
        causes: [
          { label: `Population density (${Math.round(s.pop).toLocaleString('en-US')} people)`, weight: density },
          { label: 'Limited sanitation', weight: 1 - sanitation },
          { label: 'Limited medicine', weight: 1 - control },
          ...(d.zoonotic ? [{ label: 'Spillover from livestock', weight: 0.4 }] : []),
        ],
      });
    return false;
  });
}

/** Total share of a settlement currently infected (for UI/overlays). */
export function infectedShare(s: Settlement): number {
  return s.epidemics.reduce((a, e) => a + e.i, 0);
}
