# Simulation model and assumptions

Each system is labeled with one of three tags:

- **Evidence-informed:** the *direction* and rough *shape* follow a documented regularity (sources in
  [research/simulation-grounding.md](research/simulation-grounding.md)). Magnitudes are tuned for play.
- **Stylized:** a deliberate game-design simplification. It is plausible, but no claim of empirical fit is made.
- **Speculative:** systems for the future, with no empirical basis by definition.

Tunable constants live in `src/config/balance.ts` (`BALANCE`) and can be changed in-game from the
World laws panel. No number shown in the UI is invented: every statistic is computed from simulation state.

## Scale

A tile represents about 100 km², a tick about 3 days, and a year 120 ticks. Population densities are scaled down
uniformly: a 128² map of roughly 1.6 M km² peaks at a few million people in industrial eras, so absolute
numbers are not comparable with Earth. Ratios such as urban share, farm share of labor and growth rates are
the meaningful outputs. *Stylized.*

## Population

| System | Implementation | Tag |
|---|---|---|
| Mortality | 17 five-year age bands. Each civilization interpolates geometrically between a pre-modern and a modern schedule using health indices (food adequacy, sanitation, medicine). | Evidence-informed (shape); magnitudes stylized |
| Fertility and the demographic transition | TFR falls from `tfrMax` 6.4 toward `tfrMin` 1.45, driven by child survival, urbanization, education and living standards, with a lag. Mortality falls first, so booms happen. | Evidence-informed |
| Famine | Food adequacy below 1 raises mortality (×`famineMortality` at zero adequacy) and emigration. | Evidence-informed (direction) |
| Migration | Quarterly, in proportion to distress (hunger, unrest, overcrowding); at most about 6% of a settlement per year. Destinations are chosen by attractiveness. | Stylized |
| Two resolutions | Individuals under 150 people, cohorts above. Notables are always individuals. | Design choice |
| Disease | SIR per settlement. Transmission rises with density and falls with sanitation and medicine (round 10: both also cut transmission directly, `sanitationTransmissionCut` 0.2 and `medicineTransmissionCut` 0.3 [S]). Spreads along routes and with armies; immunity remains after an outbreak. Each world draws one pandemic severity (see Round 10 mechanisms). | Evidence-informed (SIR structure) |

## Characters

