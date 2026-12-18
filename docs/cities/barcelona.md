# Barcelona — city plan (draft)

Drafted 2026-12-18 on his ask. Third city after New York and Austin (`docs/CITIES.md`, his order of 2026-12-03). Nothing
here is built: three mock screens and a plan to react to. The mock screens are painted by `npm run cities` from the game's
own pixel helpers, not by the game.

![Barcelona, a screen per stage](../concept/board-barcelona.png)

| Stage 1 — day | Stage 2 — dusk | Stage 3 — night |
|---|---|---|
| ![](../concept/city-barcelona.png) | ![](../concept/city-barcelona-2.png) | ![](../concept/city-barcelona-3.png) |
| The plaza: marble ledges on two levels, the tiled bench | A raised plaza, its stair and the handrail down it, a café to thread | An apartment block with iron balconies on three floors |

## The twist: ledges and steps

New York is height, Austin is flow. Barcelona is **the plaza city: ledges, and ground that steps**. More ledges than
rails, at several heights, and for the first time the street itself has two levels with a stair between them.

## What stands on the street, and what it is in the rules

| Thing | In the rules today | New? |
|---|---|---|
| Marble ledge, long and low; a second one stepped up behind it | `ledge`, `long-ledge`, `ledge-under-rail`; recessed or blocking by `layLedges` | No. A marble paint in the city's `look` |
| Tiled wavy bench | A ledge whose top rolls a few px: looks only (the rule stays a flat ledge) | Art only |
| Iron balcony block, three floors, a stair on the wall | `apartment`, `apartment-tall`, `apartment-tower` (T-29), reskinned: bars in place of fire-escape grating | Art only: a second `fireEscape()` skin |
| Bar or bakery with an awning | `store` | Art only |
| Newsstand kiosk | `store`, narrower | Art only |
| Café tables under a parasol | A cluster to dodge: `cones` in the rules, drawn as tables | Art only; hitbox to check against the art |
| Orange trees in tubs | `shop-tubs` (recessed tubs, T-32d) | Art only |
| **Raised plaza with a stair and a handrail** | Not possible today | **Yes: see below** |

## The one new mechanic: a plaza (high road, low road)

`docs/TERRAIN.md` pieces 2 and 3, which he approved as concept art on 2026-12-04 ("the new road stairs look right") and
which were never built: the hills of T-24 came instead. Barcelona is the city that needs them.

