# Sydney — city plan (draft)

Drafted 2026-12-18 on his ask. Fourth city (`docs/CITIES.md`). Nothing here is built: three mock screens and a plan to
react to. The mock screens are painted by `npm run cities` from the game's own pixel helpers, not by the game.

![Sydney, a screen per stage](../concept/board-sydney.png)

| Stage 1 — morning | Stage 2 — dusk | Stage 3 — night |
|---|---|---|
| ![](../concept/city-sydney.png) | ![](../concept/city-sydney-2.png) | ![](../concept/city-sydney-3.png) |
| The promenade: one very long handrail, a surf shop, a kicker | The long way down: sandstone steps, the down-rail, the pool's edge | The ferry wharf on two decks, the gangway up |

## The twist: long rails and the way down

**The balance city.** The longest grinds in the game, many of them dropping, and whole stages that run downhill to the
water. Where New York asks "can you get up there" and Austin "can you keep the line going", Sydney asks "can you stay on".

## What stands on the street, and what it is in the rules

| Thing | In the rules today | New? |
|---|---|---|
| Promenade handrail, 500–900 px long | `long-rail` (380–520 today) | A longer cap, and balance that holds up over it: see below |
| The long down-rail | `downrail`, longer and shallower, joined end to end (`Feature.join`) | Tuning of an existing pattern |
| Sea-wall coping, the ocean pool's edge | `long-ledge`, recessed or blocking | Art only |
| Surf shop, chip kiosk, ice-cream cart | `store` | Art only |
| Ferry wharf: two decks of rail, a gangway between | `double-decker` with a sloped join, or `apartment` reskinned: the gangway is the fire escape's stair | Art only: a third `fireEscape()` skin |
| Lifeguard tower, pines | Scenery behind the line | Art only |
| Sandstone steps | The foot of a hill (T-24d); with Barcelona's stair rule, a real stair | Shares Barcelona's mechanic if it is built |
| Streets that run downhill for a whole act | Hills today go up and come back down (`HILL_TOP` 60) | **Yes: see below** |

## What is new

1. **Long rails that stay fair.** Balance gets harder the longer a grind lasts (`balanceTimeRamp`, fatigue). His 2026-12-07
   word that rails are right was about rails of today's length; a 900 px rail is 5–6 s on it. To settle on a test course
   before any stage: a per-stage or per-rail ease on the ramp, or switch-ups that reset it, or steadier-balance pick-ups
   placed before the long ones. A feel change: one ID, one switch.
2. **A stage that descends.** Ground that drops across an act and does not come back, so the camera follows the street
   down (`cam*`, `Level.terrain`). The view and the rules already take any `Slope`; what is missing is the layout
   (`hillTops` lays hills, not descents), the backdrop reaching further up as the camera drops (each layer "must reach
   the bottom of the screen at any camera height": here, the top), and speed on long descents (`slopeSpeed` is tuned for
   short hills: a 2,000 px drop would run away). Wants its own test course.
3. **Water.** Behind the sea wall, as a layer of its own with a slow shimmer (two frames, no shader). Looks only.

## Three stages

| | Stage 1 — Promenade | Stage 2 — Down to the water | Stage 3 — The wharf at night |
|---|---|---|---|
| Time | Clear morning | Dusk, the ferry's lights on | Night, the fun pier's wheel lit |
| Leans on | Very long flat rails, copings, kickers on to rails, shops | The descent: down-rails joined into one line, steps, the pool's edge | Two-deck wharves, gangways, long rails over barriers |
| Length · checkpoints | 14,500 · 2 | 19,500 · 3 | 25,500 · 4 |
| Difficulty (`minD`–`maxD`) | 0 – 0.35 | 0.15 – 0.7 | 0.35 – 1 |
| Finale | The longest rail on the stage, a pick-up at its far end | Three down-rails with gaps between: one line to the water | `triple-decker` wharf, gangway, `rail-over-barriers` |
| Pick-ups | 6: steadier balance before each long rail | 7 | 8, three on upper decks |
| New patterns | `promenade-rail`, `coping-run` | `descent`, `down-line`, `pool-edge` | `wharf`, `gangway` |

Its own star, if stars go that way (`docs/STARS.md`, set T2): **stay on one rail for 4 seconds** (5 and 6 on stages 2 and 3).

## Art to paint (`src/game/art/sydney.ts`)

| Layer | Sydney |
|---|---|
| Sky | Clear blue morning; pink dusk; a blue night |
| Far | Glass towers and a needle tower, an arch bridge, a sail-roofed hall on its point (original shapes) |
| Mid | **The harbour**: water with a shimmer, a ferry crossing now and then |
| Near | The far shore's low roofs and pines; at night the pier's wheel |
| Wall | A sandstone sea wall with a glass-and-steel balustrade, the water seen over it |
| Tags on the wall | Fewer: this is a clean city. Stencils on the kiosks: ROLL, SALT, SOUL, G'DAY |
| Look (`CityLook`) | Bright steel rails, sandstone and white copings, timber boardwalk in place of concrete, teal and cream shops |
| Title card | Harbour blue → white; yellow and orange lettering |

**Time of day (2026-12-18, T-40, built for New York and Austin):** the city is painted once, at dusk, and supplies `hours` — a grade and a sky for its day and its night — like the other two (`art/cities.ts`, `art/daytime.ts`). The three stages above run day, dusk, night.

## Order of work

1. **A test course for long rails** (`?course=rails`): three lengths, three ways of keeping them fair. He plays; one is kept.
2. **Art and stage 1** on the flat: needs only that answer.
3. **A descent test course**, then stage 2.
4. **Stage 3** on the wharf blocks: art over rules that exist.

Sydney can start before Barcelona's plaza is built; it shares only the stair.

## Open questions for him

1. Long rails: how long is fun? The mock shows 660 px flat and 710 px dropping; today a `long-rail` is 380–520 and the longest joined line about 516.
2. Should a whole stage run downhill, or is "many down-rails on Austin-style hills" enough of a descent?
3. Is "the balance city" the right twist for the fourth city, given balance is what new players struggle with most (S18)?
   It could swap with Mexico City if it should come later.
4. The skyline is recognisable on purpose, as in Barcelona. Close enough, or more invented?
5. Morning for stage 1: with Barcelona's stage 1 that makes two daytime stages. Welcome, or keep to dusk and night?
