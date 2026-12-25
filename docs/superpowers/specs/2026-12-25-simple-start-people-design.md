# Simple start, new people, hand of light: design

> **As built (2026-12-25), where it differs from this page.** The hand of light was drawn and the owner rejected it, asking for WorldBox's
> hand in other colours. Another game's drawing is not copied here, so the hand is our own simple chunky one in five colours, picked by the
> player in Settings (owner: "All five, player picks"). The options are not remembered between visits. There are no "God mode" tags on
> single options and no hint line under the era slider. Results: VALIDATION §R11 Simple start.

Owner request, 2026-12-25, with a picture from a real phone: "You need to fix all the settings/presets and human and hand sprites in the
game. Use planning. Make sure every single preset and validation is useful." Then: "make it so human sex is randomized at choice, this is
supposed to be a simplistic game with futuristic mechanics and outcomes and beauty of UI."

**Approved by the owner on 2026-12-24** with one addition, "Yes, but with actual moving animations": see section 9. The owner also chose
"Build it all, then show me": pictures of the real game first, and nothing goes live before a yes.

Pictures (sketches, not the game yet), in `docs/images/art/people/`: `sketch-screens.png`, `sketch-people.png`, `sketch-hand.png`.

## Why

EPOCH should be simple to start, beautiful to look at, and lead into a real future. Whatever is on screen has to earn its place.

## What is wrong today (checked in the code and in a phone-sized browser)

- **People.** None of the 52 people drawings is a woman; `Person.female` is never read when drawing. In a tribe every adult forager gets one
  fixed drawing, a farmer with straw hat and hoe (`closeup.ts`, `personSprite`), before farming exists. Members stand on a coarse grid
  picked by hash and are not sorted by depth, so they overlap (`actors.ts`, `drawBands`).
- **Hand.** The open hand does not read as a hand. It drops three copies of one fixed drawing, not the people you placed.
- **New World.** About 30 controls on a page nearly four phone screens long. Map shape and Landmass overlap. Choices that do not apply are
  greyed out instead of absent.
- **Settings that do little.** Quick probe (4 worlds per end, 128 x 128, 30 years where time matters): "Future technology" changed nothing
  from era 10; "Mountains" from lowest to highest moved high ground from 26 to 29 % of the land. Four worlds are few: the audit below decides.
- **Future.** God mode stops before the last, speculative era; Observer also leaves out part of the eras before it. Only Realistic
  reaches everything.
- **Warnings.** "They need dry land" stacks up and covers the choices.

## Approaches, and what the owner picked (2026-12-25)

| Question | Considered | Picked |
|---|---|---|
| New World | Picture first with one closed "More options"; only the basics; keep all and tidy | **Picture first** |
| Placing people | One person or a tribe; also choose the age | **One person or a tribe**, sex and age random |
| Future | Every start reaches it; keep as it is | **Every start** |
| Hand | Glowing hand of light; natural hand; none | **Glowing hand of light** |

## Design

### 1. People
- One body built from parts replaces the separate drawings: woman or man; child, young adult, adult, elder; four skin tones; five hair
  colours and four hair styles; clothes for each of the eight building ages; work and rank as another outfit and tool. The nation's colour
  is the belt or sash.
- A person keeps the same look for life. People of one culture look related: the culture picks the main skin tone, the person the rest.
- The work follows the era: gatherers carry baskets and spears until farming is known.
- Soldiers, rulers, priests, scholars and the fantasy peoples get the same body, so nobody looks out of place.
- Members of a tribe stand apart (never two in one place) and nearer people are drawn in front.
- Size: at most 13 x 17 pixels with the tool, one house pixel per pixel up close, as the style bible asks.

### 2. Hand of light
- Drawn from a small skeleton (palm, thumb, four fingers), so poses blend: closed, opening, open, pointing, flat. Warm gold and white, a soft
  glow, and an arm that melts into light.
- It lets go of the very people you placed, with a few sparks where they land. On a phone it shows when you tap; on a mouse it also hovers.
- Reduce motion: one still picture, as now.

