# Agent guide — RETRO SK8 (repo and folder: sk8scroller)

Read this first, then `docs/HANDOFF.md` (where the project stands and what's next), then the task card you were given in `docs/BACKLOG.md`.
Only open `docs/GDD.md` / `docs/TECH.md` when the task touches design or architecture.

## What this is

Mobile-first side-scrolling inline skating game. TypeScript + Phaser 4 + Vite. Web build, wrapped with Capacitor for iOS later.

## Commands

- `npm run check` — typecheck + lint + vitest + bot fairness sim + golden replays. Must pass before you say a task is done. The sim plays on every core (`SIM_JOBS=1` for one).
- `npm run check:fast` — the same with 20 seeds per bot instead of 200: for the loop between edits, never instead of `check`.
- `npm run format` — Prettier over the code (140 columns, `.prettierrc.json`). `npm run lint` fails on unformatted code, so run it before committing. Data tables that read as rows (stages, knobs, hill tables) carry `// prettier-ignore`: keep it on them, and put it on a new table of the same kind. `src/cine` and the cutscene tools are formatted like the rest since 0.28.0.
- `npm run lint` — Prettier's check, and ESLint: the layer rule below as import bans (`eslint.config.js`), no `strokeText` or Phaser `Text` in `src/game`, plus the recommended TypeScript rules.
- `npm run shots` — builds and writes screenshots to `shots/`. Look at them after any visual change. Fails on browser console errors.
- `npm run qa` — builds and plays its scenarios (desktop, phone sideways, phone upright) in headless Chrome, asking the game scene every frame whether any sprite is drawn somewhere it does not belong (`GameScene.audit`). Run it after any change to what `GameScene.draw` places, or to anything that makes the world jump. Add a scenario when a new kind of glitch is found.
- `npm run perf` — builds, bot-plays in headless Chrome, prints load time, CPU ms per frame and how many text textures were drawn mid-run. Fails if the budget is blown. **Run it after any change under `src/game/`.** `VIEW=phone npm run perf` and `VIEW=upright npm run perf` do the same on an iPhone-sized touch screen.
- `npm run phone` — screenshots on an emulated iPhone, sideways and upright, to `shots/phone-*.png`: menu, a run, a third-floor balcony, the results, and the phone being turned mid-run. Look at them after any change to layout or HUD.
- `npm run menu` — the menu's two screens (the crew, a skater's screen), the slide between them and the how-to card, on a desktop, a phone both ways up and a tablet, to `shots/menu-*.png`; then it taps every tag, pin and ticket and fails if one does not land. Look at them after any change to `MenuScene.ts`, `map.ts` or the how-to card.
- `npm run results` — the end of a run (a stage cleared, the stars landing, a level-up, an endless run slammed) on a desktop, a phone both ways up and a tablet, to `shots/results-*.png`. Look at them after any change to `GameScene.finish`.
- `npm run panels` — the sheets over the game (pause, settings from the menu with every row, and the how-to card as a first launch shows it) on a desktop, a phone both ways up, a short phone and a tablet, to `shots/panels-*.png`. Look at them after any change to `.panel` in `index.html`, `pause.ts` or `howto.ts`.
- `npm run logo` — the logo at its four sizes to `shots/logo.png`. Look at it after changing a pixel in `src/game/art/logo.ts`.
- `npm run icon` — the app icon (the mark alone, `src/game/art/mark.ts`, on the sunset fade) to `public/icon-512.png`, `icon-192.png` and `apple-touch-icon.png`. The files are committed: run it after changing the mark, and commit them.
- `npm run ledges` — the blocking (etched) and recessed ledge in each city's paints with a skater for size, to `shots/ledges.png`. Look at it after touching the ledge art.
- `npm run sprites` — dumps every skater pose to `shots/sprites.png`. Look at it after touching `src/game/art/`.
- `npm run cities` — repaints the concept art for the planned cities into `docs/concept/` and for terrain (see `docs/CITIES.md`, `docs/TERRAIN.md`); for a city planned in detail (`docs/cities/`: Barcelona, Sydney) a screen per stage and a board of the three. Concept only: the game does not use it.
- `npm run mockups` — paints the review sheets for ideas he asked to see before building (`docs/concept/slopes-bends.png`, `docs/concept/ledge-planters.png`), from the game's own art. Concept only, like `cities`.
- `npm run review -- --all` (or a stage id, or `--course street --seeds 20`) — the automatic stage review, from the rules alone: layout anomalies (buildings too close, things in a checkpoint's or a landing's clear street, rails that read as one), the rail lines and stretch goals, pacing, and both bots on every skater. Exit 1 on any ERROR. **Run it after any change to a stage, a pattern or the layout code.**
- `npm run bake` — the shipped stages are stored data (ER-A2, `src/core/stages/set2.ts`): this prints, per stage, whether what is stored is still what the generator would lay today ("drifted" is normal after a pattern change, not an error) and writes nothing. `npm run bake -- --write` bakes a stage that has nothing stored (a new one); `npm run bake -- atx2 --write` re-bakes a shipped stage on purpose. Never edit the data by hand.
- `npm run golden` — the golden runs (`tests/golden-runs`): 30 bot runs over every course, stage, skater and bot, plus human runs kept from playtests. It lists each and whether it still replays exactly (that is what `replay -- --verify` in `check` enforces). `-- --write` plays the bot runs afresh: only at the start of a ruleset. `-- --add <tag>` adds the stage runs again under today's defaults, for a change on trial that moves the stages or the rules. `-- --course <c>` adds one course's bot runs and leaves the rest (how `plaza`'s were added). To keep a human run, copy a recording of this ruleset from `runs/` in as `human-….json`.
- `npm run retarget` — works out every stage's second-star target (the climbing bot's median × 1.25) and exits 1 if one is stale; `-- --write` rewrites them in `core/stage.ts` and the test that lists them. Run it after a change to scoring or physics, or after re-baking a stage.
- `npm run stageshots` (or `node tools/stageshots.mjs atx2` after a build) — a whole stage as contact sheets, `shots/stage-<id>.png` and `-high.png`, with world x under each frame. Look at them after the same changes: it is how merged buildings, art over walls and seams in hills get seen.
- `npm run board -- intro` — paints the storyboard sheet and shot table for a cutscene into `docs/story/boards/`. `--shot S09` gives eight frames of one shot, `--at 21.4` one full frame. The animatic player is `/cine.html?scene=intro` on the dev server.
- `npm run score` — the intro's score rendered offline as the game plays it, to `docs/story/video/intro-score.wav`, with its levels (clipping, the share a phone's speaker can play, loudness second by second); `-- --video docs/story/video/intro.mp4` lays it under a film made by `npm run film`. The score is data in `src/cine/score.ts`, its voices `src/game/music.ts`. Nobody but him can say how it sounds.
- `npm run doors` — a shop and an apartment block's ground floor with a skater standing at each door, to `shots/doors.png`. Look at it after changing a building's ground floor: doors are sized against the skater (60 art px standing).
- `npm run block` — the two three-storey blocks (the long one and the stacked one), each after a shop and an alley, skaters on the line, to `shots/block.png`. Look at it after touching `fireEscape()`.
- `npm run fakie` — fakie roll / jump / fall / landing at 6× to `shots/fakie.png`, as drawn in game.
- `npm run dev` — dev server. With no `?course`, the game plays what the save says, and a new player's save says the stage AUSTIN 1 (2026-12-13): a tool or a link that means the endless street says `?course=street`, and one that means a stage names it (`?course=stage&stage=stage1`). `?seed=N` fixes the level, `?course=stage` (or `stacks`, `slopes`, `steps`, `plaza`) picks the course, `?bot` autoplays (`?bot=climb` is the bot that goes up every line it can), `?pads` shows the touch button pads without a touch screen.

