# Story bible

Each line is tagged. **LOCKED** = the user said so (with the date). **PROPOSED** = Claude's suggestion, safe to
build placeholders on, never to be treated as decided. **OPEN** = needs his answer.

## Premise

- **LOCKED 2026-11-29** — Four skaters are a crew that rolls together. There is a skate competition they want to win.
- **LOCKED 2026-11-29** — The emotional model is *PaRappa the Rapper*: someone working to get better so they can
  reach a goal. Light, funny, sincere. Problems get solved by learning something and believing you can do it.
- **LOCKED 2026-11-29** — The one with something to prove is **whoever the player picks**. The other three back them up.
- **LOCKED 2026-11-29** — Look: the game's 16-bit Genesis style ("think Sonic"). Cutscenes use zooms, pans and dynamic angles.
- **LOCKED 2026-11-29** — The skates are aggressive skates with an H-block between the middle wheels, and they get shown off.
- **LOCKED 2026-11-29** — The crew rides **mixed setups**, one per skater.
- **LOCKED 2026-11-29** — The intro is a ~30 s title sequence: fast cuts, no dialogue.
- **LOCKED 2026-11-29** — H-block skates appear in cutscene art only for now; the approved in-game sprites stay as they are.
- **LOCKED 2026-12-03** — Setups: CRUZ flat, ROB hi-lo, MARIA anti-rocker, SHEA freestyle ("these are good assignments").
- **LOCKED 2026-12-03** — Each skater's skates look different from the others', as if they bought different brands. Cutscene art only; in-game characters unchanged for now. Brands are invented, never real ones.
- **LOCKED 2026-12-03** — On an anti-rocker setup the two inner wheels are roughly 70% the size of the outer ones.
- **LOCKED 2026-12-15** — The crew's names are **CRUZ, ROB, MARIA, SHEA** (until then RIO, DEX, NOVA, TANK, in that order). Same four characters, looks and stats; ids in the code follow the names, and an old save or recording that says `rio` still finds CRUZ (`skaterIdNow` in `core/skaters.ts`). Logs and notes written before this date keep the old names.
- **TENTATIVE 2026-12-03 (his words: "tentative names")** — The crew is **SK8ATX**. The comp is **Global Grind**. Use them everywhere; expect them to change.

## The crew (from `src/core/skaters.ts` — names, looks and stats are already in the game)

| | In the game today | Rides (LOCKED 2026-12-03) | Something to get better at (PROPOSED, Q-05) |
|---|---|---|---|
| **CRUZ** | All-rounder. Pink beanie | Flat — does a bit of everything | Good at everything, great at nothing: has to find a style of their own |
| **ROB** | Fast, sketchy on rails. Green mohawk | Hi-lo — built for speed | Slowing down enough to lock a grind |
| **MARIA** | Big air. Puffs | Anti-rocker — small grind wheels | Committing: lands big, bails when it counts |
| **SHEA** | Locked-in grinds. Backwards cap | Freestyle — the whole middle is grind block | Leaving the ground |

Because the lead is whoever you play, each skater's "thing to get better at" is the same story told four ways.
The stats already say what each one is bad at; the story can simply make that the point.

## The goal

- **TENTATIVE 2026-12-03** — The comp is called **Global Grind** (it replaced the placeholder CURB CROWN). The name suggests a world tour, which fits a chapter per city; whether it is one event or a tour is still open (Q-02).
- **PARKED by him 2026-12-03** — What winning means to them (Q-04): "parking this for now, will think on it". Do not press; do not write chapters 3–5 until he brings it back.

## Shape of the story (PROPOSED — detail in `ARC.md`)

Each city in `docs/CITIES.md` is a chapter: arrive, meet a local who is the best at one thing, learn it, use it.
That is PaRappa's teacher-per-stage structure laid over the city plan that already exists, and the city plan
already teaches in order (basics → speed → ledges → long balance → everything under pressure).

## Open questions

- ~~Q-01 Crew name~~ — SK8ATX, tentative (2026-12-03).
- **Q-02** Comp name is Global Grind, tentative. Still open: is it one event at the end, or a tour with a stop in each city?
- ~~Q-03 Setups~~ — locked 2026-12-03.
- **Q-04** *(parked by him)* What do they want it *for*? (Respect, a sponsor, saving their spot, beating one rival crew, just to say they did.)
- **Q-12** *(parked by him 2026-12-03: "unnamed for now, will likely make up some brands later")* Invented brand names for the four skate makes.
- **Q-05** Is each skater's weakness the right "thing to get better at"?
- **Q-06** Is there a rival crew, or is the obstacle always the skater's own skill?
- **Q-07** A mentor per city (PaRappa-style teachers), or does the crew teach each other?
- **Q-08** Do cutscenes have words? Wordless like the intro, caption cards, or speech bubbles?
- **Q-09** A catchphrase — the crew's "I gotta believe"?
- **Q-10** Portraits: the busts in the intro are placeholders. Keep this direction, or a different face style?
- **Q-11** When does the intro play — every launch (skippable), first launch only, or after idling on the menu?