| System | Implementation | Tag |
|---|---|---|
| Innate traits | 31 personality and physical traits in opposite pairs. They are inherited with trait-specific probability and rolled at birth. Rulers' traits shift national decision weights (aggression, expansion, science, piety, trade, caution, corruption, legitimacy, tolerance, reform). | Stylized |
| Genes | Four heritable values (vigor, intellect, temperament, fertility): the mean of the parents plus noise. They feed skills, health and fertility. | Stylized |
| Skill development | Each skill moves toward a personal potential set by genes, innate traits and schooling (the nation's `literacy` capability). Growth is fast from ages 12 to 30 and slow from 30 to 55; skills decline after 60, military first. Role practice (ruler: administration and diplomacy; general: military; scholar: learning) builds experience, which raises the ceiling. | Stylized |
| Stress | Rises from war leadership, illegitimate rule, lost battles, grief and defeat, and decays 0.12 per year. Chronic stress raises mortality and can produce melancholy, paranoia or cruelty. | Stylized |
| Acquired traits | Twelve traits earned from recorded events: veteran, scarred, conqueror, tactician, scholar, silver-tongued, statesman, beloved, tyrant, melancholic, survivor, venerable. They are never inherited. Each has a stated cause in the person's life log. | Stylized |

## Economy

| System | Implementation | Tag |
|---|---|---|
| Production | Per settlement and month. Labor is allocated to food sources by productivity, then to districts by priority; each district has jobs, inputs and outputs. | Stylized |
| National market | One stock per nation; prices adjust to the stock-to-demand ratio (`priceAdjust`). Unmet demand (`want`) is recorded and drives trade and building plans. | Stylized |
| Food market | Farms produce for local need plus a margin. When the national reserve falls below about 4 months, farms everywhere produce at capacity and surplus moves to the national pool, from which cities draw. | Stylized (a market abstraction) |
| Land-use competition | When a settlement is hungry and has no free land, its outermost surplus industrial, military, commercial or extraction district is converted to farmland. | Stylized |
| Market services | In industrial eras, service jobs per person rise with household *goods* income (structural change: from about 4% of the population at subsistence to about 34% when prosperous). Automation reduces them. Building-based service staff count first. Remaining workers do informal work or are unemployed; a welfare safety net raises measured unemployment. | Evidence-informed (direction: Clark–Fisher structural change); magnitudes stylized |
| Developed starts | Era-preset nations are sized to their land's carrying capacity (a third of arable land farmed at their technology level) before building, and start with the farmland that feeds them. | Design choice (consistent starting conditions) |
| National accounts | GDP = C + I + G + (X − M) + ΔInventories. ΔInventories values *quantity* changes at current prices: price changes are holding gains, and spoilage is an other change in volume, so neither counts as output. Crises reduce C and I, never GDP after the fact. A test checks the identity. | Accounting identity (exact) |
| Public debt | Interest equals debt × min(25%, 3% + a risk premium that rises with debt/income). Debt above 3× income is restructured to 1× income. | Stylized (a bounded risk premium is evidence-informed) |
| Money and prices | Money supply grows with real growth; inflation comes from money growth above real growth plus crisis shocks. A credit cycle, given finance technology, can produce financial crises. | Stylized |
| Agricultural yields | Pre-modern farming roughly doubles foraging output. Chemical fertilizer (+1.4) and the Green Revolution (+2.0) raise modern yields to about 3× medieval levels. OWID reports cereal output per area roughly tripling since 1961 alone, so this is conservative. | Evidence-informed (direction and order of magnitude) |

## Known model limitation

Organic late-era worlds reach a Malthusian equilibrium: population grows until famine mortality balances births, and the fertility transition does not lower births enough. Measured in a year-800 snapshot: food production at 41% of need, 26 births and 17 famine deaths per 1,000 per year.

Two levers were tested and rejected:
- Doubling yields: food rose to 59% of need, but births rose to 30 per 1,000.
- Denser schools: births did not change.

Recalibrating the fertility transition is the documented next step. See VALIDATION §3.

## Technology

207 technologies in 15 eras. Discovery and adoption are separate, as in R7.3: adoption costs resources and
needs prerequisites. Research comes from folk innovation (∝ population^0.62), scholars, institutions and diffusion
through contact and trade. Effective cost = base × `techCostMult` × 1.4^(era−1). Knowledge can be lost
when literacy and institutions collapse. *Stylized; the direction of the population–innovation link is evidence-informed.*

## Politics and war

| System | Implementation | Tag |
|---|---|---|
| Government | An institution vector (participation, centralization, rule of law, religious authority, and so on) drifts under faction pressure. The label (chiefdom, monarchy, republic, …) is *derived* from the vector. State formation needs administrative capacity ≥ 0.5. | Stylized |
| Instability | Low legitimacy and stability plus unrest lead to coups, revolutions, secession or collapse. A counterfactual test confirms the link. A coup is a yearly chance, `coupRate` × (1 − legitimacy)² × (0.5 − army satisfaction, held between 0 and 1), in nations with two or more settlements. | Evidence-informed (direction); the rate is calibrated to 0.5 to 1 revolts per 100 nation-years |
| War decisions | Considered yearly, with recorded causes (grievances, opportunity, ideology, resources) and propensity scaled by leader personality. Nuclear deterrence lowers war utility. | Stylized |
| Battles | Lanchester laws: linear before tier 5, square after. Modified by equipment, training, morale, supply, generalship, terrain and fortifications. | Evidence-informed (Lanchester); magnitudes stylized |
| Sieges | Progress rate is attack over defense. A siege is lifted when attack is below 20% of defense or after 3 years. | Stylized |

## Environment and ecology

Climate cells follow an AR(1) process for rain and temperature anomalies. CO₂ from emissions produces forcing, then warming,
then sea-level rise. Disasters can occur naturally or be triggered by the player; how the ones of water and wind follow the land is under Round 11 mechanisms. Herds reproduce and graze, predators hunt, and species
speciate into subspecies under isolation (rate-limited). *Mostly stylized; the CO₂ → warming direction is evidence-informed.* The CO₂ emissions term is calibrated to observed rates in round 11 (see Round 11 mechanisms).

## Future systems

Automation displacement, space programs, orbital stations, colonies and fusion are **speculative**. They are gated
on technology and resources, and their consequences are modeled, not scripted.

## War, nuclear weapons and endings

Design for phase P5. Code: `military/weapons.ts`, `military/nuclear.ts`, `technology/overtaking.ts`, `civilizations/endings.ts`, `world/catastrophes.ts`, `future/risks.ts` and `powers/horrors.ts`. All new state lives on `Civ`, `Settlement`, `Disease`, `ClimateState` or the optional `WorldState.endings`, so it is saved, and older saves load with defaults.

### Weapons and doctrine by era

| System | Implementation | Tag |
|---|---|---|
| Weapon concepts | Fielded systems are derived from adopted technology, not bought: massed artillery (gunpowder, then rifled guns), chemical weapons (industrial chemistry plus machine guns), strategic bombing (military aviation), missile defence (radar plus precision weapons), drones (precision weapons plus machine learning), cyberwarfare (internet), hypersonic missiles (precision weapons plus strategic missiles), autonomous swarms (autonomous weapons), high-altitude EMP (nuclear weapons plus missiles), orbital strike platforms (orbital industry), engineered bioweapons (synthetic biology). Strategic systems need the *advanced weapons* law. Each adds to attack, defence or siege strength. | Stylized |
| Land doctrine | Each nation holds one: *massed* (manpower, morale), *firepower* (artillery, siege), *maneuver* (mobility, armour) or *networked* (precision, drones, cyber). It follows culture, institutions and era, and changes after defeats. | Stylized |
| Special operations | Yearly, in each active war: cyberattacks cut the enemy's energy stock and can cause an economic crisis; chemical attacks kill soldiers and civilians but cause world outrage and lead to a ban; drone and orbital strikes kill without risking soldiers; an EMP blacks out an electrified enemy. Rule-of-law states keep the chemical ban. Desperate states may break it. | Stylized |
| Arms races | An *arms race* index rises when a rival or enemy is stronger, raises military spending, and makes military research more likely. | Evidence-informed (direction: Richardson arms-race dynamics) |

### Nuclear weapons

| System | Implementation | Tag |
|---|---|---|
| Arsenal | A programme starts once a nation has nuclear weapons technology, uranium and a reason (a nuclear rival, an enemy or an aggressive leadership). Warheads accumulate with industry. The target size grows with rivals' arsenals and shrinks under arms-control treaties and after any nuclear use (the taboo). | Stylized |
| Doctrine | *No first use* (participatory, law-bound, cautious states), *assured retaliation* (the default) or *first strike* (aggressive or military-led states). It is derived yearly from institutions and personality. | Stylized |
| Deterrence | War utility (`warUtility`) adds a cost that grows with the target's warheads and its means of delivery, plus a mutual-destruction term when the attacker is armed too. Allies' arsenals add extended deterrence. Test: `nuclearDeterrenceLowersWarUtility`. | Evidence-informed (direction) |
| Escalation | Use is considered only in desperate wars: losing badly, or with the capital occupied. Doctrine, institutional restraint and autonomous defence AI change the odds. A struck nuclear state retaliates with high probability, so a first use can become an exchange. Missile defence intercepts some warheads; hypersonic missiles evade it. | Stylized |
| Effects | Blast deaths (ledger `war`), destroyed districts, a crater, a radiation hazard, pollution and fallout deaths and illness in nearby towns. Burning cities loft stratospheric soot (`climate.soot`), which decays with an e-folding time of about 5.5 years. Soot cooling is about 2.5·ln(1 + soot/5) °C, so about 1.7 °C for 5 units and about 8.6 °C for 150 units. That shape follows published nuclear-winter studies (5 Tg about 1.5 °C, 150 Tg about 8 °C), with stylized magnitudes. | Evidence-informed (shape); magnitudes stylized |
| Nuclear winter | Global cooling (volcanic, impact and nuclear aerosols plus soot) now cuts farm, pasture and forage yields: ×(1 − 0.09·(cooling − 0.3)), floored at 0.08. It also cools the regional temperatures that herds and vegetation use. Famine deaths during strong cooling are attributed to the cooling source. | Evidence-informed (direction: crop-model studies of nuclear winter) |
| Treaties | Nuclear states on good terms with international organizations sign arms-control treaties that halve their target arsenals and dismantle the surplus. | Stylized |

### Technological overtaking

| System | Implementation | Tag |
|---|---|---|
| Leapfrogging | A technology in a leapfrog category (communication, energy, computing, medicine, economy, transport) can diffuse from a contact that uses it even when the receiver lacks one generation of prerequisites. The missing prerequisites become *known but skipped*, so the stage is never built, and adoption of the new technology is faster for latecomers with no legacy infrastructure. An example is going straight to mobile telephony or solar power. Prerequisites stay known, so the invariant "every known technology has its prerequisites known" still holds. | Evidence-informed (direction: latecomer advantage, Gerschenkron) |
| Institutional sclerosis | A long-lived, uncontested regime builds *sclerosis*: interest groups entrench, corruption grows, and the regime is the technological leader. Sclerosis lowers research and adoption speed by up to 35%. Revolutions, defeats and crises reset it. | Evidence-informed (direction: Olson, *The Rise and Decline of Nations*) |
| Measurement | `WorldState.endings.techLead` records the technology leader and every change of lead. No script reports lead changes yet; `tests/integration/endings.test.ts` checks the record. `scripts/endings-census.ts` counts endings per run. | Measurement |

### Endings

Every civilization that falls gets a structured `Civ.ending` record: type, year, recorded causes and the nation that absorbed it, if any. `fellCause` keeps its plain-language text. Endings come from mechanisms, not dice rolls on the ending itself:

- **Direct endings.** A mechanism ends the state outright: conquest or annexation, civil war (a parent state annexed by its breakaway), federation, cultural assimilation (a small, peaceful state whose people already share a larger neighbour's culture joins it), fragmentation and economic or systemic collapse (a failing state that dissolves into successor states), and AI takeover (a misaligned, autonomous AI system seizes infrastructure; its people pass to a machine-run state).
- **Depopulation endings.** Every death source also adds *existential pressure* of a typed kind to the civilization: `nuclear_war`, `war`, `famine`, `nuclear_winter`, `pandemic`, `engineered_pandemic`, `infertility`, `climate_runaway`, `asteroid`, `supervolcano`, `cosmic`, `ecological_collapse`, `grey_goo`, `disaster`, `demographic_collapse` (births far below deaths) and the god-only horrors. Pressure decays by 10% a year. When the last people die out, the ending is the dominant recent pressure, and the top pressures are recorded as its causes. A shrunken civilization dominated by demographic-collapse pressure can also be absorbed peacefully by a neighbour, with ending type `demographic_collapse`.

Base yearly rates in Realistic mode, scaled by disaster frequency:

| Threat | Rate (per world-year unless stated) | Basis |
|---|---|---|
| Regional airburst (about 50–100 m) | 1/800 | Order of magnitude of Tunguska-class impact rates |
| Major asteroid impact (about 1 km) | 1/300,000 | NASA/NEO impact-frequency estimates |
| Extinction-class impact (about 10 km) | 1/100,000,000 | Same |
| VEI-7 eruption | 1/1,000 | Ice-core eruption records (order of magnitude) |
| Supervolcano (VEI-8) | 1/60,000 | Published VEI-8 recurrence estimates (order of magnitude) |
| Severe geomagnetic storm (auroras in every world; grid and electronics damage in electrified nations only) | 1/150 | Carrington-class recurrence estimates |
| Solar superflare | 1/20,000 | Stellar superflare statistics (order of magnitude) |
| Nearby gamma-ray burst | 1/100,000,000 | Astrophysical estimates of lethal-range bursts |
| Natural infertility pathogen | 1/40,000 | No recorded instance; a deliberately tiny rate |
| Engineered pandemic (per nation with synthetic biology) | about 1/1,500 × biotech × weak rule of law | Speculative; stylized |
| AI takeover (per misaligned, autonomous, highly capable AI system) | about 0.4% × capability excess × alignment deficit | Speculative; stylized |
| Grey goo (per nation with molecular manufacturing) | about 1/3,000 | Speculative; possible only with speculative technology |
| Climate runaway | Not rolled: above 3 °C of warming, feedbacks add CO₂, and lethal heat raises deaths in hot regions | Stylized tipping-point feedback |

Rare things stay rare, so most 1,000-year histories see none of the cosmic or geological catastrophes. The measured frequencies are in VALIDATION.md.

### God-mode-only threats

These are never present in Realistic or observer worlds. The powers refuse to apply, and random outbreaks need the *Fictional horrors* law, which the Realistic preset forces off:

- **Zombie outbreak.** A horde grows in a settlement by turning the living (ledger `disease`). It is fought by garrisons and armies, scaled by weapons tier and walls. It spreads along road and trade links. Survivors flee to the nearest uninfected town. Nations with medicine research a cure, which stops new infections. An outbreak is contained when every horde is destroyed.
- **Ghoul packs.** Nocturnal scavengers rise from battlefields and ruins and raid nearby towns (ledger `disaster`). Garrisons and the light of electrified cities drive them off.
- **The Creeping Blight.** A fungal rot spreads between neighbouring settlements and destroys crops. Famine during a blight is attributed to it. It burns out over time or can be contained by agricultural science.

## Round 10 mechanisms: assumptions and limits

Each entry gives the mechanism, its assumption, its evidence class (see [PARAMETERS.md](PARAMETERS.md)) and what it does not claim. Measurements are in VALIDATION §R10, methods in [METHODS.md](METHODS.md).

- **Nations and tribes.**
  - **Mechanism:** a people with at least one settlement counts as a nation; a people of wandering bands only counts as a tribe.
  - **Note:** this is a definition, not a parameter.
- **Slow pace** [C].
  - **Mechanism:** four multipliers (settle, research, build, births in settlements). Round 10 addendum: a band makes no permanent camp in its first 30 years on new land, then its settle chance ramps up over 60 years. A band that splits passes on its lineage's arrival year, so the delay applies once. Crowding by other bands and villages nearby raises the settle chance (`slowPressureSettle` 0.5 [C]), as foraging land fills. Without these two rules, bands that split faster than every 30 years never settled, and one test world held 83,000 individual foragers by year 400, too many for its save file. A band camped on land a village already claims, which it may not found a village on, joins that village on the same draw (foragers taken in by settled neighbours; any nation's village). Without this, bands that outlived the first villages foraged and split on village land for ever (13,420 bands by year 800 on one seed). Standard pace has no such rule and needs none: its bands all settle within about a century.
  - **Calibration target:** a first village around year 100 and a first city of 10,000 around year 1,000 after a band of 24 is placed beside fresh water.
  - **Assumption:** settling waits until people know the land, and early settled growth is slower than standard play.
  - **Limit:** calibrated to the simulation's own milestones, not to archaeological dates. Real sedentism took millennia, so Slow is still compressed.
- **Developed starts** (era ≥ 2).
  - **Mechanism:** granted technology is topped up so the promised era is actually reached (the era threshold is 35% of that era's techs adopted).
  - **Assumption:** a preset that says "atomic age" means atomic age.
- **Diplomatic past** (era ≥ 9) [S].
  - **Mechanism:** full contact; two blocs formed around the two most different cultures, by value distance; friends with defensive pacts inside a bloc; the most distant pairs across blocs start cold; a treaty organization from era 10.
  - **Assumption:** modern state systems start with alliances and rivalries (a cold-war structure), not as strangers.
  - **Limit:** stylized: always exactly two blocs; opinions are drawn from fixed ranges.
- **Exploration** [S].
  - **Mechanism:** sailing nations (naval tier ≥ 2) send at most one water-only voyage at a time, at 15% a year, to an uncharted coast 20–60 tiles away. Deep ocean needs naval tier 4.
  - **Assumption:** first contact across water comes from voyages.
  - **Limit:** no land explorers; overland contact still comes from expansion, bands and trade routes.
- **Sea trade** [S].
  - **Mechanism:** between two ports, a water-only voyage is chosen when its cost (0.6 of land per tile) beats the overland route.
  - **Limit:** no ports-of-call network and no piracy.
- **Monsters** (fantasy worlds only) [C].
  - **Mechanism:** a settlement deals 0.5 × defence a month to a monster at its gates (defence = garrison + 1% of people). Monsters heal only away from a fight.
  - **Limit [S] (round 11 follow-ups, no behaviour change):** a monster hunt ignores war, hostility and reachability (a town can hunt across water), and hunters are never lost. Real costs (losses, war, sea crossings) are a Part 2 economy candidate.
- **Pandemic inequality (historical, documented only).**
  - **Mechanism:** a world pandemic's drawn R and lethality are divided by the world's mean protection (population-weighted), so a town's protection sets its share of the drawn severity. A pre-industrial nation faces about 1.61× the drawn lethality and a modern one about 0.73× (measured in `docs/data/round10/pandemic-asymmetry.txt`, 64² era-10 world, 200 seeded pandemics each).
  - **Basis:** the historical pattern, in which the best-protected societies lost least to 1918-type pandemics. Not a fairness claim.
  - **Action:** none this round. Revisit only if play shows it to be unfair.
- **Pandemic bookkeeping (round 11 follow-ups).**
  - **Mechanism:** a pandemic keeps its drawn R in `drawnR0`; `r0` is the base value after dividing out protection. A pandemic still burning after 20 years is force-closed: its summary is logged and it becomes an ordinary epidemic, so its later deaths are logged as an outbreak.
- **Realistic: real world only (addendum).**
  - **Mechanism:** Realistic and Observer worlds can never hold fantasy peoples, monsters, god-only horrors, alien land or wildlife, or exotic matter. This is enforced when the world is created and when a save loads.
  - **Technology:** every science-based technology is allowed in Realistic, era 15 included (superhuman AI, molecular manufacturing, megastructures, terraforming, mind uploading, antimatter drives). Whether each is achievable in reality is uncertain, but none is supernatural.
  - **Events:** every catastrophe and ending marked realistic is driven by world laws, which Realistic opens. That covers natural disasters at natural rates, pandemics, engineered pandemics, nuclear, chemical and biological war, AI takeover and runaway nanotechnology. Only the four fictional endings (monsters, zombies, ghouls, the Blight) never happen.
  - **The player:** places only humans and real animals; nature and history do the rest.
- **Species (addendum)** [E where sourced, else S].
  - **Mechanism:** 24 real species. New this round: elephants (savanna and jungle), water buffalo (swamp), llamas (mountains; can be domesticated), seals (cold coasts).
  - **Evidence:** maximum growth rates are set from sourced ranges where a source exists: elephant 0.07, buffalo 0.12, seals 0.10 ([research notes](data/round10/research-notes.md) §1). Others are stylized, with a plausible ordering (small, fast breeders highest).
  - **Habitat:** home biomes count in full and other biomes at a quarter, scaled down outside the species' temperature range. Sea animals follow the same rule in water (addendum; it used to be all-or-nothing, so whales bled out in shallow water).
- **Predators and prey (addendum)** [S].
  - **Mechanism:** a pack hunts every herbivore herd within 5 tiles. In a month it takes at most 2% of a herd, and never more than that prey species' own monthly growth, so slow breeders are not hunted down. It needs 0.3 prey units per predator a month to be fully fed, and heads for the richest prey in country it can live in. Seeded predators start within reach of prey.
  - **Assumption:** predators take a minority of their prey each year, and packs follow prey.
  - **Limit:** herd counts are population units, not headcounts, so the predator-to-prey ratio (about 1 to 15) is stylized; real wolf-to-deer ratios are near 1 to 100 or lower. There is no ambush predation. *Superseded (round 10 second addendum, VALIDATION §R10):* the 0-of-9 result above is no longer current. Packs range over every herd in their territory, and hand-placed predators persist at 100 years in 56 of 60 wolf, 42 of 60 great cat, 50 of 60 crocodile and 60 of 60 seal drops. Great cats are the weakest. Predators stay rare in natural worlds.
- **Fuel for power plants (addendum).**
  - **Mechanism:** power buildings are staffed first and burn fuel after the month's mining, ahead of industry. They used to draw fuel before the mines produced it, so a nation could own dozens of idle fossil plants while mining coal.
  - **Effect:** industrial energy supply, energy use and emissions now follow the plants that exist. The clean-power and electric-steel levers cut emissions in every audited warmed world over 3 years (5–38%).
- **Start sites (addendum).** People begin beside a river, lake or sea. A dry site is taken only when the map has no wet land left (dry sites used to be accepted 30% of the time).
- **Round 10 second addendum: starts, pace, disease, predators (`docs/superpowers/specs/2026-11-25-starts-disease-predators-design.md`).**
  - **Starts.** Three starts: Realistic, God mode and Observer. The start era runs from Prehistoric to Atomic & Space (cap: era 10). Starting after Prehistoric asks first.
  - **Slow birth lever fades.** Slow pace cut births in modern towns too, and a Realistic era-10 start lost more than 90% of its people in 300 years. The Slow birth multiplier now fades across the demographic transition (`townFertility`). Standard pace is unchanged.
  - **Disease, approach B.** Medicine cuts deaths more than spread. Sanitation and medicine also cut transmission directly (constants in the Disease row above). Each world draws one pandemic severity. The draw is calibrated to the historical range in Marani et al. (2021), and it is scaled by the world's population-weighted protection, so the draw is the realised severity. Medicine still differentiates nations.
  - **Pandemic events.** One `pandemic` event is logged per closed pandemic that killed at least 20 people. A pandemic still burning after 20 years is force-closed; its later deaths are logged as an outbreak.
  - **Predators.** Crocodiles hunt fish as well as land herds, after Wallace & Leslie (2008; abstract only). Great cats live in forest. Seals eat fish only. A predator hunts only the prey its realm allows. Seeded seals are placed against the fish around them.
  - **Herd caps by realm.** Land gets one herd per 30 land tiles and sea gets one per 30 water tiles. A land herd can still split when sea herds fill the old shared cap.
  - **Herd movement.** A herd standing on habitat of at least 0.2 moves only toward goals of that habitat that it can reach through such country, and a split-off half follows the same rule.
  - **Limit:** predator and prey are population units, so the predator-to-prey ratio is stylized. Single hand-placed drops move with unrelated changes; the 60-drop counts are the measure.
- **Mode rules (round 10 second addendum, `mode-audit-3.txt`).**
  - A monster hunt needs a strong town: the strongest town within `monsterHuntRadius` 10 [S] sends hunters. Hunters take no losses (a simplification).
  - Chip fabs unlock with transistors, not at era 11.
  - The Space Race colony is a long-term goal, not a scored promise.
- **Explicitly not modelled, and why.**
  - **Wild animals attacking people:** predators hunt herds; people hunt animals. Wild-animal deaths are small worldwide next to disease, famine and war.
  - **Mutants:** radiation causes illness, cancer and birth defects, which the fallout model represents as deaths and sickness, not new creatures.
  - **Robot armies:** AI risk is represented as the AI-takeover ending (`future/risks.ts`), driven by AI capability, alignment and autonomy.


## Round 11 mechanisms: assumptions and limits

Measurements are in VALIDATION §R11 and §10; methods in [METHODS.md](METHODS.md).

- **Building condition** [S] (`civilizations/condition.ts`, `civilizations/urban.ts`).
  - **Mechanism:** each standing building loses condition every year (`condWearYear` = 255/80 at the default infrastructure budget, so a new building is poor after about 50 years with no upkeep). A building completed under a rush order (its RUSHED flag) wears twice as fast (`condRushWear` 2). Below `condRepair` (0.5) the planner offers a repair: 30% of the labour and 25% of the materials, restoring the building to 90% (`repairLabor`, `repairCost`, `repairRestore`). Below `condCollapse` (0.12) a building can collapse, with a yearly chance of 2%; its residents lose a share of their housing as dead (`condCollapseDeath`, 2%).
  - **Repair priority:** `repairScore` 2.5 at the default infrastructure share, scaled by the nation's share and capped at 1 (`urban.ts`). An in-flight repair yields to a farm when the settlement has a food deficit; the paid progress of a displaced repair is not refunded.
  - **Rush:** a rushed project needs half the normal labour (`rushLabor`) and the normal materials, and the cost of haste is the faster wear. The rush trigger reads homelessness. The homelessness term is capped at 1 (the owner's "cap the pressure" decision, ruling R-C5). The capital-boom term is uncapped (R-C5).
  - **Limit, not met:** the check that rushed buildings collapse at least twice as often as unrushed ones (B1) could not be evaluated in the final audit, because the sample had no rushed collapses (era 1 n = 0 of 75; era 7 n = 0 of 1,179). Whether repair keeps up with wear is not settled (the reconciliation is open in VALIDATION §10).
  - **Starts:** developed starts begin homeless, because the bootstrap stops at a project cap, and the rush trigger reads homelessness. The cap at 1 is the owner's "cap the pressure" decision (R-C5). The famine figures at each step are in VALIDATION §10.
- **Disasters of water and wind** [S] (`world/floods.ts`, `world/tornado.ts`, `world/environment.ts`; ENGINE_VERSION 0.7.0).
  - **Floods:** the water fills land that is joined to the starting tile and stands at most `floodBankHeight` 0.05 above it, never hills or mountains. Natural floods start at a river in a region with rain above `floodRain` 0.2; a world without rivers has none.
  - **Tsunamis:** from the sea only, at most `waveReach` 3 tiles inland and `waveHeight` 0.06 above the lowest shore they strike. Real waves reach a few km and a tile is about 10 km, so this is larger than life.
  - **Tornadoes:** a path of 6 to 10 joined tiles east and towards the pole, over flat land with a yearly mean of 5 to 24 °C to begin with; the sea, hills and mountains stop it.
  - **Deaths** follow the share of a town's own land that is under water or on the path, so a dry town loses nobody. Buildings break only on struck tiles.
  - **Eruptions:** by nature only at volcanoes, each about once in `eruptionYears` 100 years at the usual setting. Before 0.7.0 they practically never came.
  - **Rates:** five natural kinds (earthquake, eruption, flood, storm, tornado), each drawn with a chance of 0.003 a month times the disaster setting; a kind without a fitting place in the world does not happen, storms are as rare as warm coasts, and eruptions come less often where volcanoes are few.
  - **A god's drought** holds its region for `droughtMonths` 18 unless rain is sent.
  - **Limit:** a flood and a tornado act at once in the simulation; only the picture takes its time. What each disaster does to one town is measured by `scripts/harm-audit.ts`.
- **Homes and food of late towns** [S] (`civilizations/urban.ts`; ENGINE_VERSION 0.7.0). A town gives up a home for another use only when its other homes
  hold its people (`housing − people / 1.1`). A full, crowded town builds on its ruins and, for a dense home or a vertical farm, on its outermost
  field. The wish for a vertical farm rises with the nation's hunger, where it serves at least `verticalFarmPower` 0.2 of the electricity asked for.
- **Rising sea** [S] (`floodCoasts` in `world/environment.ts`; ENGINE_VERSION 0.7.0): it takes the road, the rail and the claim with the land; the centre
  tile of a town stays dry.
- **Founders** [S] (`population/bands.ts`, `config/balance.ts`).
  - **Mechanism:** a person placed by hand joins a band or settlement whose centre is within `founderJoinRadius` 3 tiles, and otherwise founds a tribe. Human bands whose centres are within `bandMergeRadius` 2 tiles may merge once a year, and a band merges into a larger one only while it has fewer than `bandMergeSize` 10 members.
  - **Measured (Realistic rules, `docs/data/round11/founders/audit.md`):** 2 founders always die out; the close-kin rule explains the deaths of clustered groups (regional and scattered are not attributed). 10 founders grow in 17 of 20 runs only when clustered (3 of 20 regional, 2 of 20 scattered). 50 or 100 founders grow in most runs. Observer control: 20 of 20 grow.
  - **Limit:** the spread effects are confounded with groups not meeting: groups have no pull toward each other. Whether groups should seek each other out is an open owner question.
- **CO₂ and warming** [E] for the airborne fraction, [C] for the unit (`config/balance.ts`; `docs/data/round11/co2/RESULT.md`).
  - **Mechanism:** the emissions term is `(E − capture) × airborneFraction × emissionToPpm`, with `airborneFraction` 0.45 [E] (the observed share of emissions that stays in the air, GCB 2024) and `emissionToPpm` 6.9e-12 [C]. The fit set gave 2.455 ppm/yr for years 1–10 (target band 2.2–2.6); the held-out set gave a mean of 2.175, which is below the band (per world, 2 of 12 are below NOAA's 2020–25 floor of 1.84).
  - **Limit:** the 0.004 decay term double-counts the sink (about 80–108% of the airborne emissions term at year 300). It is kept and documented as open. Warming in era-10 starts over 300 years is 4.7–6.3 °C (`co2/long300/SUMMARY.md`).
- **Energy** [S] (`fuelYieldMult` 15, `docs/data/round11/t8d-elec/pass2/CORRECTIONS.md`). Field output per year is multiplied by 15. Per-year drawdown is unchanged, so lifetime fuel per field is 15 times larger. The median household share of demand at era 10 went from 0.104 to 0.523. The multiplier is a stylized scale, not a sourced figure.
- **Starts and advance** (`docs/data/round11/advance/`). Developed starts advance a full era within the horizon in 36 of 36 runs (eras 4, 7 and 10; God mode and Realistic; 6 worlds). The population fall at era 10 came from climate, not from the start.
