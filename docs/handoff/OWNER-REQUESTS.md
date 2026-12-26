# What the owner asked for, and where it stands

Checked on 2026-12-24 and 12-25 against the code, the tests and pictures of the running game, not against older notes. "Live" means on
the public site (`cac3f7f`, 2026-12-25).

| Asked | State | Evidence |
|---|---|---|
| Repair of buildings, "validate all" | Live | VALIDATION §R11 owner decisions of 2026-12-14; the later answer "Keep it as it is": STATUS 25 |
| "fix the frame-error freeze and autosave message" | Live | `d57b65b` |
| "fix the spacing and adjust road concepts, should not all be square and exactly the same size/spacing" | **Was not good enough.** Before: 14 to 21 % of city blocks from era 6 on still had a street on all four sides. Live now: 3 % | `13fb812`; `docs/data/round11/art/town/squares.txt` |
| The same request, outside the towns | **Was missed.** Quarries were one copied drawing on the same spot of every tile (445 in one world), some on the road. Live now: quarries side by side are one open pit with an uneven rim, a building on about one tile in four, none on a road; mines, lumber camps, pastures and farmhouses each stand on their own spot | `src/rendering/fields.ts`; `tests/rendering/pits.test.ts`; picture `docs/images/art/town/quarries.png` |
| "nature and buildings to look further themed ... for each era" | Live | VALIDATION §R11 Style pass |
| "shade and shadow them with theming and attention to detail" | Live | VALIDATION §R11 Style pass |
| "fix the oceans, grass and mountains to blend each other more gracefully" | Grass, mountains and shores: live. **Oceans were half done:** deep sea met open sea in a straight line. Live now: every darker water fades into the lighter one | `src/rendering/painters/edges.ts`; `tests/rendering/edges.test.ts` |
| "make sure the mountains, grass, water and nature blend in with cities" | Live. The nation's border was a solid band along the sea, over houses; now there is no line along the open sea | `src/rendering/pixelCache.ts`; `tests/rendering/pixelCache.test.ts` |
| Hand "more realistic ... along with animations", then "Fix both" | Live, but the owner does not like it: a new one is built (below) | STATUS 24 |
| "Should trees/grass be that lively and large, as well as sprites" | Live: house scale, calm meadow green, lighter nation colour | VALIDATION §R11 Art review |
| "C. House scale", for the last drawings that still had the old big pixels | Live: airport, air base, spaceport, building sites, ruins, craters and the volcano | `tests/rendering/closeCoverage.test.ts`; picture `docs/images/art/town/house-scale-rest.png` |
| Police stations redrawn | Live | STATUS 18 |
| "realistic road, building/yardage structure ... Downtowns should be structured similarly to real life" | Live | Plan `docs/superpowers/plans/2026-12-23-town-plan.md`, tasks 1 to 6 |
| "verify each city has a random but realistic layout as well" | Live and checked twice, on nine grown worlds each time. With factories at the edge: 436 towns, no two with the same streets, no dead ends. Two of my own lines do not pass everywhere: in two era-10 worlds 93.4 and 94.0 % of the streets are connected (the line is 95; the rest is mostly cut off by water or mountains), and in 12 of 243 larger towns the few outer blocks have more street than the centre | `docs/data/round11/art/town/town-audit-0.5.0.txt`, before the factories `town-audit.txt`; picture `docs/images/art/town/eight-towns-0.5.0.png` |
| Factories "Yes, at the edge" | Live (`5d7d4e8`). Balance on 24 worlds per start era: no loss of people shown. Two of sixteen comparisons are worse: output 5.3 % lower at era 10, living standard 1.8 % lower at era 1. The famine, building condition and game mode rules pass | `docs/data/round11/art/town/balance/README.md`; VALIDATION §R11 Town plan |
| "vehicles are incorrectly sized" | Live | `a9c5302`; `tests/rendering/vehicleSizes.test.ts` |
| "Why did the streets go back to being square" | Live: quarters with long blocks, winding streets in early eras | `13fb812` |
| "Fix rivers first" | Live: every river is one winding line from its spring to the sea, wider with the water it carries, with banks, open mouths and bridges; houses stand beside it, not in it | `src/rendering/rivers.ts`; `tests/rendering/rivers.test.ts`; picture `docs/images/art/town/rivers.png` |
| Nation borders up close: "Thinner with dark edge" | Live: half as wide, solid, with a dark edge; zoomed out as before | `src/rendering/borders.ts`; `tests/rendering/borders.test.ts`; picture `docs/images/art/borders.png` |
| "fix all the settings/presets ... Make sure every single preset and validation is useful" | Live. 24 choices and laws, 39 promises and goals and 16 land shapes were each tested on 12 worlds against rules written before. "Rebellions" and four land shapes failed and were repaired; everything passes now. Settings that did too little are gone | VALIDATION §R11 Simple start; `docs/data/round11/presets/` |
| "human ... sprites" | Live: women and men, four ages of life, skin and hair, clothes for every age, work and rank; everybody walks, rests and works | `src/rendering/looks.ts`; picture `docs/images/art/people/people.png` |
| "make it so human sex is randomized at choice" | Live: one person or a tribe; woman or man is a fair coin | `src/population/bands.ts`; `src/ui/game/founders.ts` |
| "hand sprites", then "use the exact Worldbox hand with differing colors", then "All five, player picks" | Live: a simple chunky hand of our own in five colours, picked in Settings. The other game's drawing itself is not used: it belongs to its makers | `src/rendering/art/hand.ts` |
| "futuristic mechanics and outcomes" ("Yes, every start") | Live: every start and scenario can reach every technology | VALIDATION §R11 Simple start, "Does the future arrive?" |
| "actual moving animations" | Live: a four-step walk, rest, work, the fall from the hand and the landing; the map picture rolls, a person walks beside the time slider | `src/rendering/stroll.ts`; plan `docs/superpowers/plans/2026-12-25-simple-start-people.md` |