## Architecture — the one rule

```
src/core/   Game rules. Pure TypeScript. NO Phaser, NO DOM, NO Math.random, NO Date.
src/game/   Phaser scenes, input, textures, storage. NO game rules.
tests/      vitest: core, plus the few pure modules outside it (game/quality.ts, game/storage.ts, collector/).
tools/      sim.ts (bot fairness report), shot.mjs (screenshots).
```

`core/sim.ts` is the entire game as a deterministic fixed-step simulation: `sim.step(input) -> events`.
`game/GameScene.ts` feeds it input, draws `sim.s`, and reacts to events. If you are writing an `if`
about scoring, physics, bails or unlocks inside `src/game/`, it belongs in `src/core/`.

Why: core can be tested and bot-played in milliseconds with no browser. That is how you verify your work.

**The rule is checked, not only written down (ER-A5).** `npm run typecheck` compiles `src/core`, `src/cine` (except `player.ts`)
and `src/game/art` a second time with no DOM library (`tsconfig.pure.json`): `document` or `window` there is a type error.
`npm run lint` refuses an import from the view or Phaser in `src/core`, `Date` and `Math.random` there, and any import but
`src/core`, `src/cine` and `src/game/art` in the painters and cutscenes. If a check stops you, the code is in the wrong folder;
do not silence it (the one `eslint-disable` in core is the timestamp on a saved recording).

## Where to change what

