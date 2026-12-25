# Disasters, northern lights and late eras: design

Date: 2026-12-25. Status: approved by the owner 2026-12-25 ("Yes, build it all").

## Why

The owner sent a phone picture with a blue band over the map and asked what it stands for, whether it can be "a more realistic,
themed sprite", and for "complete correct outputs and disasters with correct sprites". Then: "Verify all completed worlds and see
how each era outfolds. Verify correctly themed sprites for everything (professional, highly sophisticated 8-bit). Ask questions".

The blue band is the northern lights, shown for 10 seconds when a solar storm hits. Nothing on the screen says so.

## What was checked (2026-12-25)

- **Start worlds:** one for each starting era (1 to 10), 30 years each. All grew normally.
- **From the first tribes:** three worlds. The eras came in the right order in each. The last era was reached in years 1012,
  about 1500 and 2752. The slowest world lost more than half its people between eras 10 and 15.
- **From Atomic & Space:** three worlds reached the last era within 311 to 556 years.
- **Late eras look alike.** Digital still uses the brick-and-slate home drawings (sprite band c). In a nation at Advanced Future, all
  75 home tiles had been built in an earlier style, so none showed the future drawings.
- **Natural floods hardly exist.** In five grown worlds (about 6,200 years together) there were 170 earthquakes, 76 storms and
  1 flood in the kept events. The flood rule tries 40 random tiles and needs a big river; most grown worlds have none.
- **Disaster drawings:** sand patches for a flood, hats on dry land for a tsunami, one 12-pixel spark for a great asteroid, two
  meteors for one natural impact, no drawing of its own for a natural drought.

## The owner's decisions

1. Northern lights: over the cold lands, far north and far south, with a short message when a solar storm hits.
2. Disasters: redraw them all at true size, correct what they do, and add tornadoes.
3. Digital to Speculative: new colours and newly drawn homes and towers, so each late era looks different.
4. Also: a name label on disasters, animals smaller than houses, less repetitive mountains, era 9 renamed to "Modern".

## Approaches

| Way | For | Against |
|---|---|---|
| **Painters (chosen from the trial pictures)**: code paints each disaster pixel by pixel over the land it hits | True size at any radius; water stays on low land; no repeats; no image files | Must be made fast enough for phones |
| Bigger hand-drawn sprites | Simple to draw | Repeats and hard edges at every radius; cannot follow the coast or valleys (the fault today) |
| Graphics-card effects | Fastest | Needs a second version for devices that use Canvas, and both must match |

## Design

### 1. Disaster painters

- New folder `src/rendering/disasters/`: noise tables, the painters, and a stage that keeps one small canvas per running disaster.
- A painter gives the colour of one art pixel from its place, the time and the land there. It only reads the map. Colours come from
  the master palette.
- The stage paints at most 8 pictures a second per disaster and at most 2 pictures per frame, and uses 2-pixel cells when the map is
  far away. Reduce motion shows one still picture.
- Both renderers use the same picture, because the effects layer already lies on top of the map.

| Disaster | What is seen |
|---|---|
| Flood | brown-green water fills low ground, houses stand in it, then it drains |
| Tsunami | the sea draws back, one foaming front runs in from the shore, then flows out |
| Earthquake | one branching crack across the area, with dust |
| Eruption, great eruption, supervolcano | ash column, spreading cloud, lava, falling ash; size from the real radius |
| Thunderstorm and rain | several dark clouds, slanting rain, lightning; the rain power has no lightning |
| Hurricane | a turning spiral with a clear eye |
| Blizzard | white cloud, blowing snow, snow settling on the land |
| Tornado (new) | a dark funnel with flying debris that travels along its path |
| Meteor, asteroid | burning rock, blast, shock ring, smoke ball, scorched ground; size from the real radius |
| Airburst | fireball high in the air, shock ring, no crater |
| Nuclear blast | flash, mushroom cloud, shock ring |
| Drought | pale cracked ground on open land, softly edged, for as long as it lasts |
| Solar storm, superflare | the northern and southern lights (part 2); a superflare's are redder and larger |
| Gamma-ray burst | a bright star and a violet wash over the half of the world that is hit |

