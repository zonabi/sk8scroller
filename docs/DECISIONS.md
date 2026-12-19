# Decision log

Newest first. Keep entries to a few lines: what, why, what would change our mind.

## 2026-12-18 — The string lights are rails (T-41e, 0.43.0)
His word: "can we make it possible to grind rails on the string light like in Barca level 3? That would be so cool".
A string of lights is now a rail in the rules (`skin: 'lights'`), and every plaza of a stage opens with one, 336–432 long.
- *All or none.* The scenery strings are gone from the plaza's backdrop (orange trees stay): if one string could be
  ground and the one behind it could not, nobody could tell which. Whatever looks like a string of lights can be skated.
- *34 up, not overhead.* A real festoon hangs over your head; one that high (60 is all a jump clears) would need
  something to climb from, and the generator only counts a rail under 36 as the street's line (cover, bots, the review).
  So it hangs at chest height between lamp poles: reached by a plain jump from the plaza. Overhead strings reached from
  a ledge are the next step if he likes this one.
- *Level, not sagging:* the line you grind has to be the line you see.
- BARCELONA 2 and 3 laid out again for it (seeds 1101 and 2835, re-baked, targets 29000 and 31000, golden runs replayed):
  the fourth layout of stage 2 today. The PLAZA test course is unchanged (its layout is fixed in code and has recordings).

## 2026-12-18 — His notes from the phone, upright (0.42.0: UI-14, T-37b)
- *Crew screen:* the tags and the two buttons sit higher (the rows start 38 art px higher and the buttons take less of the
  spare height), and the logo upright is the 64 size, not 72 — on both screens, since the top bar is one bar.
- *A skater's screen:* no "< crew" link. A tap on any tag there, picked or fanned, goes back and picks nobody. That takes
  away swapping skaters by tapping the fan: it is two taps now (back, then the other tag); the arrow keys still swap.
- *Intro, upright:* the bands above and below the film carry a slanted-stripe pattern in the game's dark purples with taped
  edges, and the logo stands in the top band, stepping aside while the film's own title logo is up. "skip" and "tap for
  sound" went from 11 to 20 on a phone (14 elsewhere), brighter, with a bigger skip target.
- *T-37b, a third-floor drop.* His run: off a third floor on BARCELONA 2, onto an obstacle. The stage obeyed T-37 to the
  pixel — the tower's rail ended 473 before a ledge, the rule's landing (329) plus half a second (143) — so the rule was
  too short, not broken: from 216 up the camera is up there too and the street comes into view late. Now a rail 150 or
  more up keeps `dropHigh` (2) times the seconds clear: a full second after the furthest landing. A layout switch, so
  every stage was re-baked (those with third floors moved: what follows a block stands further on); BARCELONA 2 needed a
  new seed (1769) because its tall block no longer fitted before the finale; targets re-worked (bcn2 24500). Not checked
  against his recording — his runs can only be pulled on his Mac. Would change our mind: his next run off a third floor.

## 2026-12-18 — Barcelona's cycle-lane humps, as scenery (T-41d, 0.41.1)
His word, with two photographs: the "Rollie Pollie pill shaped lane dividers" of Barcelona's cycle lanes, "have them come
in and out here and there". Built as a strip on the road — a white line off the kerb with black humps banded in white —
that the view lays in stretches (two blocks of 240 m-ish in five, by the world's grid, so a stretch is always in the
same place) on level road in every Barcelona stage and on PLAZA. Scenery, not obstacles: the skater is on the pavement
and the road is not a place in the rules; making them something to hop would move three baked stages. Offered to him.

## 2026-12-18 — Full plazas on the Barcelona stages (T-41c, 0.41.0)
His words after opening PLAZA: "I don't really see full plazas like the mockups", then "let's build out the full plazas on
the Barca stages", and of the stair: the back wall "steps instead of smooth ramp like we fixed on street slopes". He was
right on both: 0.40.0's plaza was a hill with different paving. Now a plaza is drawn as the mock-up has it — a stone
platform with a tiled band, standing over a road that stays level; its ramp is a wedge of the same stone, its stair the
platform's end; lamp strings and orange trees along its back — and the wall comes down a stair on the slant.
- *Looks only, by a mark.* `Slope.plaza` says which ramps are a plaza's; the rules never read it. Hills stay sheared street.
- *On the stages through the hills' own code.* A stage's `plazas` turns that share of its raised stretches into plazas
  (48 up, three patterns on top where there is room, a stair down: 60% with a handrail). No dice are thrown on a stage
  without it, so New York and Austin are untouched (bake: "as generated").
- *BARCELONA 2 and 3 were laid out afresh* (new seeds 306 and 116, searched with `tools/seedsearch.ts` against the review
  and the stage tests; re-baked, targets 25000 and 28000, golden runs replayed). Stage 2: three plazas, 1600–2350 long,
  two handrails and one bare stair; hills there went from 0.6 to 0.85 so that plazas are a third of the stage. Stage 3:
  four, two of each. Buildings cannot stand on a plaza, so the last third of each (no plaza: the finale) carries them.
- *Decided without him:* rolling down a stair is still a slam on the stages (`stairSlam` 1, his answer pending); the first
  stair a player ever meets on BARCELONA 2 has a handrail, the bare one is the second.
Would change our mind: his play — a bare stair mid-stage may be too much before he has said slam or rough ride.