### 3. Placing people
- Two picture buttons: "One person" and "A tribe of about 20". Woman or man is a fair coin; age is mostly young adult. Both are drawn from the
  world's own random numbers, so a replay stays identical.
- One message at a time, above the buttons, never over them. The same warning does not repeat while it is still showing.

### 4. New World screen
- A picture of the real map you will get, made from the seed; "Roll a new world" makes another, with a name. Create uses that same map.
- Three starts as picture buttons, one line that explains the chosen one, one time slider, one closed "More options".
- More options: size, land, mountains, climate, rain, peoples, conflict, disasters, progress (three steps each; land is a list), after a collapse,
  name and seed. Fantasy peoples and alien planet appear only in God mode. Realistic has no progress choice (it is calibrated at Slow).
- Gone, because another choice covers them or they do too little: landmass, ocean coverage, fragmentation, rivers, climate variation, resource
  abundance, biodiversity, empty world, future technology, pace and research speed as separate settings, "Randomize settings".
- "Are you sure?" for a later era stays: the owner asked for it in round 10.
- Scenario worlds: five picture cards that show their goals. No era slider and no options under them, because those could break the goals.

### 5. Settings and world laws
- Settings: sound, headlines, names on the map, reduce motion, autosave. Frame rate, graphics quality, renderer and device name move into a
  closed "Advanced".
- World laws: the same switches with one short line each. The "Balance parameters (for tinkerers)" go: they change every world until the page
  is reloaded, which breaks "same seed, same world".

### 6. The future
- All three starts and all scenarios allow every technology. Saved worlds keep the rules they were made with.
- Measured afterwards: how many worlds reach eras 11 to 15, and when. If the future rarely arrives, that goes to the owner as its own question.

### 7. Proof that every preset is useful
A new audit covers 3 starts, 5 scenarios, every land shape, every option and every law. Rules, fixed before the runs:
- **An option or law** passes when its two ends differ in the thing it is named after, in the named direction, in at least 10 of 12 worlds.
- **A land shape** passes when its own feature shows in at least 10 of 12 worlds (the ring has a hole, the islands are many).
- **A start or scenario** passes when it keeps each promise in its own description and every goal can be reached.
- **What fails** is repaired or removed. Nothing stays on screen because it was there before.

### 8. Also seen on the way
Dry grass meets green grass in straight squares up close. Grass was meant to blend since the style pass, so this is repaired too.

### 9. Movement (the owner's addition)
Movement is real drawing frames and real positions, not a picture that slides.
- **People walk** with a four-step stride (legs and arms swing, the body rises and sinks), stop, look around, blink and go on. In a stop they do
  their work: the hoe, pick or hammer swings, a gatherer bends to the ground.
- **A tribe at rest** strolls: each member has a small place of their own and walks between two spots inside it, so nobody walks through anybody.
  A tribe on the move walks.
- **The hand** breathes: fingers sway a little, the glow swells and fades, and it opens finger by finger through blended poses.
- **Placed people** fall from the open hand to their own spots with arms up, squash on landing with sparks and dust, stand up, look around and
  walk off. They are the same people you can tap afterwards.
- **Screens:** the map picture rolls over to the next world; a small person walks beside the time slider and changes clothes with the era; the
  start cards move.
- Movement is worked out from the clock and the person's number only. It never touches the world's random numbers or its state.
- **Reduce motion:** all of it stands still, in one clear picture.

## Not in this work
New game rules, animals, vehicles, buildings, sound, saving format. No change to how a world plays out, apart from the wider future in new worlds.

## Limits
- WCAG 2.2 AA; touch targets of 44 px; screen readers hear what a tap placed.
- Style bible: nothing copied from another game; own work, CC0.
- Worlds with the same settings stay identical (state hash unchanged). Frame time up close and at medium zoom: no measurable loss.
- Pictures of the finished drawings go to the owner before anything goes live.

## Left to the builder
File layout, how many looks are made ahead of time, how the map picture is computed in the background, exact wording, order of tasks.