Lightning, wildfire, the sickness haze and the electronic pulse stay sprites and are redrawn where the check found faults.
Drawings that nothing uses any more are deleted.

### 2. Northern lights

Green curtains with a pink lower edge and violet tops hang over the coldest band at the top and bottom of the map. They are part of the
map: they move and zoom with it. If neither band is in view, the label under the top bar still tells the player.

### 3. Name labels

A small label in the game's pixel font ("Flood", "Solar storm") stands above the disaster for about 4 seconds. Disasters without a place use
the same label under the top bar. At most three at once. Text contrast is at least 4.5:1. The news feed stays the text for screen readers.

### 4. Corrected effects (new worlds play out differently: ENGINE_VERSION 0.7.0)

- **Floods:** a natural flood starts at a real river in a wet region. It covers ground no higher than the river bank, never hills or
  mountains. The god power says "This ground is too high to flood" when there is no such ground.
- **Tsunamis:** only from the sea. The power works on the sea or within reach of a coast; elsewhere it says "Tap the sea or a coast".
  The wave stops at high ground.
- **Deaths** from floods and tsunamis follow the share of the town's land that is under water, so a town on high ground loses nobody.
- **Flood water** drains again (today the mark stays on the map for ever, unseen).
- **Tornado:** a natural disaster on flat, mild land and a new god power. It destroys buildings and trees along a narrow path
  about 6 to 10 tiles long. The simulation applies the whole path at once; the drawing travels along it. It strikes as often as each of the
  other natural disasters, which keep their present rates.
- **One picture per strike:** an impact plays one meteor. Great eruptions and supervolcanoes get an entry, and the test that checks
  every event has a drawing also finds event names chosen by a condition.

### 5. Late eras

Each late era becomes its own style, for homes, terraces, flats, towers, shops and offices, up close and at medium zoom:

| Era | Look |
|---|---|
| Digital | pale grey and blue glass, flat roofs with solar panels |
| Near Future | white walls, planted roofs and terraces |
| Advanced Future | white domes with cyan light lines |
| Spacefaring | silver capsules, masts, amber lights |
| Speculative | violet crystal spires with a soft glow |

Older homes, shops and offices in these nations are drawn renewed in the new style. A few old ones stay (about a third at Digital,
none at Speculative), so a town keeps some of its past. This is drawing only: the simulation's buildings do not change.

### 6. Other repairs

- **Animals** use the same pixel size as people and houses, up close and at medium zoom. A cow is about half as tall as a house.
- **Mountains:** peaks of different sizes, tall inside a range and low at its edge, off the grid.
- **Era 9** is called "Modern" everywhere it is shown.
- **Sea:** the not-yet-drawn part of the map gets the same sea colour as the drawn part (the lighter block in the owner's picture).
- **Smoke** from works becomes thin, light wisps.

## Not in this round

Storms that travel, new sounds, new disasters other than the tornado, and rebalancing how fast the eras pass.

## How it is checked

- Tests first for every rule: floods stay low, tsunamis start at the sea, a high town loses nobody, a tornado stays on its path.
- A picture of every disaster on a real map, at far, medium and close zoom, on phone and desktop size; and of all five late capitals.
- The events audit must count every natural disaster at least once, floods and tornadoes included.
- Three worlds grown again from the first tribes to the last era; the balance runs and the preset audit again.
- Speed: a painter picture takes at most 4 ms on this computer, and the medium-zoom frame time with a hurricane is at most 1 ms
  above today's. The noise-table trial took 0.6 ms for a 200 x 200 picture (three lookups each, no shading).
- The full gate as in earlier rounds: types, unit tests, build, browser tests and accessibility in Chromium and WebKit, both
  renderers compared. Nothing goes live before the owner's yes.

## Left to the builder

Exact numbers (bank height, wave reach, tornado damage, the dryness at which a drought shows) are set from measurements and written in
`docs/PARAMETERS.md` with their class.