## 2026-12-18 — Plazas and stairs, as a rule on a test course (T-41 step 2, 0.40.0)
His go ("proceed w steps 1 and 2"). TERRAIN.md's pieces 2 and 3 in their cheapest honest form: a plaza is raised ground
(48, by the ramps that exist), not a second road beside the first; a stair is a `Slope` marked `stair`, 96 long in 8
steps, drawn as steps. Three ways down — the handrail, a jump, or rolling — and rolling is the question put to him as a
switch: `stairSlam` on (the default, TERRAIN.md's rule: the rail and the jump are the point) is a slam, off is a rough
ride that costs 40% of speed and the combo. Choices made for him, all in BACKLOG: 48 high so the slowest skater clears a
stair with a held jump from a standing start; the handrail has a level lead-in (a rail that only slopes falls away as fast
as a jumper and could barely be landed); a stair slam is its own bail reason; the camera looks down 260 px before a stair
(on a phone the landing was off the screen until after the jump). On the course `plaza` only: no stage, pattern or
recording moved. Would change our mind: his hands on the no-rail stair (the window is 0.15–0.25 s at starting speed).

## 2026-12-18 — Barcelona's own blocks, bench and café (T-41, 0.40.0)
Art only, through two optional fields on a city's look (`block`, `dress`) so New York and Austin draw to the pixel as
before (checked by hashing every feature sprite of every stage before and after). The balcony block is stucco with
French doors, iron balconies and an arcade; the tiled bench goes on some recessed ledges, chosen by the feature's id at
draw time so the baked stages hold nothing new, and its top is straight — only a tiled back rolls behind it — because
what you land on has to be exact; a cone is a café table and a barrier a chalk menu board, on the obstacle's own
footprint. Not done: chairs beside the tables (every cone in a city shares one texture: a small change in `textures.ts`
would allow table-and-chairs).

## 2026-12-18 — Barcelona, step 1: its art and three stages on today's rules (T-41, 0.39.0)
His go ("let's build Barcelona and Sydney as proposed… each city needs its own flavor"), in the plan's order. Built by a
second agent against the time-of-day contract and checked here: `art/barcelona.ts` (sky, hill and spires, shuttered
blocks, an ochre arcade wall with a tile band and a mosaic panel, palms; marble ledges, small-tile pavement, dark iron
rail posts), `hours` for its day and night, and BARCELONA 1–3 (day · dusk · night; 14,500 / 19,500 / 25,500) laid from
patterns that exist, weighted to ledges, baked, with targets from `retarget` (21,000 / 24,000 / 31,500). The review is 0
errors and 0 warnings on all nine stages and the six shipped ones are untouched. **Not yet Barcelona's own:** the balcony
blocks are New York's fire escapes in stucco colours, there is no tiled bench or café, and no plaza or stair — step 2,
on a test course, behind a switch. Until then it plays as a ledge city on Austin-style hills, as the plan said it would.
Learned for the next city: paint under the re-lighting's lamp line (CLAUDE.md, Cities), or the walls glow at night.

## 2026-12-18 — The smooth logo is in the game (UI-13, 0.39.0)
His yes to the mockup ("I like the smooth logo so implement that"). One picture, 428 × 480, 19 KB after cutting it to 200
colours, written into the page for the loading screen; the game takes its texture from that image and does not fetch a
second copy. The menu shows it at the pixel logo's size and place. The intro is a 640 × 360 film shown with hard pixels, so
the title's logo is not in the film any more: the scene marks its sprite `over: 'logo'`, the engine leaves it unpainted when
the player asks for such sprites, and `IntroScene` lays the picture over the film at the screen's own sharpness, following
the slam. The pixel logo stays as the fallback and for the offline film tools. Not changed: the app icon (the pixel mark),
which he has not mentioned.

## 2026-12-18 — Stars are a ladder, flawless is a crown (T-27f, 0.38.0)
His pick from `docs/STARS.md` ("let's start with the first proposed set 'Ladder'. I like the concept of 'no restarts' and
flawless being an extra crown"). The flawless first star was earned on 2 of 37 runs while the third was nearly free. Now:
no restarts · five pick-ups · the score, and no bails earns a crown shown on the results sheet, the title card and the
stage's ticket. Behind `starSet` (on trial; scoring only, a run's path is the same). Saves are v4: a star already earned
moves to where its goal now sits, and a flawless run already made keeps its crown and counts as the first star. Not
re-based: the score targets, on his standing word. Would change our mind: the first star now being given away (nearly
every finisher), or the crown going unnoticed — `npm run stagestats` will say after a week of runs.

## 2026-12-18 — Time of day: one city painted at dusk, re-lit for day and night (T-40, 0.38.0)
His call ("incorporate the time of day into the existing cities and all new ones"): a city's three stages run day, dusk,
night. Repainting 2,200 lines of city art twice over was not on; every colour in it is written into its painter. So a city
stays one set of painters (dusk, as both were) and `cityArt(id, time)` re-lights it: a sky painted for the hour, and one
colour grade over the skylines, the block behind, the wall with its pieces, the street and every feature
(`art/daytime.ts`). Warm bright pixels are kept at night (lit windows) and turned to glass by day in the backdrop only:
on the street they are lane paint and signs. The skater, pick-ups and HUD are not re-lit. Cost: a second and third set
of a city's textures, painted the first time a stage at that hour starts (behind its title card). What a grade cannot do:
new lamps at night, long shadows by day. New York 1 and Austin 1, the stages he knows best, are now daytime: his eye
decides. Each city's two grades and skies are data (`hours` in `art/cities.ts`).

## 2026-12-18 — A smooth logo, as a mockup first (0.38.0, nothing in the game)
He finds the pixel logo "too pixelated" and asked to try a regular-resolution one. Drawn from his own source drawing in the
same lockup (`docs/concept/retro-sk8/smooth/`, `final/tools/smooth.py`), shown beside the pixel one and over three menu
screenshots. Not in the game: his rule that designs are reviewed before they are built, and a smooth logo in a pixel
world is a look he should see first. Building it means a picture file in place of `art/logo.ts`'s pixel rows (the menu,
the intro's title, the loading screen).

## 2026-12-18 — The first rail holds still and shows the meter working (UI-12, 0.37.0)
His idea after 0.36.0: "sort of pause the player when they first land a rail, and animate the balance meter left and right
to show how it works". The tips alone ran past a new player at speed. Now the run holds on a new player's first lock-on: the
needle drifts to one side and comes back with the button that does it lit, then the other side (4.1 s), then "your turn"
and a balance button rolls on (or 3 s pass). Once more on the rail after their first fall if they have stayed on none; never
for the tutorial's graduates, a bot or a replay. A balance button from the first second ends it early, for a player who
knows. It is the view not stepping the sim: no rule, no switch, recordings unchanged, and what is pressed meanwhile is
thrown away. Would change our mind: testers reading the hold as a freeze, or mashing through it.

## 2026-12-18 — Always behind the rail that fronts a recessed ledge (0.37.0, third try)
0.35.2 put the skater behind the rail while on the ledge, 0.36.0 kept them there until past the rail or down on the street;
he still saw a pop ("the skater is always behind the rail, the whole rail length before during and after ledge"). The rule
is now about the place, not what the skater is doing: inside the span of such a rail (`findZone`, a skater's half width
wider) they are drawn just behind it, on the street and in the air too, so the layer only ever changes at the rail's ends
where nothing crosses them. On a deck of the street's line (that rail, a rail above) they are on it, in front. The depth is
just under the rail's own, so decks further back stay behind the skater. Awnings and balconies are not such rails: they
were already behind.

## 2026-12-18 — A new player is coached in the run itself, by tips, not by easier rules (UI-11, 0.36.0)
The first tester new to the game (S18) slammed 24 times before AUSTIN 1's first checkpoint: off rails in 0.8–1.8 s, half
the time with no balance input at all. The card and the tutorial both teach it and both can be skipped. Chosen: say it when it
happens (`game/coach.ts`) — how to balance at each lock-on until three rails are stayed on, the cause after a slam a few times
each — in the tutorial's own lettering and words. A tip stays 3.2 s because a new player's grind is over before it can be
read. Kept per device beside the save (`sk8scroller.coach`), not in it: no save migration, and it is about the hands, not the
skater. Not chosen: an easier first rail or easier balance at level 1 — rules he has called settled, on one player's evidence.
Would change our mind: the next new testers still losing a dozen lives on the first rails with the tips on screen.

## 2026-12-18 — A run the device held back is not evidence about the picture (ER-P4a, 0.36.0)
His iPhone, 12-16 and 12-17: five runs at 23–25 fps, 100% slow, our code 2.1–2.7 ms (Low Power Mode's signature), and the
picture went Z3 → Z2 on the first of them. Worse than the soft runs: each step down doubles the clean runs asked to climb
back, so a phone often in Low Power Mode stays soft longer every time. Now a run with 97% or more of its time in slow frames
and our code under 3 ms changes nothing (`deviceHeld`), and the clean runs already counted are kept. A device that is merely
too slow still draws some frames on time and steps down as before; one that is held five runs running steps down once
without the count rising. Settings says "Running slow?" after a held run. The 97% is a guess from six runs of one phone:
would change it if a tester's weak device reads as held, or a Low Power run reads as slow (`npm run replay -- --perf`).

## 2026-12-18 — The skater stays behind the rail from the recessed ledge until past it (0.36.0)
His word after playing 0.35.2: "they should stay behind the rail". `GameScene.draw` now keeps the skater at the back depth
from locking on to a recessed ledge until they are past the end of the last deck that stands in front of it
(`railEndBeside`), on the street, or on another deck — the rail itself included, which is the front deck. A slam off the
ledge falls behind the rail too. Looks only. Would change our mind: the step forward at the rail's end reading as a pop.

## 2026-12-18 — Room on the sheets; pause and settings as paper stickers (UI-10, UI-05, 0.36.0)
His note of 12-16 ("many of the UI screens need more space and padding around items"), taken to the screens the menu pass
left: the results sheet is 14 art px clear of the screen and its contents 16 clear of the paper, with its buttons 16 lower
sideways; the HTML sheets are 18 px clear of the edges. Pause and settings were dark full-screen sheets with their titles in
the corner; padding them meant drawing them as cards, so they took the how-to card's look (UI-05, on his list). On a phone
held sideways the pause sheet's four lesser buttons sit two by two so nothing scrolls. A sheet under another is hidden
(`.panel:has(~ .panel)`) now that the top one is not opaque. A first launch's how-to card is the short one: the pads and the
basics, the tutorial offered in a line; the whole card is the menu's.

## 2026-12-18 — On a recessed ledge the skater is behind the rail too (0.35.2)
0.35.1 put the recessed ledge behind the rail in front of it but left the skater grinding it in front of that rail: he asked
how it looked, saw both as stills and chose the consistent one ("it looks fine for them to be behind it"). While
`s.grind` is a recessed ledge the skater is drawn at depth 7.5 and the shadow at 7 — above the ledge (6.5) and the shops,
under every deck on the street's line — and back at 20 / 15 the frame they leave it, so hopping off the ledge's end they come
forward onto the street. Sparks stay in front (one graphics for all of them). Looks only. A depth changed mid-run needs the
world layer to sort again: `World.setDepth` (setting `depth` on the object alone does nothing — that is how the first mockup
of this came out identical to the game). The rail's bar crosses the skater at the neck for that stretch; would change our
mind: if on a phone at speed that reads as losing the skater, the other fix is not to lay a rail in front of a recessed ledge.

## 2026-12-16 — A recessed ledge is drawn behind the rail in front of it; room on the menu; the app icon (0.35.1)
- **Depth.** His note: a recessed ledge "renders in front of the rail, when clearly the rail is in front". The stacked-deck
  rule (the higher of two overlapping decks is further back and a shade darker) was written before ledges could be set back
  against the wall (T-32b/e): it put a 48-high rail behind the 16-high recessed ledge under it, posts and all. Now a recessed
  ledge is drawn at depth 6.5 — behind every deck on the street's line, in front of the shops — and no longer counts as a deck
  in front of anything, so the rail keeps its own brightness too (`recessed()` in `GameScene.ts`). Looks only. Five pairs on
  the six stages (nyc3 ×2, atx2, atx3 and one on a hill). A *blocking* ledge under a rail is unchanged: it is on the street's line.
- **Menu spacing.** His note: things ride too close to edges and to each other, and no tag need be bigger. The crew's tags are
  one size (desktop 0.94, phone sideways 1.18, upright fitted to width and height), pitch 150 on a desktop; the picked one is
  still lifted 8 px and straightened, because the arrow keys need something to show where they are. The skater's screen keeps
  `EDGE` (20 sideways, 16 upright) from the screen's edge. The top bar's own margins are the approved mockup's and were left.
- **App icon.** The mark alone (cut from the logo's own pixels, `src/game/art/mark.ts`, not bundled into the game) on the
  banner's fade over the whole square, with a block shadow; `npm run icon` writes three committed files, each on its own grid
  at a whole multiple (128×4, 96×2, 90×2). Full-bleed and square because iOS cuts the corners itself.
- **Intro title:** the 72 logo, centre at y 52 (was the 96 at 62).

## 2026-12-16 — RETRO SK8: how the logo is kept and shown (UI-09, 0.35.0)
- **The logo is pixel rows in code, one picture per size** (`src/game/art/logo.ts`: 96, 72, 64, 56), not a PNG and not one
  picture scaled: a pixel logo scaled by anything but a whole number smears, and the art convention is "painted in code at
  boot". The rows are the source: a pixel is changed by changing a letter. Costs 33 kB of source, about 3 kB gzipped.
- **One logo, three users.** The menu takes a texture (`logoTex`), the intro takes the `Pix` (cine may import `game/art`),
  and the loading screen — plain HTML, up before any script — gets the same picture written into `index.html` as a PNG data
  URI at build time (`logoInPage` in `vite.config.ts`). No second copy to drift.
- **RETRO's capitals** were a typeface brought down to the grid, ragged at 64 and 56. They are now block letters built on the
  grid per size (stem, bar and counter chosen for each), and each letter sits a fixed distance under the banner's stepped top
  instead of being sheared 3°: whole pixels, and parallel to the edge by construction. All four sizes were redone so they
  are one design; he approved the 96 with the stand-in, so this is his to confirm. The scratch that did it is
  `docs/concept/retro-sk8/final/tools/caps.py`.
- **On the menu one logo pixel is one art unit**, on every layout: that is Z canvas pixels, always whole. The mockups' "3
  device px" on phones comes to the same thing at Z3. The size differs per layout instead (72 upright, 56 phone sideways, 64 else).
- **The skater's screen** (no mockup, his word): the top bar is the crew screen's and does not move; the picked tag hangs
  under the logo, "< crew" went under "held by", and the map starts higher where the small centred title used to be.
- **Tag colours live in `core/skaters.ts`** (`colors.tag`, `tagLine`) beside the skater's other colours, so a new skater is
  one row. The rules never read them.
- **Loading screen:** the slap-in is kept on the logo (transform and opacity only), the drips are gone with the lettering,
  and it no longer waits for the fonts. Would change: his answer to the open question.
- **Not renamed:** every `sk8scroller` identifier (save and storage keys, repo, Pages address, collector, package name).

## 2026-12-15 — The game's sound ignores the iPhone's silent switch (0.34.1)
His note: "sound didn't work on phone until I turned off silent mode — I don't think I should have to do that". A web page's
WebAudio is "ambient" to iOS and obeys the switch; `navigator.audioSession.type = 'playback'` (Safari 16.4 and later, set in
`Sfx.init`) makes it play like a game or a video. It covers every sound in the game, not only the intro.
**The cost:** a playback session does not mix — music playing from another app stops when the game makes its first sound.
The mute in settings is now the only way to play silently. Would change our mind: testers who play with their own music on.
The score's level came down 3 dB the same day (0.74 → 0.52 on its bus): "a bit too high".

## 2026-12-15 — The end of a stage is a paper sheet, and a star earned before is not shown as lost (UI-06, 0.33.0)
- **Ink on paper, like the skater's sheet**, not white lettering over the dimmed game: it is the same information the menu
  shows (stars, best, level, next unlock), so it wears the same look, and the two read as one place.
- **A star this run missed but an earlier run earned** is drawn grey with a ring and "(got before)". The save keeps it; the
  old screen showed it dark, which read as taken away.
- **The level bar is the pay-off, not a line of text**: "+132 xp" was the last item of a row of five. The bar fills from where
  the skater stood; on a level-up it fills from empty in the new level and the line under it names the new trick.
- Stars land with the pick-up sound a step higher each. No flash, no shake. Would change: his ear, or if 0.3 s apart is slow.
- The buttons moved 10 px down sideways (266 → 276) to clear the sheet; upright they are on the deck as before.

## 2026-12-15 — The menu's small lettering on a phone, and the tag without HELLO (UI-08, 0.33.0)
His note after the first play of 0.29.0 on a phone. Two scales now: `fs` (×1.25, as before) for the lettering that was
already big enough and `fl` (×1.6) for links, captions and labels. Everything that grew is still fitted to its box with
`setScale`, so a long stage name shrinks rather than spills. The tag's header is 44 tall (was 30) for name and style; the
style is yellow because paper-on-red read pink. Desktop and tablet sizes are unchanged but for the tag.

## 2026-12-15 — The blocking ledge's face is etched, a motif per city (T-32f, 0.33.0)
He asked for "a subtle design etched on the side". Cut marks (the face 34% toward ink, a lit pixel under each) rather than
paint, so it stays stone and does not compete with the graffiti; in step with the pavement's 40 px joints so a long ledge
reads as slabs. A motif that would run off an end is left out whole. Looks only: no rule, no layout, no recording moves.
Would change: if it reads as busy at speed on a phone, drop the side rules first, then the lines.

## 2026-12-15 — Second stars are not re-based on his runs (S17)
`npm run stagestats` says his Mac scores are 2.4× the targets and a new skater's about 1×. He is the strongest player in the
data and most of the gap is the trick list a level-10 skater has. His call: wait for testers. What to look at when there is
data: the score ÷ target by player level, not by player.

## 2026-12-15 — The stages' ledges are the two STEPS designs, recessed early and blocking late (T-32e, 0.32.0)
His note: "replace all the current ledges with a mix of the new designs - some recessed and some blocking". Read as the two
trial ledges of the STEPS course (T-32a stepped pavement = blocking, T-32b set back = recessed), on the six stages only.
- **Not half and half.** Turn about along the whole stage was built first: it left every last third with about half its
  things to clear (New York 1: 1.4 · 1.2 · 1.8 per 10 s became 1.0 · 0.8 · 0.9) and the review warned that difficulty no
  longer rose — the thing set 2 was built for. So: recessed in the first third, blocking in the last, turn about between.
  The finales are exactly as hard as they were (New York 1 now 0.7 · 0.8 · 1.8); the openings are easier.
- **A post-pass, not new patterns** (`Level.layLedges`, after the tubs): only `step` is set, so nothing moves, no id or
  pick-up changes, and with `stageLedges` off the generator lays the old stage — which is what recordings from before it
  replay on (the stored stages only fit the switch on). The endless courses keep the plain block: he said the city stages.
- **Planter steps keep their plants** (a recessed planter, or the blocking one it was); **hill ledges are always recessed**
  (the stepped pavement is painted from the street's slabs at street level).
- Bots: no bot ever hit a ledge's face, so `npm run sim` is the same line for line and no second star moved. That also means
  the bots say nothing about whether this is easier for a person; his recordings do (5 of his 14 ledge slams would not have happened).
- Golden runs: 18 stage bot runs added under today's defaults (`npm run golden -- --add t32e`); the earlier ones carry the
  tuning from before and hold the switch-off path.
- What would change our mind: his word on the stepped pavement (he found it "a bit weird" on STEPS), or openings reading as too easy.

## 2026-12-15 — Ruleset 2: the old behaviours are retired (ER-A1, 0.31.0)
His go: "Yes proceed w A1 and yes keep your suggestion switches". What that turned into:
- **Deleted, each frozen at its default:** 20 on/off switches (`railTrickPicksGrind`, `allSlotsFromStart`, `fakieEnabled`,
  `airTurn`, `railEndJump`, `railDrop`, `apartments`, `kickerJump`, `distancePoints`, `stageBlocks`, `pickups`, `groundLines`,
  `stageHills`, `planters`, `stageSet`, `starPickups`, `grabHold`, `comboDistinct`, `starFlawless`, `starCombo`), the `LEGACY`
  table, stage set 1 with its pools, `layOutStage`, `layOutPool`, the first hill and pick-up placers, `scoreTargetWas`, the
  `STAGES` proxy, `legacyLevel` on tricks. `level.ts` 1,680 → 1,422 lines, `stage.ts` 306 → 187, the two big test files
  3,331 → 2,868.
- **Kept as switches on his word:** `portrait`, `touchLayout`, `planterTubs`, the STEPS trial ledges. **Left by my choice:**
  `stageBaked` (new, and the bake tool's way to the generator); the view-only switches `viewFill`, `padColors`, `soundSet`
  (no rule reads them, no recording depends on them, and taking them out is view work with nothing to verify it but stills);
  every numeric knob whose 0 still means "off" (`coyoteMs`, `pushBoost`, `rushMs`…): those are tuning, and the panel still
  offers them.
- **The first star is a flawless run, full stop.** `starCombo(def)` stays as a function because the bot reports measure the
  ×4/×5/×6 goal; it is no longer a star.
- **Which recordings replay.** A recording now carries `ruleset`. One without it is taken as ruleset 2 when it was played
  with every retired rule switch at its frozen value (`RETIRED`, `rulesetOf`) — in practice a run on the defaults from 0.27.0
  on. All 22 of his runs from 0.27.0–0.27.4 replay to the same score, so his recent play is not lost; about 180 older runs in
  `runs/` are ruleset 1 and replay only on the tag `v0.30.0`. The star switches are not in `RETIRED`: a star is worked out
  after the run and decides nothing a replay checks.
- **The golden set was seeded again:** 30 bot runs through the game's own recorder (`npm run golden`: 12 on the endless and
  test courses, 18 stage runs to the finish by the climbing, collecting and variety bots, skaters and levels turned about)
  and 8 of his runs (three on the iPhone, five on the Mac; all six stages; one quit early). The 105 old ones are in the
  tag. Bot runs are weaker evidence than human ones — a bot never presses late or mashes — so human runs of ruleset 2 should
  be added as they come.
- **Evidence that no rule moved:** `npm run sim` prints the same report line for line before and after; `npm run bake` says
  all six stored stages are still exactly what the generator lays; `npm run retarget` finds every second star current.
- What would change our mind about epochs: needing to compare play across them often. Then keep a `tools/` script that checks
  out the tag into a worktree and replays there, rather than carrying the old rules again.

## 2026-12-15 — The review's second batch: baked stages, tuning passed in, stage art painted up front, a careful save (0.30.0)
- **ER-A2. A baked stage is used only while the layout switches are what they were at the bake** (`LAYOUT_KNOBS` in
  `core/baked.ts`: stage set, blocks, hills, planters, tubs, pick-ups, ground rails), the seed is the stage's own and
  `stageBaked` is on; otherwise the generator lays it out, as before. Physics knobs are deliberately not in that list, though
  the generator reads them for landing room (T-37): a shipped stage stays put when a feel number moves, and the bots and the
  review say whether it still plays. `stageBaked` has LEGACY 0, so every recording made before today replays on a generated
  stage: all 105 golden runs do. **Procedural levels are not given up** (he asked): the generator is the authoring tool
  (`npm run bake`), the endless courses are generated every run, and an unbaked stage plays straight from its seed — so a daily
  or random stage is a `StageDef` with a seed and nothing stored. No test compares baked data with the generator: that would
  fail the day a pattern changes, which is the day baking is for; `npm run bake` reports drift instead, and re-baking is by name.
  Stars are kept when one stage is re-baked (it is still that stage); `npm run retarget` moves its second star and DECISIONS
  should say so when it does. What would change our mind: wanting hand-edited stages — then the data wants an editor, not a tool.
- **ER-A3. The sim's tuning defaults to the live `CFG` object itself, not a copy**, so the tuning panel and every test that
  assigns to `CFG` work as they did, and only a sim handed its own tuning is independent. The view still swaps `CFG` for a
  replay (it reads view knobs from it in many places); the analysis code (`core/review.ts`, `core/replay.ts`) still reads the
  live values. A test plays two sims under different rules step for step against the same two run alone.
- **ER-P1. A stage's textures are kept for the whole scene and across a retry, and dropped when another stage or course
  starts** (a tag of stage id and layout). Measured in headless Chrome: New York 3 holds 68 feature textures from the first
  frame to the last (99 features: cones and barriers are one each, plain rails share by shape); before, each was painted and
  uploaded as it scrolled in and removed half a second after it left. Not measured: what this does to frame times on his
  devices — his next stage recordings will say. No atlas yet: with `maxTextures: 1` each texture is still its own draw call.
- **ER-D3. The save stayed in `src/game/storage.ts`** (pure functions, tested; moving it to `core` buys nothing while the
  lint already lets tests reach it). A blob put aside is never overwritten by a later one: the first is the one worth having.
- **ER-A1 was not done: it is the one item of the batch that is big and risky** (his rule). It ends replaying old recordings
  on `main`. The card in BACKLOG says what to ask him.

## 2026-12-15 — The menu is two screens of the same pieces; progress belongs to the skater (0.29.0)
His notes: the level is tied to the skater chosen; the select screen loses the level, the course sticker and the footer; after
picking a skater their tag slides aside, the others fan out behind it, and the space shows the skater's numbers and a map of
cities. Choices made without asking, each easy to change:
- **Everything earned is per skater: XP and level, best score, and each stage's stars and best.** He said "points and stats";
  stars went with them because the map on a skater's screen would otherwise show stars that skater never earned, and because
  18 stars a skater is four times the game for free. An old save's progress goes to the skater it had picked (`migrateSave`).
  What would change our mind: testers reading the fresh stars on a second skater as lost progress.
- **A tap on a tag opens that skater's screen; SKATE! on the first screen still starts a run** with the skater and stage the
  save has, so a returning player is one tap from skating and tools that press SPACE still work. After a run the menu comes
  back on the skater's screen (`lastMode`, kept for the session only).
- **The course sheet is gone.** The map is the picker: a pin per city, three tickets under it. The endless and test courses
  are a place on the map, the SKATE LAB, so they have "an area" without sitting beside the stages.
- **Three cities are on the map as "soon"** (Mexico City, Barcelona, Sydney, from `docs/CITIES.md`), on a dotted tour route.
  It promises them; take them out of `PLACES` in `map.ts` if that is more than he wants to promise.
- **Best score as a leaderboard, first step:** each tag carries its skater's best, the crew's best wears a #1 star, and the
  corner says who holds it. All local. A real board is T-20.
- **Skater ids changed with the names** (`cruz`, `rob`, `maria`, `shea`); `FORMER_IDS` in `core/skaters.ts` carries the old
  ones, so the 105 golden recordings and every tester's save still find their skater.
- The how-to card became a paper sticker (red band, ink line, tape) because the dark sheet was what read as a different
  app; pause and settings still wear the dark sheet and are the next candidates. The tuning panel moved under settings.

## 2026-12-14 — Intro revision 8 came to main as one commit, not a merge
The review branch `intro-midlayer` carries four mp4s (80 MB) in its history; merging it would put them in main's for good. So main got the branch's files (`src/cine`, the tools, the boards) in a single commit, and review videos are now filmed to `shots/` or sent to him, never committed. The branch is spent.
The shop in S01 is a cutscene-only shop handed to the game's painter (`prop(…, { shop })`), so the game's shop list did not change; the one line added to in-game art is the letter G in the sign font, which no game shop uses.

## 2026-12-14 — A frame that is one step long is one step: snap, don't blend (T-35b, 0.27.4)
T-35a's first run settled it. His Mac in Safari, AUSTIN 1 on 0.27.3: 637 of 4397 frames uneven (319 with no step, 318 with
two), about nine a second for the whole run, on a frame clock that was clean (avg 16.67 ms, 3 frames over 25 ms) and with the
accumulator on the edge of a step in every 10 s window. Chrome on the same laptop ran at 120 Hz, a step every other frame, no
two-step frame. So the stutter was ours, not his laptop's. It did not fade later in the run as he had felt; his screen is too
close to 60 Hz to drift off the edge. Three ways out were put to him: (A) count a frame within 1 ms of a whole step, half a
step or two or three steps as exactly that (`snapDelta`, `game/pacing.ts`, knob `frameSnapMs`); (B) draw between the last two
steps; (C) start the accumulator half a step in. He chose A. Why A: it removes the cause on the screens that have it, it is a
few lines in the loop, a recording replays the same, and the same measurement proves it. B is the full answer (and would give
true 120 fps motion on his iPad and in Chrome) but touches how every moving thing is drawn; C only moves the edge, and a
screen a hair off 60 Hz drifts back to it. What A costs: on a 59.94 Hz screen the game runs 0.1% slow against the wall clock.
Screens at 75, 90 or 144 Hz are passed through as before, uneven by nature without B. The model in `tests/pacing.test.ts`
gives 0 to about 8 uneven frames a second without the snap depending on where in a millisecond a run starts (which fits
"sometimes choppy") and none with it. Not explained: why it felt worse this week than last; the loop is old.
Would change our mind: his next Safari run still counting uneven frames, or the feel not changing with the count at zero.
**Outcome, same night on 0.27.4:** "it feels good again … even on laptop screen it feels good and buttery", and the phone
"felt good as well". Mac Chrome 0 uneven of 4450 frames; Mac Safari on the laptop screen at Z4 3 in 21 s (it was 9 a second);
iPhone upright 32 of 5931. These runs are the bar now (CLAUDE.md, Performance). Two things seen and left alone: (1) the uneven
frames that remain follow frames that came a little late — Phaser's 10-frame average lifts the delta past the 1 ms tolerance
for some frames and drops it under for others, which reads as a two-step frame and then a frame with none; feeding the snap
the unsmoothed delta might avoid most of them. Untested, and only worth it if a device feels less than smooth. (2) The first
Safari run after a page load had a rough first 10 s (27 late frames, one of 171 ms); the second run did not. One run: watch it.

## 2026-12-14 — Measure the frame beat before touching it (T-35a, 0.27.3)
He felt the Mac (Safari) jitter more than before, worst at the start of a stage, while his recordings were the cleanest yet
(worst frame 17 ms, 0% slow). Two blind spots explain how both can be true: the frame time a scene gets from Phaser is a
10-frame average (one dropped frame reads as "worst 18", and the hitch list has never had an entry), and the first 60 frames
of a run were left out. And one suspect the old numbers could not see: steps are fixed at 1/60 s and drawn without blending,
and the accumulator is set to exactly 0 as a run starts, which is the edge where clock noise gives a frame no step and the next
one two. A model of it (Safari's whole-millisecond clock, a display a hair off 60 Hz) gives a rough first 10 s that clears and
can come back; it is a model, not a measurement. So this change only measures: the unsmoothed frame clock and, per 10 s, frames
with no step, with two or more, over 25 ms, and where the accumulator stood. Nothing about how the game steps or draws changed.
`?z=2` and Safari zoom reset did not change the feel for him, which is why sharpness (Z2 → Z4 since ER-P4) is not the first
suspect. Would change our mind: his next run showing no uneven frames — then the cause is in the compositor or the display, not
in our loop. If it shows them: the candidates are blending the draw between steps, or starting the accumulator at half a step.

## 2026-12-12 — The code is formatted by Prettier, tables excepted, and the intro's files wait (ER-H2)
One mechanical commit (in `.git-blame-ignore-revs`): 12,600 lines became 20,500, and lines over 160 characters went from 512 to
the 89 that are comments and strings. Proof that nothing changed: the built bundle has the same hash before and after, the sim
report is identical, the golden runs replay. 25 data tables (stage lists, act lists, pools, knobs, hill tables) that Prettier
would have tripled in length keep one record per row under `// prettier-ignore`: a table is read across. `src/cine`,
`tools/board.ts` and `tools/film.ts` are left out until `intro-midlayer` is merged, because formatting them on main would turn
that merge into a line-by-line conflict. Would change our mind on 140 columns: nothing technical; it is taste, and one command.

## 2026-12-12 — The run collector is a Cloudflare Worker with KV, open to write, closed to read (ER-D1)
The testers' build posted runs to `/__run`, which only the dev server answers, so no tester's run ever came back. Now a build
with `VITE_RUN_COLLECTOR` set posts to `collector/`. Writing needs no login because the game has none: a run is checked for
shape, size (256 KB) and origin, nothing else is stored. Reading needs a token, because a recording says what device someone
plays on. KV over R2 because the free plan covers it without a card (1,000 writes a day; a run is 5 KB). Each run carries a
random six-letter name for the browser so a tester's runs group together; no account, name or location. Would change our mind:
abuse of the open write (add a shared key in the build, or Turnstile), or more than a few hundred runs a day.

## 2026-12-12 — The browser checks gate the publish, and qa is split in four (ER-D2)
Every push to main still publishes, but only after `check`, `qa`, `perf` and `review` pass on GitHub. qa takes 16 minutes end to
end because each scenario watches for its listed seconds whatever the machine, so the workflow plays it as four jobs
(`QA_SHARD=k/4`); the wait for testers is set by the slowest job, not the sum. Perf's CPU budget is 4 ms there instead of 3
(a shared runner; this box measures 1.3–1.5). Would change our mind: a check that fails for no reason twice — loosen or fix
that check rather than making the gate advisory.

## 2026-12-12 — The layer rule is enforced where the folders already are; the painters did not move (ER-A5)
The review suggested moving the pure painters to `src/art`. They stay in `src/game/art`: the folder is already pure (it
typechecks with no DOM library), a move would touch every import while `intro-midlayer` is unmerged, and the rule can name the
folder as it is. `tsconfig.pure.json` covers core, cine (not `player.ts`) and game/art; ESLint bans the imports. The first run
found one clock read in core that a grep had missed: the timestamp on a saved recording (kept, with the one disable comment).

## 2026-12-12 — The sharpness cap climbs back, with a doubling wait (ER-P4)
A slow run lowered Z for good. Now three clean runs (under 5% slow frames, at least 8 s, not a bot) raise it a level; each new
step-down doubles the wait (3, 6, 12, 24) so a device that cannot hold the sharper level tries it less and less often: seven
slow runs in a hundred instead of one in four. No reset on a new app version: with several builds a day that would be a bad
run per build on a weak phone. Settings shows a softened picture and lets the player sharpen it at once.

## 2026-12-12 — The bot sim runs as jobs on child processes; the report must stay identical (ER-H1)
`tools/sim.ts` is 42 jobs that share nothing; they are forked over the cores and printed in listed order. The report was
diffed against the old one at 3, 20 and 200 seeds: identical. 3 min 25 s → 2 min 5 s on two cores, less with more. Child
processes rather than worker threads because `tsx` hands its loader to a fork without ceremony. `check:fast` is 20 seeds:
several blocks already play 20 whatever is asked, so it is a third of the time, not a tenth.

## 2026-12-10 — Stage set 2 is laid in acts, and its targets are derived, so a pattern change means a new search
Set 2 stages are a list of acts (pool, spacing, how hard) plus a finale, still generated from a seed chosen by search; the
second-star targets are the climbing bot's median × 1.25 and a test fails when one goes stale. So changing any pattern a stage
draws means searching seeds again and resetting six targets. The seed search itself is not in the repo yet: worth adding as a
tool before the next retune. `STAGES` is a proxy that follows `CFG.stageSet`: never copy it into a constant.

## 2026-12-10 — Tub planters are out of set 2
A jump over the first tub lands between two: the plain bot hit them in a third to a half of trial rows. They stay as a pattern
(`shop-tubs`) for when they can be made fair (wider gaps, or tubs you can roll between), and as a look.

## 2026-12-10 — The title card is the loading screen
A city's art is painted in steps behind the stage card, and the run (and its recording) starts only when the card leaves. Tools
and replays skip the card unless `?card` is given, so recordings and bot numbers are unchanged.

## 2026-12-10 — Stages are generated from searched seeds, with a review tool instead of hand-placement
Six stages in one night could not be hand-authored and checked. Each is a seed chosen by search (spread of buildings, an early
grind, hard lines late, bots clean), described by data in `STAGES` (`pool`, `hills`, `pickups`). What makes that safe is
`npm run review` (layout anomalies, rail lines, pacing, bot play; exit 1 on an error) and `npm run stageshots` (the whole stage
as a contact sheet to look at). Hand-authored lines (T-27 proper) come next, where the review says a stage is thin.

## 2026-12-10 — Pick-ups stay collected through a checkpoint restart
"They last only that stage." Losing them on being sent back would punish the players who most need the help; a new run resets
them. Placed by rule after the layout with their own dice, so they never move a feature. Lives can now pass 3 (to 5).

## 2026-12-10 — A second city is data plus painters, painted on first use
`src/game/art/cities.ts` describes a city's art; Austin's painters are in `art/austin.ts`. Austin's textures are built the first
time one of its stages starts (about half a second, behind a line on the menu), so boot time did not grow. New York is
pixel-identical to before.

## 2026-12-10 — Two agents in one clone, split by folder
Rules (`src/core`, `tests`) and view (`src/game`, browser tools) were built side by side by two agents against type contracts
committed first (`Pickup`, `Feature.look`, `StageDef.city`, the hill grid). Worked; the cost was one hung build and two junk
recordings in `runs/` from a tool run against half-finished rules (deleted).

## 2026-12-10 — T-37: a landing is kept clear by moving the next pattern, not by changing what is in it
His note was cones right after a jump off a building. The fix moves the whole next pattern along until its first cone, barrier
or ledge is beyond where a skater can come down from the last high rail (worked out from the jump, at full speed, plus
`dropClear` seconds). It runs after the pattern is laid and never touches the dice, so with the switch at 0 every layout is
byte-for-byte what it was and old recordings replay. Rails and kickers may still stand in the landing: landing on a rail is the
fun part. Not covered: dropping off a rail in the middle of a pattern that has cones under it (rail-over-cones is meant that way),
and seeing the street from a third floor at all — a camera question, still open.

## 2026-12-10 — T-23b: STAGE 1's buildings come from the generator with a seed chosen for the spread
Not hand-authored yet (that is T-27 Lines). `blockSeed` was picked by searching seeds for: a shop in every third of the stage, the
first one 10 s in, a three-storey block only after the first checkpoint, cones and a kicker still present, and both bots finishing
clean with every skater. The old layout is still there under `stageBlocks` 0, so runs recorded on it replay.

## 2026-12-10 — T-33d: sideways on a phone goes to ×1.67 and the street drops 16 px
The zoom only moves in steps that put whole canvas pixels on an art pixel (1.33, 1.67, 2 at Z3). At 1.67 the picture is 216 art px
tall; the skater's head stays in it because the camera already climbs to fit (T-33a's `fit`), and lowering the street on screen
buys 10 art px of sky before it has to. Upright was left at 1.33: he called that one right.

## 2026-12-10 — The climbing bot no longer hops for a rail its own rail runs onto
T-37 moved a walk-up and the bot, at DEX's top speed, hopped from a balcony for the stair that balcony joins, and missed it.
The hop was never needed. Only `climberInput` changed; the fairness bot is untouched.

## 2026-12-08 — The screen's shape is decided in one place, and the world keeps its own frame
T-33, T-34. His asks: no bars beside the picture on a phone, a bigger skater, and a trial of portrait. `view.ts` `measure()` now decides the size of the UI in art units (640–852 wide sideways; 400 wide and as tall as the screen upright) and a window onto the world (`V.ww`×`V.wh` art px from row `V.wt`, shown `V.s` times bigger). World code did not change frame: GROUND is still 304 and the world texture's own camera scrolls to the window, so only "the right edge" (`V.ww`) and the few UI pieces that follow the skater (`ux`/`uy`) had to learn about it. `AW`/`AH`/`PLAYER_X` became live exports instead of constants, which is why nothing may copy them. Would change our mind: if live layout turns out fragile, fix the layout per scene start and reload on rotation instead.

## 2026-12-08 — Zoom snaps to whole canvas pixels, which is why the steps are coarse
T-33a. The world is drawn small and scaled up with nearest-neighbour filtering; a zoom like 1.2 would make art pixels alternately 3 and 4 canvas pixels wide and the street would shimmer as it scrolls. So `viewZoom` and `portraitZoom` snap to (whole number) / Z: on a ×3 phone that is 1, 1.33, 1.67. "A bit more" therefore became a third more. The cost is what you can see coming: sideways 490 → 427 art px ahead of the skater (about 1.4 s → 1.2 s at top speed), with the wider picture paying for part of the zoom.

## 2026-12-08 — Portrait is 400 units wide and one zoom step up, and it is short-sighted
T-34. He expected portrait to need more zoom than sideways. The narrow screen argues the other way: at the sideways zoom a 360-wide portrait shows 270 art px of street, about 0.6 s of warning at top speed. Making the upright picture 400 units wide (lettering 10% smaller than sideways) lets the same zoom step show 300 art px: the skater is 78 pt tall on his iPhone (sideways after T-33a: 87, before: 65) with about 0.7 s of warning at top speed and 1.25 s at the start. `portraitZoom` 1 gives 400 art px and a 58 pt skater. What portrait is good at is height: three storeys fit without the camera climbing far. Everything is behind `portrait` (off = the "turn your phone" notice, as before); `git revert` of the T-34 commit removes the code. Would change our mind: his thumbs. If it plays well but he cannot see far enough, the lever is `portraitZoom`, then a slower start in portrait (a rule change, so a P- ticket).

## 2026-12-08 — On a phone Z comes from the screen, not the window
T-33b. Tonight's phone recordings say Z2 where 2026-12-04 measured Z3 on the same iPhone. Z was picked from `innerHeight`, and sideways in Safari the toolbar leaves about 340 of 393 px: 2.83 + 0.15 rounds down to 2. Now a phone uses `screen.width/height`. The other possible cause, the automatic step-down after a slow run (`Z_KEY`), still applies and still wins; his `?fps` screenshots would tell the two apart and did not reach this session.

## 2026-12-08 — Two trial ledges live on their own test course, as data, not behind a switch
T-32. He asked to feel two answers to the shop step side by side. Both are a field on the ledge (`Feature.step`), and only the STEPS course lays ledges with it, in a fixed order so he meets each equally often (shop, shop, rail, bare, bare, cone). No course that has recordings changes, so `--verify` needs no switch yet. When he picks one it goes into the real patterns behind a `config.ts` switch like any feel change, and the loser and probably the course are deleted. The raised version covers the whole depth of the pavement on purpose: any pavement left in front of it says "go round".

## 2026-12-08 — The stacked fire escape's stair is a rail you choose, not one you are put on
T-29i. In his photo the stair's handrail is the only thing between two balconies a storey apart, and he named it as the way to "jump up to the next level". Three ways to use it were possible: scenery only (then the top balcony is unreachable), joined to the lower balcony like the long block (then nobody could ride the lower balcony to its end), or a rail you hop onto. The third keeps both lines and makes the building a fork: low road or high road. The stair starts at the lower rail's own height, so the hop is small and the window is wide (about 140 px before the stair to 40 after its foot at running speed). Its top is joined into the upper balcony (`join` on the balcony; `Level.joined` now accepts a rail that is already running where the other ends, not only one that starts there). Art: the first rail's sprite is the whole building with all its ironwork; the stair and the upper balcony are bar-only sprites laid over it, so the bright metal is exactly what can be ground. That one sprite is about 590 × 414 px, drawn the frame it scrolls in — the same phone question as T-29h, a little bigger.

## 2026-12-07 — Rails can join, and a zig-zag fire escape is three joined rails on one building
T-29h. He turned down a flat landing between floors and asked for the fire escape's own stair, with a handrail "that connects down". A rail could already slope (`h2`), but a grind ended at a rail's last pixel with a small pop, and the skater then fell past a rail that climbs away from that point. So `Feature.join` marks a rail as carrying straight on from the one that ends where it starts at the same height, and the grind moves onto it (`Level.joined`). Only rails laid with the flag do this, so no existing layout or recording changes. The building is drawn in slices, one per rail, all laid out from the building's own left edge and dice (`Feature.block`), because one sprite for the whole block would be about 700 × 414 px generated in one frame mid-run; the slices are a third of that each and arrive as they scroll in. Would change our mind: a hitch on his phone when a block appears — then warm the block's three sprites together a screen ahead.

## 2026-12-07 — The block behind the street is opaque on purpose
T-31. He saw "a gap void in the world" down alleys, through fences and above the wall once the camera climbs. The new layer between the wall and the skylines is a row of low building backs with no gaps in it at all, scrolling at 0.55 of the street and following 0.75 of the camera's climb, tall enough to reach the bottom of the screen at any height. The skylines still show above its roofs (it tops out 62 px above the wall). Cost: one more 640 × 360 layer in the world texture. `npm run perf` read 1.19 ms of JS per frame with it (budget 3; the same check read between 0.67 and 1.77 across this day's runs without it, so no measurable change here — the phone is where to look).

## 2026-12-07 — Taller storeys put the third floor out of most skaters' reach; left that way for him to judge
T-29d. He asked for taller storeys on every floor and said the lines may change. A storey that looks right next to a 60 px skater is about 80 art px, which is 60 world px, and three of the four skaters jump 56–60.5. Keeping every floor one jump apart for everyone would cap a storey near 50, barely more than before, so the look won. Second floors stay reachable by all (via the awning, or the walk-up's new fence rail); third floors are NOVA's. He named that trade himself for awnings ("OK if it is out of reach for all skaters except Nova… most people will get onto higher rails via a ground rail or object"). If he wants everyone on the third floor again, the fix is a step between the floors, not shorter storeys: a fire-escape stair landing halfway up is the natural object, and needs new art. The standing check (`npm run sim`, the T-29a test) now expects third floors only from skaters whose jump covers a storey with 5 px to land.

## 2026-12-07 — Alleys are painted into the wall tile, not generated
T-30. He asked for gaps in the wall, alleys here and there. The wall is one 1920 px tile that repeats, so two alleys were added to its list of segments (76 px each, open to the skyline, with the neighbours' sides in shadow, a dumpster and a wire of bulbs). They therefore come round at fixed intervals and do not line up with the gaps between shops and apartment blocks, which are separate sprites in front. Rules know nothing about them. If alleys should become places (a gap to jump, a line that starts in one), they need to be level features instead.

## 2026-12-07 — Shops are taller than the wall, and the awning now climbs from its bar
T-29c, superseding the shop half of T-29b and his earlier rule that a shop is exactly wall height (his words now: "increase the height of a floor… it doesn't need to match wall height… allows us to bring back more of the awning"). A shop is 128 art px, a third taller than the wall. Height alone could not make the door taller: the door sits under the awning's bar, and the bar is the rail, fixed at 54 because every skater must reach it from the street (TANK's jump is 55.8). So the awning is redrawn the way a real one hangs: 20 px of canvas climbing from the front bar back to the wall, a 4 px valance below it. The door under it shows 58 px (was 51, and 39 at the start of the day), its top 65 above the skate line to a skater's 60, and the sign is back to full size. Rules and layouts untouched. Apartment ground floors were left at wall height (their doors are already 64); raising them moves the balcony rails, which is a layout change to do on its own if he wants it.

## 2026-12-07 — The combo cap limits the multiplier, not the combo
P-21. He agreed the apartment lines pay too much and chose ×8. The alternatives were banking the combo on a change of level, or capping how many tricks a combo may hold. Capping the multiplier only is the smallest rule: nothing about how a line is skated changes, a longer line still pays more (each trick adds its own points), and it only stops the square-law growth. It touches 32 of his 479 recorded combos. Would change our mind: scores on apartment lines still dwarfing everything else, which would point at banking on a change of level.

## 2026-12-07 — Doors are sized against the skater, and the awning canvas got shorter to make room
T-29b. His note was that ground-floor doors look tiny ("if the character were to walk up to the door they wouldn't fit"). Measured: a standing skater is 60 art px; the apartment door was 44 and the shop door about 39. Apartment doors are now 64 with a lit transom. A shop door cannot be taller than the space under its awning, and the awning bar is fixed at 54 by the rules, so the canvas now hangs 10 px instead of 20 (its hem at head height) and the door runs from under it to the pavement: 51 px showing, top level with a skater's head. `npm run doors` draws both with a skater beside them. If doors still read small, his next step is taller storeys (and raising the awning with them), which is a layout change.

## 2026-12-07 — Backdrop art reaches the bottom of the screen; the camera cap is no longer about art
T-25b. The cap of 96 existed because the skylines and sky stopped near the street. Each skyline now carries its buildings 120 / 90 rows further down (the top rows are pixel-identical: the extra windows use their own dice) and the sky repeats its horizon colour to the bottom of the screen, so nothing can show through a chain-link fence at any height. `CAM_MAX` is 200, enough for a skater five decks up. Nothing in the game reaches past about 90 today, so this changes nothing you can see yet; when taller lines arrive the knob to raise is `camFollow`. Cost: 1.77 ms of JS per frame in `npm run perf`, unchanged.

## 2026-12-05 — Apartment blocks went onto STREET as well as STACKS
He asked for apartment sections "on this main test level". STREET was "one level of rails" by its menu blurb and by a test; the blocks are two and three decks high. Put on both courses (STREET is the default and the one he calls the demo), the blurb changed to "rails, ledges, apartment blocks", and the whole thing sits behind `CFG.apartments` so every earlier recording keeps its layout and one toggle takes STREET back. They start about ten seconds in (`minD` 0.1) and are never in STAGE 1 or SLOPES. The bot never climbs them; its numbers are unchanged, and tests check each level is one jump from the one below.

## 2026-12-05 — The world layer now leaves hidden sprites out; the grind shadow stays
`RenderTexture.draw` ignores `visible`, so `setVisible(false)` on anything in the world layer had never done anything. `World.flush` now draws only visible objects. One thing had depended on the bug: the skater's shadow was meant to hide while grinding and never did, so it has always sat under the skates on the rail. That is the look he has approved, so the hide was removed, not made to work.

## 2026-12-04 — The camera climbs with the ground fully, with you only when you are well up
T-25. One number, `cy`, is how many art px the camera has climbed; everything in the world layer is drawn that much lower, the two skylines by 45% and 20% of it (`backdrop.ts`), the sky not at all. It follows the ground's own height completely, so raised street sits where street always sits and the city slides behind it, and follows the skater only past a 90 px dead zone at half rate — an ordinary jump (about 80 px) never moves it, a kicker jump moves it a few px. Capped at 96 px (`CAM_MAX`): beyond that the bottom of the sky and skyline art would show. Taller backdrop art is what 4–5 decks will need. All four numbers are knobs (*tuning → T-25*); `camFollow` 0 and `camGround` 0 give the old fixed camera.

## 2026-12-04 — On slopes the wall stands on the ground and steps at the top of a climb
*(Superseded 2026-12-05 by T-24a: he found the step abrupt. The slope's stretch is now one of 30 pre-cut tilted pieces of the wall tile, so the wall climbs with the ground and there is no step.)*
The first slopes cut left the wall at street level, so raised street buried its foot. Now the slopes course draws the wall in strips (`GameScene.drawTerrain`, `World.ownWall = false`): at the raised height along a raised stretch, at street height elsewhere including the slope's own length, where the climbing pavement covers its foot. So the wall top steps 40 px at the top of each slope, like a terraced street, and graffiti that crosses the step is cut. A sheared wall tile would remove the step but needs one variant per position along the 1920-px wall tile.

## 2026-12-04 — Slopes: two ground heights, one slope size, no camera yet
T-24's first cut keeps the camera still, so the ground only has street level and one raised level (30 world px, 40 art px), and every slope is one street tile long (192 world px) starting on the tile grid. That lets the art be the street tile sheared — paving, kerb, road and lane markings climb together, like the concept he approved — with no seams, from three textures made once. The raised street hides the foot of the back wall (graffiti gets cut off); that goes away with the moving camera (T-25), which is also what more heights need. Rules are general (`Level.baseY` / `slopeAt`, `Feature.base`); only the generator and the art assume two heights. Nothing stands on a slope yet.

## 2026-12-04 — A stage sends you back to a checkpoint by itself; it never ends in game over
His call was "lives everywhere with a checkpoint or two". Built as: a bail costs a life as always, a checkpoint hands one back (`CFG.checkpointLives`), and at zero lives the sim itself puts you at the last checkpoint with full lives and the score you passed it with. No "continue?" prompt: a prompt would be a player choice the recording has to carry, and the pause sheet already has restart and quit. So a stage can always be finished and the stars carry the challenge (finish · score target · no restarts). Would change: if finishing feels unearned, cap the restarts or cost a star for each.

## 2026-12-04 — A stage's layout is fixed; the run's seed only drives the wobble
`CITIES.md` question 2 (fixed or fresh layouts) is still his to answer. Built fixed (`StageDef.layoutSeed`) because checkpoints, stars and "learn the line" all assume a place you can come back to, and it is one number to make it fresh again. The layout is the street pattern pool at low difficulty (`maxD` 0.14), laid out whole so a restart can go backwards; the endless courses still generate and trim as before.

## 2026-12-04 — Stage 1's numbers are guesses until he plays it
12,000 world px (the bot takes 59–69 s), checkpoints at thirds, second star at 15,000 points (the bot, which does one trick a jump, scores about 12,000). He asked for a minute or longer and an easier start than the endless street; his own pace and scores on it are unknown.

## 2026-12-02 — The intro ships on the software cutscene renderer, at 30 pictures a second
The plan in `docs/story/CRAFT.md` was to rewrite cutscenes as Phaser textures before shipping. The user asked for the intro in the build now, so `IntroScene` paints each frame with the same pure-TypeScript renderer the storyboard uses and uploads it as one 640×360 texture, every other display frame. Measured in headless Chrome: about 6 ms of JS per frame averaged over the intro, against 1.2 ms in a run — acceptable because nothing else is happening and the scene can be skipped at once. Only the first shot is built at boot (one loading step); each later shot's backdrop is built during the shot before it. The game's 3 ms budget still applies to play, and `npm run perf` does not see the intro (`?bot` goes straight to the menu). Unmeasured on a phone: if it stutters there, do the textured rewrite.

## 2026-11-21 — Courses, not one bigger level
Multi-level rails went in as a second course (`stacks`) rather than new patterns in the street pool: the street
course is what every recording and all the balance numbers were made on, and stacked rails change what a jump lands on.
Upper decks are always rails, never ledges — a ledge is solid from the side and would be a wall at head height.
The tutorial is a third course that generates nothing; `core/tutorial.ts` lays it out. Would change our mind: if he
wants one continuous city, merge the pools behind a difficulty gate.

## 2026-11-21 — How-to-play card is HTML, and shows on the first SKATE, not at boot
Same reasoning as the tuning panel: menu-only, lots of small text, so plain HTML costs nothing at run time and needs no
lettering textures. It opens when a new player first presses SKATE (then starts the run) so boot timing is untouched
and nobody has to find it. URLs with `?bot`, `?seed` or `?replay` never auto-show it, so shots, perf and replays are not blocked.
If a control changes, update `howto.ts` in the same commit — the menu no longer lists controls anywhere else.

## 2026-11-20 — Touch gets on-screen buttons that mirror the keyboard (trial, P-13)
The GDD said "no on-screen buttons": whole screen halves so thumbs never miss. The first phone session reversed the
evidence — touch bailed 6.4 times a minute against 3.8 on keyboard, and over half the bails were one overloaded gesture
(a right-thumb tap). The user asked for the same controls on both devices. Pads are a numbered layout (`touchLayout`)
with position, size and opacity as knobs, so further variations are added as layout 2, 3… beside the old one, not over it.
The pad settings live in `core/config.ts` only because that is where switches, the tuning panel and recordings read
from; the sim never looks at them. Would change our mind: small buttons being missed on a real phone (count presses
that land outside the pads).

## 2026-11-19 — Record every run; analyse feedback from replays
Feel feedback ("jumps don't register") can't be acted on from a description. Since the sim is deterministic, inputs
alone reproduce a run exactly, so each run is recorded and the dev server collects them into `runs/`. The analyser
lists ignored inputs and bail causes. Recordings break when tuning changes; that is accepted — they are evidence for
the build they were played on, and the report says when they no longer match.

## 2026-11-18 — Lettering outlines are built from blits, not strokeText
The user's Mac spent 5.1 s of a 5.3 s boot building the menu; the boot timeline (`?fps`) pinned it there. Headless
Linux did the same work in ~0.2 s, so the suspect was canvas `strokeText` with a very wide round-joined stroke on
complex glyphs. Outlines are now made by stamping the fill-only glyph mask around a circle.
**Confirmed on the user's Mac:** boot 5,304 ms → 551 ms, menu build 5,112 ms → 180 ms, 60 fps in play.
Lesson: a single platform-specific canvas call can dominate; the boot timeline found it in one round trip.

## 2026-11-18 — Spins are sprite turnarounds; no full-screen flashes
Spins used to squash the side-view sprite horizontally, which read as a paper cut-out flipping. `drawSpin` now poses a
tucked skater in 3D and renders 8 yaw frames (side, back, side, front and the in-betweens). The white flash on combo
bank is gone for good: it looked like a rendering glitch and full-screen flashes are a photosensitivity risk. Use
local feedback (score pop, call-outs, shake) instead.

## 2026-11-18 — Performance pass after v0.2 ran at <10 fps with a 10 s load
Causes found by profiling: (1) HUD text was Phaser `Text` in a spray font whose glyphs take ~10× longer to stroke,
re-rasterised ~20×/s as the score ticked; (2) five full-screen layers were drawn at canvas resolution (up to 2560×1440)
with MSAA on. Fixes: all lettering is pre-drawn to textures (`graf`/`num`), the world renders to a 640×360 texture
and is upscaled once, MSAA off, skater sprites generated lazily, a loading screen, and an automatic zoom step-down
if a device can't hold 60 fps. `npm run perf` now enforces CPU and text budgets. Real-device fps still needs a human.

## 2026-11-18 — Art direction: 16-bit pixel art world, sharp graffiti UI
First pass was too blocky (flat rectangles at 480×270) and its text was a system font scaled up with the pixels.
Now: pixel art on a 640×360 grid with shading/outlines/dither, and the canvas runs at 2–4× that so lettering and
UI shapes are drawn at device resolution. `pixelArt: true` is off; sprite textures set NEAREST individually.

## 2026-11-18 — Art is generated in code, skaters are posed by IK
Keeps the repo text-only and lets agents add a trick stance or a skater by editing data, then check `npm run sprites`.
Trade-off: stiffer than hand animation. Would switch to authored sprite sheets once the look is approved.

## 2026-11-18 — Phaser 4 workarounds: `maxTextures: 1`, no Text in nested containers
With multi-texture batching, Text quads were drawn with the wrong texture (letters replaced by blobs) in headless Chrome.
One texture per batch fixes it at a negligible draw-call cost. Re-test on a Phaser upgrade before removing.

## 2026-11-17 — Grinds lock in automatically on landing
Friendlier on touch than a held grind button. Revisit after playtest if players want to skip rails on purpose.

## 2026-11-17 — Tilt balance is optional and off by default
Drag-to-balance must be sufficient. Tilt needs a permission prompt on iOS and excludes some play situations.

## 2026-11-17 — Lives (3 bails), not one-hit death
Trick games need room to attempt risky lines. Combo loss is the main punishment.

## 2026-11-17 — Endless generated runs first, authored levels later
Fastest path to a testable loop, and the bot can verify fairness. Authored districts come in M4.

## 2026-11-17 — Deterministic core separated from Phaser
Lets agents test and bot-play without a browser; unlocks daily seeds and replays. Cost: a little duplication between state and sprites.

## 2026-11-17 — Phaser 4 + TypeScript + Vite, Capacitor for iOS
See docs/TECH.md. Would reconsider (Godot) only if WKWebView performance blocks 60fps on mid-range phones.