- **What it is:** the pavement rises a storey part of the way along (a ramp or a hill of the kind Austin has), runs level
  as a plaza for a few screens, and ends in a **stair down** with a handrail. Ride the rail down, jump the stair, or
  bump down it and slam (TERRAIN.md's rule: rolling down stairs is a slam, so the rail and the jump are the point).
- **Cheapest honest version:** the plaza is a long, deep *ledge you can roll on*. `Level.terrain` already carries ground
  height by segment (`Slope`, `baseY`); a stair is a slope the rules treat as a drop: steep, short, no rolling. The
  handrail is today's sloped rail (`downrail`, `Feature.join`).
- **What it costs:** a rule for the stair (slam on rolling, T-37's clear landing after it), the bot taught to take the
  rail or jump (`core/bot.ts`), `review` taught what a stair is, the view drawing a stepped segment
  (`GameScene.drawTerrain`). A feel change: one ID, one switch, golden runs added.
- **If he would rather not:** Barcelona works without it as a ledge city on Austin's hills, with stairs painted as
  scenery behind the street. It would play like Austin in other paint; the plaza is what makes it its own.

## Three stages

Lengths and checkpoints follow the two cities built (`core/stage.ts`): 14,500 / 19,500 / 25,500 with 2 / 3 / 4 checkpoints.

| | Stage 1 — Plaça | Stage 2 — Steps | Stage 3 — Eixample at night |
|---|---|---|---|
| Time | Bright day | Dusk | Night, strung bulbs |
| Leans on | Long marble ledges, ledge behind ledge, the tiled bench, kickers on to ledges | The plaza and its stairs (two or three of them), handrails down, cafés to thread | Balcony blocks on three floors, ledges under rails, stairs with barriers after them |
| Difficulty (`minD`–`maxD`) | 0 – 0.35 | 0.15 – 0.7 | 0.35 – 1 |
| Finale | `ledge-rail-above`, then a balcony block | A double stair: rail, gap, rail | `row-houses` of balcony blocks, a stair, `kicker-to-high-rail` |
| Pick-ups | 6, on the upper ledges | 7, two past stair rails | 8, three on third floors |
| New patterns | `marble-steps` (three ledges rising), `bench-run` | `plaza`, `stair-rail`, `stair-gap`, `cafe` | `balcony-block` in three shapes |

Its own star, if stars go that way (`docs/STARS.md`, set T2): **ride a handrail down a stair** on stages 2 and 3; **five
different ledges in one combo** on stage 1.

## Art to paint (`src/game/art/barcelona.ts`, with `austin.ts` as the model: about 700 lines)

| Layer | Barcelona |
|---|---|
| Sky | Mediterranean blue by day; peach and violet at dusk; deep blue night with stars |
| Far | A hill with a mast, a many-spired church with a crane beside it (original shapes, no real building copied) |
| Mid | Chamfered apartment blocks, shutters and small balconies, terracotta cornices |
| Near (behind the street) | Low roofs with washing lines and water tanks, palms |
| Wall | Ochre stucco arcade with a band of tile; arches lit from inside at night |
| Tags on the wall | VINGA, HOLA, PLAÇA, ROLL, SOUL, GRIND, BCN |
| Look (`CityLook`) | Marble ledges, pale stone pavement in small tiles, dark iron rails, red-and-cream awnings |
| Title card | Sky blue → peach; yellow and red lettering |

Also: a pin on the menu's map (it is drawn as "soon" today), the city in `City` and `CITIES` (`core/stage.ts`), words for
the how-to card if the stair rule lands.

**Time of day (2026-12-18, T-40, built for New York and Austin):** the city is painted once, at dusk, and supplies `hours` — a grade and a sky for its day and its night — like the other two (`art/cities.ts`, `art/daytime.ts`). The three stages above run day, dusk, night.

> **Step 3 is built (2026-12-18, 0.41.0):** plazas drawn as the mock-up has them (a stone platform over a level road, tiled band, lamp strings, orange trees) and laid on stage 2 (three) and stage 3 (four), each ending in a stair, with a handrail or bare. Not yet played.
>
> **Step 2 is built and waits to be played (2026-12-18, 0.40.0):** the plaza and stair on the test course PLAZA, in the cheapest honest version below (the plaza is raised ground, 48 high; a stair is 96 long); the balcony blocks, tiled bench and café are Barcelona's own.
>
> **Step 1 is built (2026-12-18, 0.39.0):** the art and BARCELONA 1–3 on today's rules. Steps 2 and 3 are next.

## Order of work

1. **Art and three stages with no new rule** (stage 2 on hills in place of plazas): `barcelona.ts`, three `StageDef`s,
   `bake`, `retarget`, `review`, `stageshots`. Playable in a few sessions; this is how Austin went.
2. **The plaza and the stair**, on a test course first (as STEPS and SLOPES were), behind a switch.
3. **Stage 2 re-laid on plazas** once he has played the test course, and stage 3 given its stairs.

## Open questions for him

1. Plazas and stairs: build them (step 2), or ship Barcelona as a ledge city first and add them after?
2. Rolling down a stair: a slam (TERRAIN.md), or a rough ride that costs speed and the combo?
3. Day for stage 1, as drawn: the first daytime stage in the game. Right, or keep every city at dusk and night?
4. The far skyline is recognisable on purpose. Close enough, too close, or should it be more invented?
5. Wall words: Catalan, Spanish, or the crew's own as in New York?