| To change… | Edit |
|---|---|
| Feel / tuning numbers | `src/core/config.ts` (never inline magic numbers). **In the rules, read the run's tuning, not the global (ER-A3):** `this.cfg.x` in `Sim` and `Level`, `sim.cfg.x` in a bot, `lv.cfg.x` in a pattern, a `cfg` parameter (default `CFG`) in a helper. `CFG` is the live default — the tuning panel overrides it and the view reads it — so read it at use, never cache it. `tuningOf({ … })` makes a frozen tuning for a sim that must not follow it |
| Combo scoring | `comboValue` / `comboMult` in `src/core/sim.ts`: tricks add their points (repeats decay), times the number of DIFFERENT tricks in the combo up to `comboMultCap`; a combo banks after `comboGrace` on the street. A held grab (`grab: true` in `tricks.ts`, `Input.trickDown`) earns per second held. Scoring switches do not change a run's path, so a recording can be rescored under new values to compare (see S16 in `PLAYTEST.md`) |
| Add a trick | `src/core/tricks.ts` (+ row in `docs/TRICKS.md`) |
| Add a skater | `src/core/skaters.ts`. An id is for good: saves and recordings carry it (a renamed skater goes in `FORMER_IDS` there, as the 2026-12-15 rename did) |
| The menu: the crew, a skater's screen, the map | `src/game/MenuScene.ts` is both screens (`crew` and `skater`: the same pieces, placed twice; `arrange` moves between them), under one top bar that does not move (logo top left, best score beside it, settings and intro top right). A skater's name tag is in their own colour (`colors.tag` / `tagLine` in `core/skaters.ts`, looks only). The map's continents and where each city's pin goes are `src/game/map.ts` (looks only: which cities have stages comes from `core/stage.ts`, and a city in `PLACES` without stages is drawn as "soon"). Tools find things to tap in `MenuScene.spots` |
| What a skater has earned (level, best, stars) | `src/game/storage.ts`: progress is kept per skater (`Save.skaters`, `progressOf` to write, `peekProgress` to read), since 0.29.0. `migrateSave` is pure and tested (`tests/storage.test.ts`): a change to the save's shape goes through it with a new `v` and a new fixture in that test (ER-D3). `loadSave` puts an unreadable or older blob aside before rewriting it; the store itself is `useSaveStore` (localStorage unless the iOS build hands in its own) |
| Tips in a real run (UI-11) | `src/game/coach.ts` (pure, tested in `tests/coach.test.ts`): which tip a new player is shown and when it stops — how to balance at each lock-on until they have stayed on three rails, and after a slam what caused it, a few times each. **The balance demo (UI-12, 0.37.0):** on a new player's first rail (and once more on the rail after their first fall) the run holds still, the needle is swung and brought back with the button that does it lit, and a balance button rolls on (`Coach.demo`, `GameScene.demoFrame`: the sim is simply not stepped, so a recording never knows). Words in `tipText` (`tutorialText.ts`), shown by `GameScene.coachStep` in the tutorial's lettering. Looks only: kept per device under `sk8scroller.coach`, never for a bot or a replay; `?coach` forces it for a tool |
| Tutorial lessons | `src/core/tutorial.ts` (what each lesson lays out and what passes it) + `src/game/tutorialText.ts` (the prompt for pads / keys / zones) |
| Stages (finish line, checkpoints, stars) | `src/core/stage.ts` — a stage is data (`STAGES`: four acts and a finale each); the rules are in `core/sim.ts` (`step` → `checkpoint` / `respawn` / `finish`), the generator in `Level.layOutActs`, the flags, gate and crew pals in `GameScene.buildStage`. The stars are a ladder since 0.38.0 (T-27f, switch `starSet`, on trial): no restarts · five pick-ups · the score target (`stageStars`), and a run without a bail earns the crown beside them (`stageCrown`; kept as `crown` on the stage's entry in the save, v4). `npm run sim` checks the bot finishes every stage without a restart |
| A shipped stage's layout | Stored, not generated (ER-A2): `src/core/stages/set2.ts`, read by `Level` through `core/baked.ts` when `stageBaked` is on, the seed is the stage's own and the layout switches (`LAYOUT_KNOBS`) are what they were at the bake; otherwise the generator lays it out (old recordings, a switch flipped in the panel, `new Level(seed, { generate: true })`). **Changing a pattern no longer moves a shipped stage**, so it needs no seed search: `npm run bake` shows the drift. To change a shipped stage on purpose: edit its `StageDef` or patterns, `npm run bake -- <id> --write`, `npm run retarget -- --write`, `npm run review -- <id>`, `stageshots`. A new stage plays from the generator until it is baked — and a stage that should be different every time (a daily, a random one) is simply never baked |
| Rulesets (ER-A1) | `RULESET` in `src/core/config.ts` is 2 since 0.31.0: everything the game was that day is simply the rules, and the switches that carried earlier behaviour are gone with the code only they reached (the first stage set, its layout generations, `LEGACY`). **A recording of ruleset 1 does not replay here: it replays on the tag `v0.30.0`** — the report says so (`rulesetOf` in `core/replay.ts`; a run played on the defaults from 0.27.0 on counts as ruleset 2 and does replay). A new change under evaluation gets a switch and a `TRIAL_OFF` value; when it is settled the switch is deleted, and if recordings then stop replaying that is ruleset 3: tag the build before, raise `RULESET`, `npm run golden -- --write`. Kept as switches on his word: `portrait`, `touchLayout`, `planterTubs`, and the STEPS trial ledges; `stageBaked` and the view-only ones (`viewFill`, `padColors`, `soundSet`) were left too |
| The stage title card | `src/game/card.ts`, driven by `GameScene.cardFrame`: shown before a fresh stage run, paints the city's art behind it, and the run and its recording start when it leaves. Tools and replays skip it unless the URL has `?card` |
| Time of day (T-40) | A stage's `time` (`core/stage.ts`: a city's three stages run day, dusk, night) picks how its city is lit. A city is painted once, at dusk; `cityArt(id, time)` (`art/cities.ts`) gives the same city under another key with a sky painted for the hour and everything else re-lit through one colour grade (`art/daytime.ts`, applied where `textures.ts` makes a city's textures). A city's `hours` holds its two grades and skies: tune a day or a night there. Looks only; `?time=night` lights any course for a tool |
| Cities | A stage's `city` picks the art: `src/game/art/cities.ts` (`CityArt`: palettes and which painters) and one file of painters per city (`art/austin.ts`, `art/barcelona.ts`). A city can also dress what stands on its street through two optional fields of its `CityLook` (`art/world.ts`): `block`, its own skin for the apartment blocks (`fireEscape()` still works out the building, its slices and where the bars are; the skin only paints), and `dress`, asked first for any feature's sprite. Barcelona's are in `art/bcnStreet.ts`: iron-balcony blocks, a tiled bench on some recessed ledges (picked by the feature's id at draw time, nothing stored), a café table for a cone and a menu board for a barrier, each on the same footprint and grind line. `npm run block -- --city bcn` and `npm run doors -- --city bcn` paint their sheets in a city's look. **Paint a new city under the re-lighting's lamp line:** `art/daytime.ts` reads any warm bright pixel (r > 196, g > 128, b < 190, r − b > 56) as a lit window — kept bright at night, turned to glass by day in the backdrop — so a wall or a shop painted that bright and warm glows all night (Barcelona's first ochre did; its paints are chosen below the line). A city's textures are built the first time one of its stages starts, per hour (T-40). A new city supplies `hours` like the others. The rules never read the city |
| Pick-ups (T-26) | Rule and placement in `src/core/level.ts` (`Pickup`, laid by rule after the features with their own dice) and `core/sim.ts` (`boosts`, `picked`, the `pickup` event); art, HUD and sound in `src/game/` |
| Hills (T-24d) | Consecutive `Slope` segments in `Level.terrain`: x and w multiples of 48, gradient at most 0.30, ground at most 60 (`HILL_GRID`, `HILL_MAX`, `HILL_TOP`). The view draws any such segment; things stand only on flats |
| The two ledge designs (T-32) | `Feature.step` in `src/core/level.ts`: `'raised'` is looks only (the pavement stepped up, art in `featureSprite`: blocking, like any ledge), `'setback'` has no face to hit (the one rule, in `core/sim.ts` collisions: recessed). The STEPS course lays both in a fixed order (`STEPS_ORDER`). **Since T-32e every ledge on a stage is one or the other** (`Level.layLedges`, switch `stageLedges`, on trial): recessed in the first third, blocking in the last, turn about between, always recessed on a hill; it sets `step` and moves nothing. The endless courses still lay the plain block |
| Plazas and stairs (T-41 step 2, on trial) | Only on the test course `plaza` (`?course=plaza`, a ticket in the skate lab) until he has played it. A plaza is ground raised 48 (`PLAZA_H`) by the existing ramps; a stair is a `Slope` with `stair: <steps>` (`Level.stair()`, 96 long, level treads in `baseY`, no slope in `slopeAt`), with or without a handrail (a level lead-in joined to a rail down). The rule is in `core/sim.ts` collisions: coming onto the steps past the top tread with skates down is a slam (`stairSlam` 1, bail reason `'stairs'`) or, with the switch off, a rough ride (speed × `stairRough`, combo dropped, no life). Its landing is kept clear through T-37. Bots jump a stair or take its rail (`bot.ts`, acts only where a stair is). Art: `src/game/art/plaza.ts` (steps, the plaza's deck, rail posts cut to the tread); the camera looks down ahead of a stair (`STAIR_LOOK` in `GameScene.ts`). A stage that uses one must be laid by a pattern that calls `Level.stair()`; none does yet |
| Slopes (ground that climbs and drops) | `Level.terrain` / `baseY` / `slopeAt` and `Feature.base` in `src/core/level.ts`; the speed and jump terms in `core/sim.ts` (`slopeSpeed`, `slopeJump`); the sheared street art in `art/world.ts` (`streetSlope`) drawn by `GameScene.drawTerrain`. A sprite the frame did not place must be hidden or parked: the world layer leaves hidden objects out (`World.flush`), but it cannot know a sprite is stale |
| The backdrop's layers | `backdrop.ts`: sky (still) · far and mid skylines · the block behind the street (`city-near`, `backstreet()` in `art/world.ts`, opaque on purpose) · wall · street. Each follows its own share of the scroll and of the camera's climb, and each must reach the bottom of the screen at any camera height |
| Camera height and parallax | `GameScene.draw` works out `cy` (art px the camera has climbed) and draws the world that much lower; `World.scroll(artX, cy)` in `backdrop.ts` moves the street, wall and skylines by their own share. Anything new in the world layer must add `this.cy` to its y. Knobs: `cam*` in `config.ts` |
| Apartment blocks, fire escapes | Patterns `T29` in `src/core/level.ts`; art `fireEscape()` in `art/world.ts`. Heights are named in `level.ts` (`AWNING_H` 64, `FLOOR2_H` 114, `FLOOR3_H` 216, `ALLEY` 44 between buildings): every storey is 102 world px, more than anyone jumps, so the way from the second floor to the third is the fire escape's stair — a sloped rail that joins the two balconies (`zigzag`, `Feature.join`, `Level.joined`). Rails sharing a building carry the same `Feature.block`, and each draws its own slice of it. The other three-storey block (`tower`, T-29i) stacks its balconies one above the other with the stair across the wall: `block.stack` lists its rails, the first one's sprite is the whole building, the others are only their bright bars, and the stair is a rail you hop onto |
| The autoplayers | `src/core/bot.ts`: `botInput` is the fairness baseline (never change what it does without saying so: its numbers are compared across changes); `climberInput` adds jumps up to any higher rail it can land on and is the reachability check for stacked lines. `npm run sim` reports both |
| Where things may stand after a high rail (T-37) | `Level.clearLanding` in `src/core/level.ts`, called after every pattern is laid: the next cone, barrier or ledge is moved out of reach of a landing from a rail 60 or more up (`DROP_FROM`, `CFG.dropClear`). A new course or a new way of laying patterns must call it too |
| Add a level pattern | `PATTERNS` (street course) or `STACK_PATTERNS` (stacks course) in `src/core/level.ts`. `npm run sim` bot-checks both courses |
| New mechanic | `src/core/sim.ts` + a test in `tests/` + bot support in `src/core/bot.ts` if the bot must handle it |
| Skater look / poses | `src/game/art/skater.ts` — poses are data (hip, feet, hands; IK does the rest) |
| Scenery, rails, obstacles | `src/game/art/world.ts` |
| The logo, the game's name | Since 0.39.0 (UI-13, his word: the pixel logo "looks too pixelated") the logo is one smooth picture, `src/game/art/logo-smooth.png` (drawn by `docs/concept/retro-sk8/final/tools/smooth.py` from his source drawing). `logoInPage` in `vite.config.ts` writes it into `index.html` for the loading screen; `BootScene` makes the game's texture (`LOGO_KEY`) from that same image; the menu's top bar shows it at the size the pixel logo had; the intro's title lays it over the film where the scene's sprite marked `over: 'logo'` says (`IntroScene.paint`). The pixel logo (`src/game/art/logo.ts`, `logo(size)`, `npm run logo`) is still the fallback when the page's picture is missing and what the offline film and storyboard tools paint; the app icon is still the pixel mark. The name in text is "Retro SK8" (page title, `public/manifest.webmanifest`). **`sk8scroller` stays in the save key and the other storage keys, the repo, the Pages address and the collector: renaming those breaks what testers have — ask him first** |
| Any text or UI | `graf()` in `src/game/ui.ts` — never raw `scene.add.text` with a system font |
| Menus over the game (how to play, pause, settings) | HTML sheets: `src/game/panels.ts` + `howto.ts` / `pause.ts`, styled by `.panel` in `index.html`. Only open on the menu or while paused. The how-to card is a paper sticker like the menu's name tags (`#how`), and since 0.36.0 so are pause and settings (`#pause-sheet`, `#settings-sheet`): 18 px clear of the screen's edges, a sheet under another one hidden. A first launch's card is the short one (controls and the basics); the tuning panel opens from settings, marked experimental |
| HUD, layout | `src/game/` scenes — palette is `PAL` in `view.ts`, stay inside it. Positions go in `GameScene.placeHud()` |
| How the picture fits the screen: wide phones, phone zoom, portrait | `measure()` in `src/game/view.ts` (the only place that decides it); knobs `viewFill` `viewZoom` `playerAt` (T-33) and `portrait*` (T-34) in `config.ts`. The deck under an upright game is drawn in `placeHud()`, its pads placed in `pads.ts` `geom()`; the menu lays both its screens out for upright and sideways at the top of `MenuScene.create` (`tall`, `big`, `wide`) |
| The game loop's beat (how much time a frame hands to the sim) | `snapDelta` in `src/game/pacing.ts` (pure, tested in `tests/pacing.test.ts`), called where `GameScene.update` feeds the accumulator; knob `frameSnapMs`. The picture is the latest step, not a blend of two: see DECISIONS 2026-12-14 before changing either |
| Run recording / analysis | `src/core/replay.ts` (pure), `src/game/recording.ts`, collector in `vite.config.ts`, CLI in `tools/replay.ts` |
| Story, cutscenes, storyboards | Start at `docs/story/README.md`. Scenes are data in `src/cine/scenes/`; engine, close-up art and lettering in `src/cine/` (pure TypeScript like `core/`: no Phaser, no DOM except `player.ts`). The intro plays in the game through `src/game/IntroScene.ts` (boot → intro → menu; `?nointro` skips it, `?intro` forces it, and `?bot` / `?seed` / `?replay` never show it); `cine.html` is the dev-only animatic player |
| Sounds | `src/game/audio.ts` — add a recipe to `ONE_SHOTS`, trigger it from `event()`. Synthesised only, no audio files yet. A cutscene's music and effects are a score: events in `src/cine/score.ts` (pure, tested), voices and the player that keeps them on the film's clock in `src/game/music.ts`, driven from `IntroScene.update` (`sfx.scorePump`) |
| Controls | `src/game/input.ts` (must keep producing the core `Input` shape). Touch layouts are numbered (`CFG.touchLayout`): 0 = zones and swipes, 1 = button pads drawn by `src/game/pads.ts` (movement pad arrowed, trick pad lettered X · A · B · Y: `TRICK_LETTERS`, shared with the how-to card). Add a variation as a new number; leave the others working. The player-facing description of every control is the how-to-play card, `src/game/howto.ts` — update it with any control change |

## Playtest recordings — investigate feedback, don't guess

Every human run is recorded (inputs per step; the sim is deterministic) and, while the dev server is running, saved to `runs/` on the dev machine — phone runs over Wi-Fi included. `runs/` is git-ignored. A run is saved when it ends (out of lives, finish line) or is left through the pause menu after more than 3 s; closing the tab mid-run loses it.

- `npm run replay` — report for the newest run: bails with their cause, **jump presses and trick swipes that did nothing** (and whether a jump buffer or coyote time would have caught them), every grind, and the moments the player flagged.
- `npm run replay -- --all` — one line per run plus totals. Start here when handed a batch of feedback. A run marked "another ruleset" is from before 0.27.0 or was played with a since-retired switch off: read it on the tag `v0.30.0`.
- `npm run replay -- --perf` — every run against the bar for smoothness below: `ok`, `ok?` (recorded before the frame clock, 0.27.3), `held` (the device held the run back: Low Power Mode, heat — not a regression) or `FAIL` with what failed, then a line per browser, device, build and picture. `--who <name>`, `--since <date>`, or a folder. Start here when he says it feels choppy.
- `npm run stagestats` — the stage runs of this ruleset, stage by stage: scores against the second star, which stars were earned, bails by cause and the spots where they gather, held grabs, pick-ups. `-- atx1` adds a line per run; `--who <name>` one tester, `--since 2026-12-14`, `--dir <folder>`. Read-only: it is the evidence for `retarget`, not a replacement for it.
- `?replay=latest` (or a file name) plays a run back in the game; add `&at=12.5` to jump to that second and hold the frame. Use with a screenshot to *see* a moment.
- **Every recording also carries how the run performed on the device** (T-35): fps, average / p95 / worst frame, slow-frame share, our code per frame, the picture's size, zoom, Z and orientation, the boot timeline, and the first hitches with the second they happened. The report prints it and `--all` shows fps per run. Read that before asking him for a `?fps` screenshot. Those frame times are Phaser's 10-frame average and skip a run's first second; since 0.27.3 (T-35a) the report also prints the unsmoothed frame clock and, per 10 s, the frames that took no sim step or two (stutter at a steady frame rate) — read those lines (`frame clock`, `frame beat`, `uneven frames:`) when he says it feels jittery and the fps looks fine. Since 0.27.4 (T-35b) the loop snaps a frame that is one step long to exactly one step (`game/pacing.ts`, `frameSnapMs`), so `uneven frames:` should be near 0 on a 60 Hz screen.
- The player can flag "that felt wrong" mid-run (flag button top centre, or F). Flags appear in the report with the 3 seconds before them.
- **Testers' runs (ER-D1).** A build made with `VITE_RUN_COLLECTOR` set (the Pages workflow sets it from the repo variable `RUN_COLLECTOR_URL`) posts every run to the collector in `collector/` (a Cloudflare Worker; `collector/README.md` is how to deploy it), keeps up to five it could not send and sends them later, and says so at the foot of the how-to card. `npm run pull` copies new ones into `runs/` (needs `SK8_COLLECTOR` and `SK8_READ_TOKEN` in `.env.local`). Each carries `who`, a random name for the browser, so one tester's runs can be read together. With no collector set, a run goes to the page's own server by the relative path `__run` (dev and preview answer it), as before.

**Feel changes follow `docs/PLAYTEST.md`:** one ID and one commit per change, each behind a switch in `config.ts` (`DEFAULTS` + `TRIAL_OFF` + `KNOBS`) until it is settled, and `npm run replay -- --verify` must keep passing. Read that file before changing any rule in `core/sim.ts`.

When working through playtest feedback: find the note in the recordings first, state it as something countable ("7 of 31 jump presses ignored within 150 ms of landing"), change one thing, and re-run the same recordings' numbers where possible. A recording only replays exactly on the code and tuning that made it — the report says when it no longer matches.

## Performance — the game has to feel buttery

Target: locked 60 fps on a mid-range phone. Treat a perf regression like a failing test.

Budgets (checked by `npm run perf`): JS under 3 ms per frame; no text drawn during steady gameplay.

Rules that came out of a real incident (v0.2 shipped at <10 fps and a 10 s load):
- **No Phaser `Text`, ever.** Use `graf()` for fixed strings (drawn once, cached) and `num()` for anything that changes per frame (pre-drawn glyph sprites). `Rubik Spray Paint` is ~10× slower to draw than the other fonts — only via `num()` or cached `graf()`.
- **Never `strokeText`.** Fat outlines on these fonts took 5 s on macOS. `stamp()` in `ui.ts` builds outlines by smearing a fill-only glyph mask; keep it that way.
- **World art goes through `World.add()`** (`backdrop.ts`). The world is drawn at 640×360 and upscaled once; only UI is drawn at full canvas resolution. Don't put full-screen layers on the scene directly.
- **Nothing is generated mid-run that could be generated up front.** Warm textures in `create()` (see `warmSkater`, `warm`). A stage's rails, ledges, shops and blocks are painted before the run (ER-P1, `GameScene.featureSteps`: behind the title card, a building a step) and kept until another stage or course starts; only the endless courses paint a feature as it scrolls in.
- **No per-frame allocations in `update`/`draw`** (no `new Set`, array spreads, closures, template strings that feed textures).
- Boot work goes in `textureSteps()` (one step per frame, drives the loading bar). The loading screen itself is plain HTML/CSS in `index.html` and may only animate `transform`/`opacity`.
- No full-screen flashes, ever (photosensitivity, and it reads as a glitch).
- No MSAA (`antialiasGL: false`), no full-screen filters/shaders without measuring first.
- The picture's sharpness (Z) steps down a level after a run spent more than 30% in slow frames, and climbs back after clean runs: 3, then 6, 12, 24 as a device keeps failing (ER-P4, `game/quality.ts`, tested). Settings shows a softened picture and a way to sharpen it. **A run the device itself held back does not count (ER-P4a, 0.36.0):** every frame slow with our code inside budget is Low Power Mode or heat, not the picture (`deviceHeld`); only five such runs in a row step it down, once and without raising the count.
- `?fps` on the URL shows live fps and frame ms during a run, and on the menu a boot timeline (`code · fonts · engine · sky · … · menu · first-draw · lettering`).

How to chase a performance problem (learned the hard way):
1. **Measure on the human's device before changing anything.** Ask for the `?fps` line. Headless Chrome renders in software, so its frame *pacing* means nothing — only its CPU numbers do.
2. **Your machine is not their machine.** The same menu build took 0.2 s here and 5.1 s on the user's Mac (one canvas call, `strokeText`). If your numbers look fine and theirs don't, add finer timing marks (`bootMark`) and ask again rather than guessing.
3. **Fix the biggest number, then re-measure.** Record before/after in DECISIONS.md.
4. If a step can't be made fast, hide it behind the loading screen (`textureSteps`) — never let it land mid-run.

**The bar for smoothness (set 2026-12-14 on 0.27.4, when he called the Mac and the iPhone "good and buttery").** Read it off
`npm run replay` for a human run; all four hold or it is a regression to explain:
- `uneven frames:` no more than the run's frames over 25 ms, and under 1% of its frames (a 60 Hz screen with no late frame: 0);
- slow frames under 1% of the time;
- our code under 3 ms a frame (the budget above);
- the unsmoothed clock's average within 0.05 ms of the screen's beat (16.67 at 60 Hz, 8.33 at 120).
The runs that set it: Mac Chrome, external 60 Hz screen, Z2: 0 uneven, 0 late, worst 18 ms. Mac Safari, laptop screen, Z4:
3 uneven and 3 late in 21 s (before T-35b: 637 uneven in 73 s). iPhone Safari upright, Z3: 32 uneven of 5931 frames (0.5%),
88 late, worst 41 ms, 0.1% slow, our code 1.5 ms. A fps figure alone never clears this bar: 59 fps was what the stutter read as.
**Before calling a slow run a regression, rule the device out.** An iPhone in Low Power Mode is held to 30 frames a second in
Safari with a slowed processor: his run of 2026-12-15 read 23 fps, 100% slow, our code 2.4 ms and a 28 s boot, on a build that
ran at 59 fps on the same phone that day. The signs: at or under 30 fps for the whole run, our code still inside budget, a boot
many times its usual length. Ask about Low Power Mode, heat and charging, and compare the same build's other runs, first.

Reference numbers (user's Mac, Chrome, zoom Z4, 2026-11-18): 60 fps / 16.7 ms per frame; boot 551 ms. iPhone (Safari, zoom Z3, testers' build 0.10.1, 2026-12-04): 60 fps / 16.7 ms per frame during STREET and STACKS runs; boot 810 ms (code 479 · fonts 114 · first-draw 66 · wall 36). Same phone on the dev server over Wi-Fi boots in 2695 ms (code 1516, first-draw 441) — dev-server boot numbers are not representative. A repeat load booted in 569 ms.

## Committing and pushing — the route that works

**His rule (2026-12-10, in his words): "in general merge to main to get builds to testers ASAP. only stop and ask if it is a
very big or risky change".** This file is enough: a new session does not need him to say it again. Do not hand
him a `git push` to run. Two things break the obvious approach when Claude works through the desktop app's
shell on his Mac (`device_bash`), and both have a fix:

1. **Git leaves `.lock` files and later commands fail with "File exists".** That shell cannot delete files
   until he allows it. Before the first git write of a session, ask with `device_request_delete_permission`
   for this folder (he sees a prompt and decides). If stale locks are already there, remove them once
   deletion is allowed — only ones no running git holds.
2. **`git push` from that shell fails ("could not read Username").** It has no GitHub credentials and should
   not be given any. The Claude GitHub App is what can push, and it works from the cloud side of the session:
   - commit in this folder as usual;
   - `git bundle create .git/push.bundle origin/main..main`, then `device_stage_files` on that file;
   - attach the repo with push access (`add_repo`: owner `zonabi`, repo `sk8scroller`, access `push`) and
     clone it once in the cloud workspace;
   - there: `git fetch <staged bundle> main && git merge --ff-only FETCH_HEAD && git push origin main`
     (same commit hashes, so nothing diverges);
   - back here: `git fetch origin`, delete `.git/push.bundle`, and check `git status -sb` shows no "ahead".

**What a push to main sets off (ER-D2).** `.github/workflows/pages.yml` runs `npm run check`, `qa` (four jobs side by side),
`perf` on three screens and `review -- --all`; only when all pass is the build published, and the first publish of a version is
tagged `v<version>`. A red run means testers still have the previous build: read it (`gh run list`, `gh run view --log-failed`)
and fix it, do not leave it. An older build is `git checkout v0.27.0`.

A session that already runs in the cloud clone just commits and pushes there. Either way, say the push
landed only after `git ls-remote origin main` shows the new commit. If a permission request is declined or
blocked, stop and tell him — do not look for another way round.

Never commit `package-lock.json` churn that the task did not cause.

## Definition of done

1. `npm run check` passes (`check:fast` between edits is fine; the full one before you say done). New rules have a test. If the bot's median distance drops, you made the game unfair — fix it or justify it in the PR.
2. Anything under `src/game/` → `npm run perf` and `npm run qa` pass. Visual change → ran `npm run shots` and looked at the images.
3. Touch and keyboard both still work (every action needs both).
4. Docs updated: tick the card in `docs/BACKLOG.md`; if you made a non-obvious choice, add 2–3 lines to `docs/DECISIONS.md`.
5. One task = one branch = one focused commit series. Don't refactor outside the task.

## Conventions

- Two resolutions. Pixel art lives on a 640×360 grid (`ART_W`×`ART_H`), shown with nearest-neighbour filtering. The canvas is the screen's size in art units (`AW`×`AH`) × `Z` (2–4) so text and UI shapes are sharp, not pixelated. Scenes work in art units; `setupCamera()` applies the zoom.
- **The screen is not always 640×360 (T-33, T-34).** `AW`, `AH` and `PLAYER_X` in `view.ts` are live values set by `layout()` from the window: 640–852 wide sideways (to 1120 on a zoomed phone), 400 × 620–900 on a phone held upright, 480 × 560–780 on a tablet held upright. Read them at use; lay UI out from `AW / 2`, the edges and `V.safe*` (notch), never from fixed x. The world layer shows `V.ww`×`V.wh` art px from row `V.wt`, `V.s` times bigger: world code stays in the fixed art frame (GROUND 304) and uses `V.ww` for "the right edge"; UI that follows something in the world converts with `ux()` / `uy()`. The layout can change mid-run (`GameScene.relayout`), so anything placed on the HUD goes in `placeHud()`. `npm run phone` takes screenshots at iPhone sizes; `VIEW=phone` / `VIEW=upright` before `npm run perf` measures them.
- Core world units → art pixels is `K` (4/3). Core uses y-up (height above street); `game/` converts.
- Art style is 16-bit console (Genesis/SNES): 3-tone hue-shifted ramps, light from upper left, ink outline per body part, ordered dithering for gradients. Use the helpers in `art/pixel.ts`; no flat unshaded rectangles.
- UI style is street art: graffiti lettering with fat outlines, colour fades, block shadows, slight tilt; stickers and tape for panels.
- Fakie sprites (rolling backwards, still travelling right) are never a plain mirror. Rules the user approved: knees deeper and hips back; head turned over the shoulder toward travel (`head3`); the **leading arm** — camera side, the shoulder being looked over — reaches toward travel with the upper arm out and the forearm dropping to the hand, nearly straight; the other arm trails. Grabs keep their hands on the skate. See `lookBack` / `FAKIE_TWEAKS` / `drawFakie` in `art/skater.ts`, and check with `npm run fakie`.
- Keep `maxTextures: 1` in `main.ts` (works around a Phaser 4 batching glitch, see DECISIONS).
- All randomness through `core/rng.ts`. Same seed + same inputs must give the same run (there is a test).
- All art is generated in code at boot (`game/art/` → `game/textures.ts`). Hand-drawn sheets can replace it later under `public/assets/` using the same texture keys.
- Asset and fetch paths must be relative (`base: './'`): the testers' build is served from `/sk8scroller/` on GitHub Pages.
- Depth on stacked decks: of two overlapping rails or ledges the higher one is further back — drawn behind the lower and tinted darker (`decksInFront` in `GameScene.ts`). The exception is a recessed ledge (`step: 'setback'`): it stands back against the wall, so it is behind every deck on the street's line and puts nothing behind itself (`recessed()`); and where a rail of the street's line stands in front of one, the skater is behind that rail for the rail's whole length — before the ledge, on it, after it, on the street or in the air — and in front only while on a deck of the street's line (`findZone` in `GameScene.ts`; his word, 2026-12-18). An upper deck may be dressed as something else (`skin`: fence, awning) but must stay a rail in the rules, and whatever it is dressed as must make sense where it stands (an awning comes with its shop, and a shop stands in the back wall's line: at its foot and dimmed like it, but taller than it since T-29c/d, 136 art px, because a storey has to fit a skater. The awning's bar is the rail and its height belongs to the rules; the canvas climbs from the bar back to the wall); pick looks with `Level.skin()`, never the level's rng.
- Original characters only. No real skater names, brands, or copyrighted music/art.
- Things only a human can judge (game feel on a real phone, tilt, audio latency) — don't guess. Leave a note under "Needs human playtest" in `docs/BACKLOG.md`.
