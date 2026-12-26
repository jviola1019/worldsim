# Architecture

TypeScript 7.0, built with Vite 8. The UI is Preact 11 (about 4 KB), rendering uses Canvas2D, and Vitest 5 runs the tests.
The only other runtime package is the self-hosted Pixelify Sans font (`@fontsource/pixelify-sans`, OFL-1.1).
The app is a static site with no server and no network calls (see [SECURITY.md](SECURITY.md)).

## Module map (`src/`)

| Module | Responsibility |
|---|---|
| `core/` | Seeded RNG (sfc32, with state kept in the world), simplex noise, hashing and digest, math helpers, binary heap, calendar. |
| `config/` | World laws (`laws.ts`), **the choices on the New World screen** (`options.ts`: three steps per choice, turned into a world by `toConfig`), `BALANCE` constants (each with an evidence class; generated registry in [PARAMETERS.md](PARAMETERS.md)), world-size presets, the three starts (**Realistic**, **God mode** and **Observer**; the start era is a setting from Prehistoric to era 10), engine and save versions. |
| `world/` | Terrain enum, `TileMap` (typed arrays per field), world generation (plates, rain shadow, hydrology, biomes, deposits), **map shapes** (`mapShapes.ts`: 16 shapes and extremes, plus natural: 17 options), A* pathfinding, environment (fire, disasters, regional climate AR(1), CO₂ forcing, sea level), floods, tsunamis and tornadoes that follow the land (`floods.ts`, `tornado.ts`), **natural catastrophes** (`catastrophes.ts`: airbursts, impacts, VEI-7/8, geomagnetic storms, superflares, gamma-ray bursts). |
| `sim/` | `WorldState` types, world creation, the `Simulation` orchestrator, the per-civilization yearly cycle, bootstrap (later-era starts that reach their promised era; round 10: a **diplomatic past** for era ≥ 9 starts, with full contact and two blocs; the collapse scenario), maintenance. Round 10: `pace.ts` (Slow pace levers; Standard = exactly 1), `peoples.ts` (nation and tribe count), `favorites.ts`. |
| `population/` | Individuals (`persons.ts`), traits, **character development** (`development.ts`), demography (age cohorts, mortality and fertility schedules), bands (with **founders' merging** rules), agents, migration, SIR disease (`disease.ts`), **world pandemics** (`pandemic.ts`: one draw per world, logged when it kills 20 or more), and the **population ledger** (`ledger.ts`). |
| `civilizations/` | Settlements (monthly cycle), building types, **building condition** (`condition.ts`: wear, rushed builds, repair, collapse), urban planning and construction (redevelopment, construction reserve, material substitution, repairs ranked by `repairScore`), territory, civilization identity, knowledge and contact. **Ethos** (`ethos.ts`, 11 value archetypes scored relative to other nations), **missions** (`missions.ts`, emergent national goals with metric, target and deadline; god-mode decrees), **endings** (`endings.ts`, typed collapse with causes, global cooling). |
| `economy/` | Production per settlement (industrial extraction, automation, working hours), the national market and public finance (`market.ts`), trade, routes and infrastructure, **visitor accords** (`visitors.ts`). |
| `technology/` | 207-tech dependency graph, research with discovery kept separate from adoption, capability aggregation, forgetting, **technological overtaking** (`overtaking.ts`: leapfrogging, sclerosis, tech-lead history). |
| `politics/` | Institutions, factions, elections, coups and revolutions, secession; succession, dynasties and notables; diplomacy, treaties and organizations. |
| `military/` | Armies, A* movement, Lanchester battles (linear before gunpowder, square after), sieges, supply. **Weapons and doctrines by era** (`weapons.ts`), **nuclear arsenals, doctrine, deterrence, fallout and nuclear winter** (`nuclear.ts`). |
| `culture/` | Languages (phonology, drift), religions (emergence, doctrines, schism), culture traits and blending, **infinite unique names** (`naming.ts`: outlets, platforms, AIs, labs, hashtags, handles, nations, religions; blocked real brands), **sports** (`sports.ts`: 11 era sports, leagues, cups, world games). |
| `ecology/` | Species (round 10 addendum: 24 real species with elephants, water buffalo, llamas and seals), herds, predator–prey dynamics (predators hunt herds, not people; addendum: capped, sustainable predation), domestication, subspecies divergence, monsters (fantasy worlds only, never in Realistic or Observer; round 10: they heal only away from a fight, so towns can slay them). |
| `future/` | Space programs, colonies, **anthropogenic risks** (`risks.ts`: engineered pandemics, AI takeover, grey goo, lethal heat). |
| `history/` | Event log with causes, newspaper text, sampled statistics, historical territory snapshots, **era-medium feed** (`feed.ts`, `feedFrame.ts`: posts and app frames from cave wall to holonet), **city album** (`album.ts`: compact postcard layout records every 50 years). |
| `media/` | **Media and AI simulation** (`media.ts`: outlets by era with life cycles, reach, trust, state control; polarization, misinformation, online share; AI labs with versions, capability, alignment, autonomy and incidents), `medium.ts` (a nation's current medium). |
| `security/` | Browser security policy (CSP and headers, `policy.ts`) and the cross-origin frame check (`framing.ts`). |
| `persistence/` | Binary save format, IndexedDB slots, autosave rotation, export and import, migrations. |
| `powers/` | God-power definitions (124 tools in 10 categories; round 10 addendum: every real animal can be placed, and the placing hand plays for people and animals), undo stack, **power sets** (round 10, `powerSet.ts`: `all` / `grounded` / `none`; each power is tagged `grounded` or not and `applyPower` refuses disallowed ones), **god-mode horrors** (`horrors.ts`: zombies, ghouls, blight; god mode only). |
| `rendering/` (round 6) | **Close-up cities.** `cityBlocks.ts` is pure: one tile's real data becomes a 32×32 block plan (streets by era, plots with open ground, yards, amenities by size band and ethos, civic grounds). `cityLayer.ts` caches 8×8-tile detail chunks (LRU 48, invalidated by the map's dirty flags plus a yearly signature check) and draws them over the map from 20–26 px per tile; under it sits a base map without the city buildings. `art/city_lots.ts` holds 117 generated lot sprites. The aerial photo uses the same drawing. |
| `rendering/` | Procedural pixel-art atlas (708 sprites, plus the round-5 pack: housing styles, sports venues, ports and airports, era vehicles; selection rules in `art/select.ts`), **people drawn from parts** (`art/people.ts`, who looks like what in `looks.ts`, how they move in `stroll.ts`), camera, chunked terrain layer, overlays (16), renderer, procedural flags, **city photos** (`photos.ts`: aerial view from the real tiles, street-level postcard from layout records). |
| `ui/` | Screens, HUD, tool dock, inspectors, panels, charts, input classification, audio, preferences. Round 10: `mediumTheme.ts` (colour tokens and era fonts per news medium; contrast tested), a medium-themed feed with one scroll, swipeable ARIA tab rows. |
| `workers/` | World generation in a Web Worker, so the UI never freezes during creation. |

## Time and the tick model

- 1 tick ≈ 3 days, 10 ticks make a month and 120 ticks make a year (`core/time.ts`).
- Per tick: fire and environment, herds, bands, agents, armies, monsters, and one vegetation slice.
- Monthly, staggered: settlement `s` runs on tick slot `s.id % 10`, which spreads the load.
- Yearly, staggered: civilization `c` runs on day `(c.id·37) % 120`. Global yearly systems (stats, trade,
  species census, evolution, religion, culture, climate, notables) run on day 0.
- `Simulation.advance(realMs, ticksPerSecond, budgetMs)` converts real time into ticks under a wall-time budget,
  so input stays responsive. Rendering never drives simulation logic. Frame rate and simulation rate are
  independent; a test checks that frame slicing gives identical results.

## Data model

`WorldState` (`sim/types.ts`) is plain data: a `TileMap` of typed arrays (terrain, elevation, owner, settle,
bld, bldFlags, veg, fert, temp, moist, river, flow, infra, hazard, pollution, fire, dep, and so on) plus
id-keyed `Map`s of civilizations, settlements, persons, dynasties, armies, wars, herds, bands, religions,
cultures, languages, diseases and relations. It also holds the event log, statistics, climate, laws and RNG state.

A tile represents about 100 km² (8×8 art pixels). Buildings are *districts*: non-agricultural job counts are
scaled ×10. A settlement keeps individuals while it has fewer than 150 people and switches to 17 age-band cohorts
above that, with hysteresis back to individuals below 60. Notable persons (rulers, heirs, generals, founders,
prophets) are always individuals and are kept after death for history and biographies.

### Entity-relationship diagram

All entities live in `WorldState` as id-keyed `Map`s, or as arrays for records. References are by numeric id. Cardinalities are as enforced by the simulation; ids are never reused.

```mermaid
erDiagram
    WORLD ||--o{ CIV : "civs"
    WORLD ||--o{ SETTLEMENT : "settlements"
    WORLD ||--o{ PERSON : "persons"
    WORLD ||--o{ WAR : "wars"
    WORLD ||--o{ TREATY : "treaties"
    WORLD ||--o{ RELIGION : "religions"
    WORLD ||--o{ MEDIA_OUTLET : "outlets"
    WORLD ||--o{ AI_SYSTEM : "ais"
    WORLD ||--o{ LEAGUE : "leagues"
    WORLD ||--o| SPORTS_STATE : "sports"
    WORLD ||--o{ CITY_SNAPSHOT : "album"
    WORLD ||--o| WORLD_ENDINGS : "endings"
    WORLD ||--o{ HISTORY_EVENT : "events"
    WORLD ||--|| TILE_MAP : "map"
    CIV ||--o{ SETTLEMENT : "owns (settlements[])"
    CIV ||--|| SETTLEMENT : "capital"
    CIV ||--o| PERSON : "ruler / heir"
    CIV }o--|| CULTURE : "cultureId"
    CIV }o--|| LANGUAGE : "languageId"
    CIV }o--o| RELIGION : "stateReligion"
    CIV ||--o| CIV_MEDIA : "media"
    CIV ||--o| CIV_ETHOS : "ethos"
    CIV ||--o| MISSION : "mission (+ missionLog)"
    CIV ||--o| ARSENAL : "arsenal"
    CIV ||--o| MILITARY_STATE : "military"
    CIV ||--o| CIV_ENDING : "ending"
    CIV_ENDING }o--o| CIV : "by (successor or conqueror)"
    CIV ||--o{ ARMY : "armies[]"
    CIV ||--o{ MEDIA_OUTLET : "civId"
    CIV ||--o{ AI_SYSTEM : "civId"
    CIV ||--o{ LEAGUE : "civId"
    CIV }o--o| AI_SYSTEM : "ruledByAI"
    MEDIA_OUTLET }o--|| SETTLEMENT : "settlementId (seat)"
    LEAGUE ||--|{ TEAM : "teams[] (embedded)"
    TEAM }o--|| SETTLEMENT : "settlementId (home city)"
    CITY_SNAPSHOT }o--|| CIV : "civId"
    CITY_SNAPSHOT }o--|| SETTLEMENT : "sid"
    SETTLEMENT ||--o| HORROR : "horror (god mode)"
    WAR }o--|{ CIV : "attackers / defenders"
    TREATY }o--|{ CIV : "a, b"
    HISTORY_EVENT }o--o{ CIV : "civs[]"
    WORLD_ENDINGS ||--o{ CATASTROPHE_LOG : "log[]"
    WORLD_ENDINGS ||--o{ GOO_FRONT : "goo[]"
```

### Data dictionary (round 4 and 5 entities)

Every field marked *optional* is absent from older saves. The defensive decoder defaults it, or the system creates it on first use, so old saves load.

| Entity | Key fields | Bounds and validation on load | Written by | Read by |
|---|---|---|---|---|
| `MediaOutlet` (`w.outlets`) | `id`, `civId`, `kind` (chronicle → holonet), `name` (generated, unique), `founded`/`closed`, `settlementId`, `reach` 0..1, `trust` 0..1, `stateRun`, `moderation` | Entity list check (`id` int ≥ 1); id counter defaulted | `media/media.ts` | feed, feed frames, inspector, digest |
| `AISystem` (`w.ais`) | `id`, `civId`, `name`, `lab`, `version`, `role`, `status`, `capability`, `alignment`, `autonomy`, `incidents` | As above | `media/media.ts`, `future/risks.ts` | feed, risks (AI takeover), inspector |
| `CivMedia` (`civ.media`, optional) | `polarization`, `misinformation`, `trust`, `freedom`, `online`, `aiResearch`/`aiGovernance`/`aiDefense`, `lastIncident` | Created on first use | `media/media.ts` | politics (unrest, corruption), production (services), stats |
| `CivEthos` (`civ.ethos`, optional) | `key` (11 archetypes), `since`, `strength` | Created on first use | `civilizations/ethos.ts` (yearly, with hysteresis) | research, adoption, building priorities, budget, policies, personality, drift, housing style |
| `Mission` (`civ.mission`, optional) + `missionLog` | `kind`, `since`, `until`, `start`, `target`, `reason`, `assigned` | Created on first use | `civilizations/missions.ts` (emergent; god decree) | research and build multipliers, legitimacy, overview |
| `Arsenal` / `MilitaryState` (optional) | doctrine, progress, launched; land doctrine, weapons, arms race, multipliers | Created on first use | `military/nuclear.ts`, `military/weapons.ts` | war utility, battles, deterrence |
| `CivEnding` (`civ.ending`, optional) | `type` (27 kinds), `year` (= `civ.fell`), `causes[]`, `by` | — | `civilizations/endings.ts`, `killCiv` | history, inspector, endings census |
| `League` (`w.leagues`) + embedded `Team[]` | `sport` (11), `name`, `founded`, `teams` (name, home `settlementId`, rating, titles), `champions[]`, `active` | Entity list check; id counter defaulted | `culture/sports.ts` | terrain layer (arena venue per sport), overview |
| `SportsState` (`w.sports`, optional) | `next` games year, `held[]` (host, medals, boycotts), `cups[]` | Arrays and finite `next` checked, else dropped | `culture/sports.ts` | prestige, relations, feed |
| `CitySnapshot` (`w.album`, optional) | `year`, `civId`, `sid`, names, `pop`, `era`, `tier`, `color`, `emblem`, `ethos`, `cols` (base64 column records) | ≤ 5000 entries, `cols` ≤ 4096 chars, `n` ≤ 256, `#rrggbb` colour; capped at 600 in play | `history/album.ts` (every 50 years) | `rendering/photos.ts` (postcards), Album tab |
| `WorldEndings` (`w.endings`, optional) | tech lead and history, `chemBan`, `lastNuclearUse`, `coolingSource`, `uv`, `log[]`, `cure{}`, `goo[]` | History ≤ 2000, log ≤ 1000 with type strings ≤ 40, cure in 0..1 (≤ 10,000 keys), goo ≤ 100 with radius < map side, finite numbers | endings, catastrophes, nuclear, risks, horrors, overtaking | climate (cooling), yields, feed, tech-lead UI |
| `Horror` (`settlement.horror`, optional) | `kind` (zombie, ghoul, blight), `level`, `since` | Removed every year in observer worlds | `powers/horrors.ts` | settlement mortality (ledger: disease), map |
| `Treaty` kinds (round 4/5) | `visitors` (visitor accord), `arms_control` | — | `economy/visitors.ts`, `military/nuclear.ts` | diplomacy, war utility |

Derived, never stored: feed posts and frames (hashed from event ids), photos (rendered from tiles and records), sprite choices (pure functions in `art/select.ts`). They cannot change the simulation, and tests compare digests to confirm it.

### Planning rule (round 6)

`civilizations/urban.ts` applies a rule when it picks sites. A new home, shop or civic building must leave itself and every built 4-neighbour touching open land: unbuilt land, water, a park, fields or the map edge (`isOpenTile`, `keepsAccess`).

- Industry and energy are exempt.
- A housing crisis (pressure > 1.5) may fill enclosed gaps.
- Upgrades in place are never blocked.
- Cities above 2,000 people aim for one park per 8 residential districts.
- Settings: `BALANCE.streetAccess`, `parkPerResidential`, `parkMinPop`, `urbanAdjBonus`, `enclosedPenalty`, `infillPressure`.

The rule adds no saved state.

### Yearly pipeline

Per civilization, staggered across the year on day `(id·37) % 120` (`sim/civYearly.ts`): ethos → missions → research → economy → politics → **exploration** (round 10: sailing nations send explorers by sea) → diplomacy → military → infrastructure (trade routes: round 10, ports ship by sea when the water-only voyage is cheaper) → space → media → risks → sclerosis → absorption → domestication → expansion. A nation that dies part-way stops there, and the alive check comes before exploration.
World, on day 0 (`sim/simulation.ts`): statistics → trade → species census → evolution → religion → culture → sports → visitors → album → climate → catastrophes → world risks → horrors → tech lead → notables.

## Round 10 contracts

| Contract | Where | Test |
|---|---|---|
| **Power sets:** a world allows `all`, `grounded` or `none` powers. Old saves with `observer: true` load as `none` | `powers/powerSet.ts`, `applyPower` | `tests/powers/powerSets.test.ts` |
| **Pace:** `paceMult(settings, lever)` is exactly 1 unless `pace === 'slow'`. Standard pace adds no RNG draws; the one Slow-only draw is the band joining a village whose land it camps on (`joinSettlement`, round 10 addendum) | `sim/pace.ts` (levers in `bands.ts`, `research.ts`, `urban.ts`, `settlement.ts`) | `tests/sim/pace.test.ts` |
| **New save fields** (`settings.powerSet`, `settings.pace`) are optional and validated on decode; an unknown value refuses the file | `persistence/serialize.ts` | `powerSets.test.ts`, `pace.test.ts` |
| **Developed starts** reach the promised era (prerequisite-ready top-up) | `sim/bootstrap.ts` `developedCiv` | `tests/sim/startEra.test.ts` |
| **Diplomatic past** for era ≥ 9 starts: full contact, two blocs (friends with defensive pacts inside, cold across), and a treaty organization from era 10 except in the Long Standoff | `sim/bootstrap.ts` `seedDiplomaticPast` | `tests/politics/startDiplomacy.test.ts` |
| **Exploration and sea trade:** at most one voyage per nation; voyages and sea routes go over water only (deep ocean needs naval tier 4) | `sim/civYearly.ts` `exploreYearly`, `world/pathfinding.ts` `voyagePath`, `economy/trade.ts` | `tests/population/explorers.test.ts` |
| **Every coefficient has an evidence class**, and the registry is in sync | `config/balance.ts`, `tools/param-registry.mjs` | `tests/config/parameters.test.ts` |
| **Every font named is bundled; every medium meets WCAG AA contrast** | `ui/mediumTheme.ts`, `src/main.tsx` | `tests/ui/fonts.test.ts`, `tests/ui/mediumTheme.test.ts` |
| **Real-world lock (addendum):** a world whose power set is not `all` (Realistic, Observer) holds nothing fictional. `normalizeReal(cfg)` runs before the map is generated (world factory and `createWorldState`); `stripFiction(w)` runs when a save loads; monster spawning also checks `realWorld` | `powers/powerSet.ts`, `ui/worldFactory.ts`, `sim/world.ts`, `persistence/serialize.ts`, `sim/bootstrap.ts`, `ecology/ecology.ts` | `tests/powers/realWorld.test.ts` |
| **Realistic places life only (addendum):** the `grounded` set is exactly `spawn_human` and every `animal_*`; refusals say why; sea animals need water and land animals land | `powers/powers.ts` | `powerSets.test.ts`, `tests/ecology/placedLife.test.ts` |
| **Every technically possible event (addendum):** Realistic opens every law a realistic catastrophe or ending needs (realism `unrestricted`, speculative technology, advanced weapons, disasters, diseases); only the four fictional endings are unrealistic | `config/laws.ts`, `civilizations/endings.ts` | `tests/modes/realEvents.test.ts`, `tests/config/presets.test.ts` |
| **Placing hand (addendum; redrawn 2026-12-25):** visual only, in the colour the player picked (`prefs.hand`, five palettes over the same frames in `art/hand.ts`). `spawn_*` and `animal_*` map to `fx.hand` carrying the placed sprite (`FxSpec.sprite` → `VisualFx.sprite`); the renderer draws it in phases (Reduce motion: one still) and a hover hand for mouse pointers; nothing is saved, digested or drawn from `sim.rng` | `sim/conceptFx.ts`, `sim/context.ts`, `rendering/renderer.ts` (`drawHand`, `drawHoverHand`), `ui/game/Game.tsx` | `tests/rendering/hand.test.ts`, e2e (Chromium and WebKit) |
| **Predators and prey (addendum; task 5 territorial hunting and mature ecosystems):** a predator hunts every prey herd in its territory (`huntReach`); hunters share what each herd can replace (`preyReplaceable`: its growth at its size, at most its yield at half capacity, never below `predationRefuge`) in proportion to need (`huntNeed`: cold-blooded `upkeep`, omnivores `omnivoreMeat`); a fed pack on home ground holds its range, a hungry one disperses through and into its own country (`dispersalTarget`, `predatorDisperseAfter`); natural worlds start with wildlife near capacity (`wildFill`) and predators at about 1% of prey biomass (`predatorPreyBiomass`) | `ecology/ecology.ts`, `sim/bootstrap.ts` `seedWildlife` | `tests/ecology/predation.test.ts`, `scripts/life-audit.ts`, `scripts/wild-audit.ts` |
| **Fuel order (addendum):** power buildings are staffed first, but burn fuel after the month's mining (they used to draw it before, and could stand idle while the nation mined coal) | `economy/production.ts` `settlementEconomy` | `tests/economy/fuelOrder.test.ts` |
| **Resumable long runs (addendum):** `saveCheckpoint`/`loadCheckpoint` go through the save format (RNG synced first, atomic writes); a resumed run equals an uninterrupted one | `scripts/lib/checkpoint.ts` (used by `pace-calibrate`, `modernization`, `events-audit`) | `tests/scripts/checkpoint.test.ts` |

Measurement methods, sample sizes and their limits are in [METHODS.md](METHODS.md).

## Round 11 contracts

| Contract | Where | Test |
|---|---|---|
| **Building condition:** wear each year (faster when rushed), repair below 0.5 of full condition, collapse below 0.12 at 2% a year, housing and output scaled by condition | `civilizations/condition.ts`, `civilizations/urban.ts` (`repairScore`, scaled by share and capped at 1) | `tests/civilizations/condition.test.ts`, `tests/civilizations/startCondition.test.ts`, `tests/civilizations/fundedCondition.test.ts` |
| **Pandemic events:** one `pandemic` event per closed world pandemic that killed at least 20; a pandemic burning for 20 years is force-closed and its later deaths are logged as an outbreak | `population/pandemic.ts` `closePandemics` | `tests/population/pandemic.test.ts` |
| **Founders:** a hand-placed person joins a group within `founderJoinRadius` (3) or founds a tribe; bands within `bandMergeRadius` (2) may merge once a year while under `bandMergeSize` (10) | `population/bands.ts`, `config/balance.ts` | `tests/population/founders.test.ts` |
| **CO₂ emissions term:** `(E − capture) × airborneFraction × emissionToPpm` | `world/environment.ts`, `config/balance.ts` | `tests/world/co2-airborne.test.ts` |
| **Fuel yield:** plant fuel is multiplied by `fuelYieldMult` (15 [S]); per-year drawdown is unchanged | `economy/production.ts` | `tests/economy/fuelYield.test.ts` |
| **Resumable audits:** `CHECKPOINT=<dir>` for `disease-audit`, `events-audit` (modes `empty` and `era10` share one builder, `scripts/lib/eventsWorld.ts`) | `scripts/lib/checkpoint.ts` | `tests/scripts/checkpoint.test.ts` |

## Determinism rules

1. All randomness comes from `sim.rng`, whose state is in `w.rng` and is synced before saving.
2. `sim.cache` holds **derived data only**. Anything that affects a later result must either live in
   `WorldState`, so it is serialized, or be recomputable from current state within the same tick.
   Writing the round-trip test enforced this and found seven violations, each fixed:
   - The yearly site survey moved to `Settlement.sites`.
   - Last year's stock value and money supply moved to `Civ.prevStockValue` and `Civ.prevMoney`.
   - Trade totals moved to `Civ.tradeExp` and `Civ.tradeImp`.
   - Planned road routes moved to `Settlement.routes`.
   - Building-tile lists and live population are now memoized per tick.
   - Fire iteration is index-ordered.
3. Tick-scoped memos (`bldTiles`, `ownTiles`, `livePop`) are rebuilt from current state within a tick and invalidated on every change to the data they mirror. This is checked by bit-identical digests before and after the memo was introduced.
4. The tests check that the same seed and config give identical digests after 60 years. A save at an arbitrary
   tick, mid-month and mid-year, followed by a load gives the same digest every year for the next 40 years,
   including in an industrial-era world (`tests/persistence/roundtrip.test.ts`).

## Population accounting

`population/ledger.ts` keeps cumulative ledgers that are never reset, one for each civilization and one for the world. Every population mutation is recorded under exactly one key:

- births;
- deaths by cause;
- cross-civ emigration and immigration;
- territorial transfer in and out;
- people lost when settlements are destroyed or abandoned;
- people lost in transit;
- cohort↔individual rounding (`resolution`);
- divine intervention.

The boundary of a civilization is its settlements' residents, its band members, its people in transit (agents) and its colonies. Moves inside a boundary are not recorded at that boundary. Because the ledgers are cumulative, statistics store them as series, so any two samples reconcile exactly even after decimation (`explainPopulationChange`).

## Rendering

The renderer is Canvas2D, chosen because a static pixel-art map with chunk caches needs no GPU pipeline and
Safari support is universal. Terrain is drawn into 16×16-tile chunk canvases (LRU of 220, with a 24 px overhang for
mountains and trees). Below 2.6 px per tile it switches to a single overview image. Overlays render into a
4-px-per-tile canvas. Units, vehicles and buildings are tinted with team colors lazily. Traffic is drawn
from real roads, rails and trade routes, and weather from real rain anomalies. Civilization flags are generated from
`civ.emblem` (eight field divisions × twelve charges) and cached as canvases. The UI uses them as data URLs.

**Zone caching (round 7, after WorldBox).**
- **Overview and overlays.** The far-zoom overview (1 px per tile) and the 4-px overlay are pixel buffers. Only the 16×16 chunks ("zones") that changed are repainted, each with one dirty-rectangle `putImageData` (`rendering/pixelCache.ts`).
- **Grow rules.** The overview repaints one extra tile right and down (relief reads the tiles above and to the left). Overlay borders repaint one extra tile on every side.
- **Overlay sweeps.** Overlay modes driven by live statistics also refresh a rolling quarter of the map per pass. Tile-based modes get a slow safety sweep.
- **What marks the map dirty.** `markTile` dirties a chunk, and also the chunk next door when the tile sits on a chunk edge (road joins, shorelines and relief read neighbours). Vegetation and smog redraw only when their drawn look changes (`setVeg`, `setPollution`).
- **Tests.** One test checks every god power and 30-year runs from three eras: every tile whose drawn look changed lies in a dirty chunk. Another checks that incremental pixels equal a full rebuild byte for byte.

**Concept effects (round 7).**
- `sim/conceptFx.ts` maps every god power and every event type to an effect or a stated reason. Disasters and lasting states (battles, sieges, outbreaks, nuclear blasts) emit through the same registry, and no system calls `addFx` directly.
- The renderer draws area rings and sequences, caps identical effects per place, and flashes the screen for the largest concepts.
- Under Reduce motion, effects become still markers and there is no flash.

**Painted disasters (round 11, `src/rendering/disasters/`).**
- Effects named `dis.*` have no sprite: a painter gives the colour of one art pixel from its place, the time and the land there (`art.ts` lists them; `weather.ts`, `ground.ts`, `blasts.ts`, `aurora.ts`). Painters only read the map. `puffs.ts` draws every cloud of smoke, ash and dust, so they share one look; `noise.ts` holds the noise tables.
- `stage.ts` keeps one small canvas for each running disaster: 8 pictures a second, only the part in view, at the pixel size of the map around it (at most 70,000 cells). All painting together takes at most 3 ms of a frame; a picture that needs longer is finished in the next frames.
- A flood, a tsunami and a tornado bring the struck tiles or the path with them (`VisualFx.tiles`, `path`), so the picture covers what the simulation struck. `disasterNames.ts` puts the name over it for four seconds.
- A drought lies on the ground, under people and labels (`layers/dry.ts`), for as long as the weather itself is dry.

**City life (round 7).**
- **Streets.** `rendering/cityBlocks.ts` sizes streets to era street shares, widens districts on simulated paved roads into arterials (divided on highways), and draws future streets as transit decks.
- **Homes and parks.** Homes take 16 forms by district type, era, wealth and inequality. Pocket parks cover what park districts leave short of the era's park share.
- **Traffic and jobs.** `economy/traffic.ts` derives traffic from vehicles per 1,000 people over street capacity, and the vehicles on screen follow the load. `economy/occupations.ts` splits sector employment into 41 named jobs, and nations record job-group shares yearly.

**Foundations (round 11, Part 2.1).** The renderer is split into layers with one owner each, drawn in a fixed order. Measured numbers are in [PERFORMANCE](PERFORMANCE.md#r11-foundations-part-21-measured-at-tasks-11a-and-12); the acceptance record is in [VALIDATION](VALIDATION.md#r11-part-21-foundations).

- **Layers (`rendering/layers/`, `layers/types.ts`).** Each layer has `draw(ctx, view)` and reads only its own sim. The `View` is built once per frame (camera, `tilePx`, tier, close cross-fade, visible tiles, dt, render clock, reduce-motion, quality, DPR). Modules: `ground` (overview or cached map chunks), `close` (close-tier draw, city details), `overlay`, `animated`, `actors` (walkers, herds, bands, agents, armies, monsters), `traffic`, `fx`, `marks`, `screen`, `util`. `renderer.ts` keeps the frame loop, the hooks and the input-facing state.
- **Draw order (`renderer.ts`, `frame()`).** Ground, then close tier, then overlay. Mid and close add animated, close details (close only), walkers, traffic, agents, armies, monsters and weather. Far draws armies only. Then fx, marks, and screen (labels and the flash, in device space). Each pass is timed by `pass(name, fn)`.
- **Painters (`rendering/painters/`).** Pure, DOM-free functions: `paintTile(t, mask, variant)` gives one 32×32 tile (`terrain.ts` ramps and motifs, `water.ts`, `edges.ts` for the 8-bit edge mask). `PainterCache` is an LRU of 1024 tiles, keyed by terrain, mask and variant (0 to 3). Rivers are not tiles: `rendering/rivers.ts` lays each river as one winding line over the painted ground, from the sim's own flow data, and tells the town and field painters which pixels are water. Colours come only from the style-bible ramps (`art/palette.ts`, `docs/design/STYLE-BIBLE.md`).
- **Tiers with hysteresis (`rendering/tiers.ts`).** Far is entered below 2.4 px per tile and left above 2.8. Close is entered at 22 or more and left below 18. Between the bands the tier does not change, so a wobble never flickers. The close cross-fade is timed, not zoom-driven: 150 ms (`stepFade`), instant under Reduce motion.
- **Close layer (`rendering/closeLayer.ts`).** Every visible tile at 32 px, in 8×8-tile chunks baked once into canvases, in this order: painted ground, nature and building sprites at ×4, then the city blocks and landmarks of district tiles. Chunks are invalidated by the sim's dirty flags. Bakes are budgeted: 2 a frame, or 1 at Low. At Low a dirty, already-baked chunk is rebaked at most once per 2 s (`rebakeAllowed`, `LOW_REBAKE_MS`); a never-baked chunk is never held back, so the close view is never blank. Capacity is `max(48, ceil(1.5 × visible))`, recomputed as the view changes, with LRU eviction. A chunk that is not ready is skipped, so the mid terrain under it shows, and ground skips mid chunks that close chunks fully cover.
- **Mid and far.** The mid tier draws sprites, roofs, roads and walls, with people as dots. The far tier draws the overview image plus city silhouettes (`rendering/silhouette.ts`: whole-pixel block skylines in the nation colour, cached per band and era).
- **Pass timing and hooks.** `PassTimes` (`frameStats.ts`) keeps one `FrameStats` per pass. A frame of 1000 ms or more drops its pass samples too (`GAP_MS`). `data-pass-ms` publishes each pass's p95 once a second. `data-frame-p95`, `data-bake-p95`, `data-quality` and `data-tile-px` feed `benchmarks/tier-bench.mjs`. `data-city-chunks` is the number of close-layer chunks drawn this frame (widened at Foundations from city-detail chunks). `data-unpainted` counts visible chunk rectangles that no tier drew; it is 0 while the overview fallback paints.
- **Quality guard (`rendering/quality.ts`).** Quality is `high` or `low`, and changes rendering only (never sim state, `sim.rng` or anything saved). Low halves the ambient walkers, herds, street vehicles and chimney smoke (`lowSkips`, by id hash so the same thing is skipped every frame), thins the ground bake to 1 a frame, and cuts the overlay sweep to a quarter. Auto drops to Low when the renderer's own work p95 (not the presented interval) is over budget for 5 s in a row, and rises to High when it is under 70 % of budget for 30 s in a row. Budgets: 33 ms phone, 16.7 ms desktop (`BUDGET_MS`). A pause, a hidden tab or a gap over 1 s does not count (`idle`, `GAP_MS`). The guard is not ticked when quality is forced, or when the game is paused or hidden.
- **Overrides (`rendering/overrides.ts`, `overrides.manifest.ts`).** Hand-drawn PNGs in `public/sprites/overrides/` replace a code sprite only when its manifest entry still matches and the image is `w × frames` by `h`. The manifest is a bundled module, generated at build by `tools/export-sheets.ts`; there is **no manifest fetch and no runtime network request**. Override PNGs load through same-origin `Image` elements from validated relative paths (`^sprites/overrides/[A-Za-z0-9._-]+\.png$`). Team-coloured sprites cannot be overridden yet (`reason: 'team'`). See [ASSETS](ASSETS.md).
- **Constraint (reworded at Foundations, corrected in the final review).** Rendering never mutates simulation state that is saved, digested or drives history. `sim.fx` is a visual-only effect queue (`sim/conceptFx.ts`): it is never saved, never digested and never touches `sim.rng`. The renderer writes it (`layers/fx.ts`: timers and follow-up effects), and sim emission gating reads it (`conceptFx.ts` `nearby()`, and the `addFx` cap in `context.ts`), so emission counts depend on frame timing. That is visual only.

**WebGL renderer (round 11, hybrid, branch `r11-webgl-art`).** The 2D canvas stays; a WebGL2 canvas sits under it. Measured numbers and the gate are in [PERFORMANCE](PERFORMANCE.md#r11-webgl-renderer-task-10-measured-2026-12-15-branch-r11-webgl-art) and [VALIDATION](VALIDATION.md#r11-webgl-renderer-task-10-gate-and-measurement).

- **Files (`src/rendering/gl/`).** `pick.ts`: the `RendererPref` (`auto`, `webgl`, `canvas`), `pickBackend`, `probeGL`, and `isSoftwareRenderer` (SwiftShader or llvmpipe in `WEBGL_debug_renderer_info`). `backend.ts`: `GLBackend` owns the GL context, the loss and restore handlers, `beginFrame`, `flush` and `endFrame`. `glSink.ts`: `GLSink`, the same `DrawSink` API as the 2D `CanvasSink`, so the layers draw through one interface. `quads.ts`: the quad batcher, `snapRect` and `snapUV` (device-pixel rounding that matches the 2D path). `textures.ts`: `GLTextures`, baked chunk canvases as textures keyed by a version (`canvasVersion.ts`: `markPainted`, `versionOf`, `takeDirty`), with dirty-rect uploads, eviction after 300 idle frames and shelf-packed pages. `spriteAtlas.ts`: the sprite atlas as packed textures. `shaders.ts`: the quad shaders.
- **Pass order in GL mode (`renderer.ts`, `frame()`).** Ground, close tier and overlay draw through `GLSink`. Then animated, close details, walkers, traffic, agents, armies and monsters draw through it too. A batch splits only on a texture change, not per layer: the Task 7 commit title "one batch per layer" overstated this (4 sprite draws for 7 layers at close). Weather, fx, marks, screen labels and the flash stay on the 2D canvas above the GL canvas. In Trade overlay mode the trade routes (2D strokes drawn on the 2D canvas during the overlay pass) appear above the GL walkers, because the 2D canvas sits above the GL canvas. This is GL-mode only; in Canvas mode the walkers draw after the routes and stay above (a ruling at Task 7).
- **Aurora (since 2026-12-25).** It is a painted disaster on the effects layer (below), the same picture in both modes; the GL pass and the sky wash are gone.
- **Choosing the backend.** Settings → Graphics → Renderer: Auto (default), WebGL or Canvas. Auto picks WebGL2 when it is available and the GPU is not a software rasteriser. A masked `gl.RENDERER` without the debug extension cannot be checked for software, so Auto is only as good as the debug string. `data-renderer` on the 2D canvas is the backend selected at construction; `renderer.backend` is what draws the frame now.
- **Context loss.** On `webglcontextlost` the renderer paints on 2D (the ground included) until `webglcontextrestored`. The backend is rebuilt on restore; if the rebuild fails, the game stays on Canvas and logs an error.
- **Sim and save.** The GL layer is render-only. The state hash is unchanged (`scripts/state-hash.ts`).

## Persistence

The `EPCH` binary format is a JSON header (meta, ids, entity arrays, a typed-array table) followed by
4-byte-aligned typed-array payloads. It is wrapped in an `EPZ1` frame with a CRC32 and gzip via `CompressionStream`
when available. Saves live in IndexedDB slots with metadata (name, thumbnail, year, seed, engine and format
version, last played) and a rotating autosave. Export and import use `.epoch` files, and branching copies a slot with
lineage. Corrupt frames (CRC mismatch or failed decompression) raise a typed `SaveError` without touching the store.

Decoding is defensive, because imported files are untrusted:
- Gzip output is capped while streaming, at 256 MiB.
- The array table is validated: known keys and types, aligned in-bounds ranges, exact lengths, and arrays located from the header.
- Map size is limited to 1024, and terrain ids, state shape, entity ids, colours, statistics and territory snapshots are validated.
- Every failure is a `SaveError`.
- Saves are atomic: the transaction is aborted on any synchronous `put` failure.
- `open()` never hangs.
- Round-5 fields (album, sports, endings, world name and seed) are bounded and typed.

**ACID guarantees (round 11, spec `2026-12-04-acid-saves-design.md`).** Each guarantee names what enforces it and the test in `tests/persistence/acid.test.ts` that proves it. The tests run against `fake-indexeddb` in Node, so they prove the store's logic, not what a real browser writes to disk.
- **Atomicity (A).** `SaveStore.write` runs one readwrite transaction over the `meta` and `data` stores, so a slot's bytes and its summary commit together or not at all. `snapshot` stamps the device history, and a failed write restores it. Proven by `a failed save leaves the world's device history unchanged` (A1) and `a meta write that fails after the data write leaves neither record and restores the stamp` (A1, abort after the data put).
- **Consistency (C).** `snapshot` encodes the bytes and takes the slot summary in one synchronous step, so the summary describes the bytes even if the world ticks during the await (C1). `load` compares the stored size with the recorded size and refuses a mismatch as damaged (C2); a record with no byte count loads unchecked. Saving the same world twice gives identical bytes only with a fixed clock, because the device stamp time changes on every real save. Proven by `summary matches the bytes when the world ticks during save` (C1), `a size mismatch fails to load` and `a damaged autosave names the other autosave` (C2).
- **Isolation (I).** `autosave` chooses its slot inside the transaction, after reading both autosave summaries, so two writers cannot pick the same slot. Proven by `two tabs autosaving at once use both slots` (I1). This is a single-process check against one database, not two real tabs.
- **Durability (D).** Every write asks for `{ durability: 'strict' }`. Browsers may ignore the hint, and the request in `requestPersistence` (manual save only) asks the browser to keep the save under storage pressure. Proven by `saves open a strict-durability transaction` (D1). Real disk durability is not tested here; see [SECURITY.md](SECURITY.md).

The production build carries a strict Content-Security-Policy, and the app refuses to run when another origin frames it. See [SECURITY.md](SECURITY.md), which has the 92-threat matrix and the threat model for a future backend.

## Testing

`tests/` holds unit tests (worldgen, tech graph, flags, gesture classification, development) and determinism
and round-trip tests. A stress test runs 300 years and checks bounded growth, the GDP identity and border
consistency. Counterfactual integration tests clone a world exactly, intervene in one copy and compare
(drought, roads, war, legitimacy collapse, cross-border religion, industrial pollution). Every start is
exercised. `tests/security/` holds the security regression tests and static guards over the source tree and CI workflows. `tests/e2e/run-e2e.mjs` drives the built app in emulated iPhone 13 and desktop Chromium, including CSP and framing checks.