### Disasters, northern lights and late eras (2026-12-25 and 12-26)

"Built" means on the branch `r11-disasters`, not on the public site yet.

| Asked | State | Evidence |
|---|---|---|
| "What is this blue waving light supposed to stand for? ... a more realistic, themed sprite" | It was the northern lights of a solar storm. Built: green curtains over the cold ends of the map ("Over the cold lands"), with the name "Solar storm" | `src/rendering/disasters/aurora.ts` |
| "complete correct outputs and disasters with correct sprites" | Built: every disaster is painted on the land it strikes, at its real size. Floods run along rivers, tsunamis come from the sea, volcanoes erupt by themselves | VALIDATION §R11 Disasters |
| "Also add tornadoes" | Built: by nature and as a power | `src/world/tornado.ts` |
| "unsure if I like that volcano concept ... Or the nuke ... fitting the theme but animated consistently" | Built: both drawn anew; every cloud is made of the same puffs, everything moves at 8 pictures a second | `src/rendering/disasters/puffs.ts` |
| "make sure all the disasters actually complete something (damages, etc.)" | Built and measured: each disaster against a twin world that was spared | `scripts/harm-audit.ts`; `docs/data/round11/disasters/harm-era8.txt` |
| "Make sure posting and news is available and not too fast" | Built: every disaster is told with its toll; messages and headlines stay as long as they take to read; an open feed holds still | `src/history/newsStrip.ts`; `tests/history/newsStrip.test.ts` |
| "Is the news/feed still era-relevant? ... how it was backgrounded/themed (quill, stone, etc?)" | Yes: eight looks from painted rock to hologram. Built: each now has a picture of its own | `src/ui/shared.tsx` (`newsIcon`) |
| "Verify all completed worlds and see how each era outfolds" | Three worlds from their first tribes and one start for each era | `docs/data/round11/disasters/eras/` |
| Late eras: "New colours and buildings" | Built: five styles, Digital to Speculative | `src/rendering/art/future.ts` |
| "Name label on disasters, Animals smaller than houses, Less repetitive mountains, Rename the Early Modern era" | Built, all four | `disasterNames.ts`, `layers/util.ts`, `midDecor.ts`, `techData.ts` |

## Open, and why

- **Speed at medium zoom** ("Accept on the average, re-measure later"): needs a quiet computer or a real device (STATUS 19).
- **The last eras are hard on their people:** in three grown worlds 9 to 44 % of the people are lost between Digital and Speculative, by warming and hunger
  (STATUS 31). Older than this round; found while watching how each era unfolds.
- **Clean power saves little**: about 2 % of a warmed world's emissions over three years, on the live version too, not the 5 to 38 % written in
  round 10 (STATUS 27). Found while checking the tests; the cause is not known.
- **Medium zoom has less room:** 14.6 to 15.2 ms of work a frame where the version before it needed 12.1 to 12.7 (the limit for 60 frames a second is
  16.7). It still holds 59 on this computer.
- **A real phone:** nothing here has been measured on one (STATUS 21). Settings → Show frame rate on the live site.
- **Mint and stock exchange** did not appear in the grown world that was checked (STATUS 20).
- **Building condition, rule B1 at era 1** stands as a recorded failure; the owner chose "Accept, redesign B1 later".
- **Last step of the round** (CLAUDE.md): the GitHub Actions audit is done; the one package update (Vite 8.4.6) is live (`a828c99`, 2026-12-24).
