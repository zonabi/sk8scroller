# Backlog

One card = one agent session = one branch. Pick the top unticked card unless told otherwise.
Every card's last step is `npm run check` (and `npm run shots` if anything visual changed).
`[H]` = needs a human (device, taste, money). Agents prepare; a human decides.

## Needs human playtest (agents append observations here)

- **Third batch of 2026-12-07 (0.17.0), unplayed.** *Taller storeys (T-29d):* do the blocks and shops now look the right size next to a skater? The awning is NOVA-only from the street and **the third floor is NOVA-only from the second** — is that acceptable, or should there be a step between floors (a fire-escape stair landing) so everyone can climb? Is the 50 jump from awning to second floor comfortable for TANK? *Spacing (T-29e):* do the gaps between buildings read as alleys, and are the jumps across them fun or fiddly? *Alleys in the wall (T-30):* right look, right number (two per 1920 px of wall)? *Push window (P-23a):* does a push made when the kicker comes into view now give the higher jump?
- **Second batch of 2026-12-07 (0.16.0): uphill and the push bonus (kickers included) approved.** Still unjudged from it: *Shops (T-29c):* taller than the wall now, awning canvas climbing above its bar — do the door and the storey finally read right, and does the shop look right standing a third taller than the wall beside it? Should apartment ground floors grow to match (that moves the balcony rails)? *Uphill (T-24c):* there is now no slowdown on any slope in the game; is that what he wants until longer climbs exist? *Push into a ramp (P-23):* is 113 px against 96 "a tad", and should kickers get it too (they do)?
- **First batch of 2026-12-07 (0.15.0): downhill speed, the camera and the combo cap are approved by him.** Still unjudged from it: *Slopes (T-24b):* is a third faster downhill now something you feel, or does the speed need to last longer on the flat (it is gone in about a second)? *Camera (T-25a):* does an ordinary jump with every skater leave the picture still? *Doors (T-29b):* do shop and apartment doors now look like doors a skater fits through, and is the shorter awning canvas all right — if not, his next step is taller storeys. *Combo cap (P-21):* does ×8 feel like a ceiling you hit too soon on a normal line, and do apartment lines still pay too much? *No distance points (P-22):* is STAGE 1's second star (15,000) still in reach?
- **Rails: settled** (2026-12-07: "it feels good now, balance is right, especially for the starter stages"). Later stages may want them harder; that is a per-stage question, not a retune.
- **Ledge hits on STACKS (S8), still not looked at:** 8 of his 9 obstacle bails there were rolling into the face of a ledge without jumping, five of them 11–13 s into the run, so probably one early pattern (the ledge under a shop awning is the suspect) that does not read as "jump this". He asked to be reminded what it was (2026-12-07); no decision yet.
- **Intro cutscene (T-20, 0.10.1):** plays on every launch before the menu, 30 s, skip bottom right. Shots approved by him as an animatic (2026-12-03); not yet judged inside the game. On a phone: does it hold its 30 pictures a second, is the skip easy to hit, and should it play every launch or only the first? No sound yet.
- **Apartment blocks (T-29, 0.14.0): unplayed.** The climbing bot makes every level with every skater (T-29a), so the line is possible; in S10 he rode 2 of 4 second-floor balconies and no third floor. To judge: can a person make the climb awning → second floor → third floor comfortably, is the third floor too high or the camera's follow right up there, do the blocks read as apartments, is STREET better or worse for having them (`apartments` toggle).
- **Camera (T-25, 0.13.0): unseen in motion by a person.** To judge: on SLOPES, is the climb and the sliding skyline smooth and pleasant or does it swim; is the 40 px step in the wall top at each slope acceptable; on STREET / STACKS, is the few-px drift on kicker jumps welcome or a distraction (`camFollow` 0 turns it off). Check on the phone with `?fps`.
- **SLOPES (T-24, 0.12.0): being played by him (2026-12-04), no verdict yet.** To judge: is the speed change the right size (a mechanic or a flavour?), does the higher jump off an up-slope feel like something, is the drop too quick into what follows, and does the look hold up in motion (stills: `shots/slopes-up.png`, `shots/slopes-down.png`).
- **Stage 1 (T-23):** played by him 2026-12-04 on the phone build: "feels pretty good and fair", length good, "maybe a bit easy" but fine for a first stage; cheer animation fine. The restart was too seamless — changed in T-23a, which he has not played. Still unjudged: the score for the second star, "no restarts" as the third.
- Balance tuning: approved on Mac keyboard after P-01 (S2, S3). Not yet felt on a phone.
- Tilt axis/sign in `game/input.ts` is untested on a real device.
- Trick descriptions in TRICKS.md should be checked by someone who skates.
- Grind stances in `art/skater.ts` are side-view approximations; check each reads as the right trick.
- Art style approved by the user on a Mac retina display (2026-11-18). Not yet judged on a phone.
- Performance: 60 fps on the user's Mac (Z4, boot 551 ms) and on his iPhone (2026-12-04, Z3, STREET and STACKS, boot 569–810 ms on the testers' build). Stage 1 not yet measured on the phone.
- **Sound accepted on Mac** (2026-11-20: "good enough for the feel"). Still unheard on a phone. Levels were balanced by measured loudness only. Needs a listen on phone speaker and headphones: is anything harsh, too loud, too quiet, or annoying on repeat (roll loop, grind scrape)? Does audio start on iPhone after the first tap?
- Full-screen button untested on Android/iPad; iPhone route is Add to Home Screen.
- Spin turnaround approved in play; flips still rotate the side-view sprite.
- Fakie sprites (roll, jump, fall, landing, grinds, air tricks) approved 2026-11-19 from stills and play on Mac.
- P-12: touch tap in the air now turns you round instead of doing the up trick — needs judging on a phone.
- **P-13 touch button pads** (left = arrow keys, right = W A S D) are the default on touch from 0.8.0. Never touched by a real thumb: check reach from a natural grip and whether the pads cover anything (size and position were adjusted once in P-13a and approved). Position, size and faintness are sliders in the tuning panel.
- **Rail difficulty (P-15, P-15a, P-16)** was tuned on a modelled player, twice in one morning. Needs a phone session: does plain grinding now ask for steering without feeling unfair, and what does a quick pair of trick buttons cost?
- **P-17 drop off a rail** (↓): never felt. Does the fall read as a deliberate step-down?
- **Pause and settings** (T-05): check on the phone that the ❙❙ button is reachable but not hit by accident, that the game pauses when you switch apps, and that left-handed pads feel right.
- **Tutorial** (T-04): only ever completed by a script. Does a real first-timer get through each lesson? Is three seconds enough to read a prompt? Is the balance lesson (stay on 1.5 s) fair with the new rail sensitivity?
- **Upper decks drawn further back** (T-16b, his note: "higher level rails should always be further back… could be a fence, a wall, a canopy from a pizza joint"): higher overlapping rails now draw behind lower ones and a shade darker; some are dressed as a chain-link fence or a shop awning. After his note that a bare awning looked out of place ("we need a pizza joint or some business that makes the awning make sense"), every awning now comes with its shop: painted front, lit windows, door and a sign (PIZZA, TACOS, DELI, NOODLES, SLICE). Shops only exist on the STACKS course. They were rare at first (none in the first 40 s of 117 of 200 levels — he played and saw none); from 0.9.3 every ledge-under-rail is a shop. 0.9.5, after his screenshot ("the storefront looks and feels too small — the store's top should be at the same level as the wall in the back"; "it looks like the storefront is up on the sidewalk, it should be at the same depth as the main wall"): a shop is now exactly as tall as the wall, stands at the wall's foot, is dimmed like the wall and drawn behind every deck; only the awning stays bright. The triple-decker's top rail is no longer an awning (too high for a wall-height shop). 0.9.6 ("looks and feels better, but let's also move up the awning rail level"): awning raised from 46 to 54 — a real layout change on STACKS, the first since the course shipped. Every skater still reaches it from the ledge and from the street; 54 is about the ceiling while the sign has to fit under the wall's top. His eye needed on both looks, and on what else an upper deck could be (wall top, sign, scaffold).
- **Stacks course** (T-16a): only the bot has skated it. Can a person reach the upper rails on purpose? Is it readable which rail you will land on? Should riding high pay more?
- **Pads on iPad** (P-13b): lower-corner position built from his description, on an emulated iPad. Needs his hands on a real one: reach, size, and whether he wants them below the picture in the black band.
- Push approved; strength raised to 22% (P-05a) and awaiting a play. The pre-jump trick buffer (P-07) is on trial with no direct comment yet.

## Tooling done

- [x] **Run recording + replay analysis** (2026-11-19). `npm run replay`, `?replay=`, flag button.
- [x] **Live tuning panel + change switches** (2026-11-19, P-00). See PLAYTEST.md.
- [x] **Playtest triage skill** (2026-11-19). Proposed to the user as `playtest-feedback-triage`; the method itself is in PLAYTEST.md.
- [x] **Fakie sprite sheet** (2026-11-19). `npm run fakie` → `shots/fakie.png`.

## M1 — Feel

- [x] **P-09 Mid-trick slams — investigated 2026-11-23 (PLAYTEST.md, S7).** Late presses of long tricks, not a bug; the fix is a design choice (T-15 loadouts, or tap/hold). Original card:  S3: 23 slams in 9.8 min, 26 of 143 air tricks unfinished at touchdown. Break down by trick, air time left and whether a second trick was queued; propose one change. Follow PLAYTEST.md.
- [x] **P-10 Ignored trick presses — classified 2026-11-23 (PLAYTEST.md, S7).** Nothing to fix. Original card:  S3: 56. Classify them with `npm run replay -- --all tests/golden-runs`, then decide whether anything needs fixing.
- [x] **P-11 Progression pacing.** Done 2026-11-21: about five minutes of play per level (see PLAYTEST.md). Needs his verdict after a few sessions from a reset save.
- [ ] **P-08 [H] Real blading names — PARKED by the user.** Proposal is in TRICKS.md ("Naming model"). Waiting on his answers: spin direction for truespin, natural side for switch, groove-trick names, corrections to the table. Do not build until he picks it up.

- [ ] **P-19 Jump buffer (proposed, needs his OK).** S7: 12 of 30 jump presses made in the air were within 150 ms of landing and did nothing. Standard forgiveness: fire the jump on touchdown. Behind a switch like every feel change.
- [ ] **Run length [H].** Median run is 39 s; he wants 3–5 minutes. Needs his decision: lives that come back, more lives, or a gentler start.
- [ ] **T-01 [H] Device playtest + tuning pass.** Play 20 runs on a phone. Adjust only `config.ts`. Record before/after values and why in DECISIONS.md.
- [x] **T-02 Sound effects.** Done 2026-11-18 (`audio.ts`): roll and grind loops, 12 one-shots, mute (menu toggle / M). Tuned blind — see playtest notes. Original card:  `game/audio.ts` using WebAudio synthesis (no asset files yet): roll loop pitched by speed, grind scrape, jump, land, bail, bank sting. Driven only by SimEvents. Mute toggle saved in storage. Accept: no audio before first user gesture; no console errors in `shots`.
- [ ] **T-03 Manuals.** New `manual` mode in sim: swipe down on landing within 0.15s to enter; own balance meter (forward/back); counts as a combo entry and keeps the combo alive; ends on jump or balance loss. Tests + bot unaffected. Touch + keys.
- [x] **T-04a How-to-play card.** Done 2026-11-21 (`game/howto.ts`, styles in `index.html`). Shows once before the first run, and from the menu (HOW TO PLAY, or H). Draws the controls for the device in hand: touch pads, keyboard, or thumb zones. Replaced the menu's tape strips, which still described the old swipe controls.
- [x] **T-04 Playable tutorial.** Done 2026-11-21 (`core/tutorial.ts` rules + test, prompts in `game/tutorialText.ts`, wiring in `GameScene`). Eight lessons on an empty course: jump a cone, grind, balance, switch up, air trick, drop off, push, fakie. A missed lesson repeats; nothing costs a life; no XP, no recording. Offered on first launch from the how-to card, and from the menu card any time. Prompts are worded for pads, keyboard or thumb zones (zones skip the drop lesson), and the pad button to press pulses green.
- [x] **T-05 Pause + settings.** Done 2026-11-21 (`game/pause.ts`, `game/panels.ts`). Pause: ❙❙ button top centre, P or ESC, and automatically when the page is hidden; sheet has resume, restart, how to play, settings, quit. Settings (menu and pause): sound, left-handed pads, tilt, and on the menu a two-tap progress reset. ESC no longer quits straight to the menu.
- [ ] **T-06 Landing quality.** Releasing/pressing near touchdown gives "clean" (bonus multiplier) vs "sloppy" (speed loss). Adds skill to every landing.

## M2 — Look

- [ ] **T-07 [H] Art bible + one hero sprite.** Decide final skater size and animation list (roll, push, crouch, jump, fall, land, 4 grind stances, 3 grabs, spin, flip, bail). Produce one skater sheet in Aseprite as the reference.
- [ ] **T-08 Sprite pipeline.** Load atlases from `public/assets/`, keep texture keys, fall back to generated placeholders when a file is missing. Animation state chosen from sim state in one function.
- [x] **T-09 Graffiti lettering + HUD pass.** Done 2026-11-18 (`ui.ts`).
- [x] **T-20 Intro cutscene, first cut.** Done 2026-12-02 (0.10.0): the 13-shot intro from `src/cine/scenes/intro.ts` plays between boot and menu (`game/IntroScene.ts`), with a skip control (bottom right, or ESC / Enter / Space) and an `intro` link on the menu to watch it again. Story system: `docs/story/README.md`. Follow-ups: his review notes on the shots, sound, graffiti lettering for the titles, a textured (GPU) renderer if phones can't keep up.
- [x] **T-10 Environment sprites.** Done 2026-11-18 (`art/world.ts`). Follow-ups: more wall/obstacle variety, a foreground layer.
- [ ] **T-10b Animation depth.** In-between frames: push cycle to 6–8 frames, take-off and landing frames, per-trick grab-in/out. (Spins already use an 8-frame turnaround, `drawSpin`.) Next candidate: give flips and Misty the same 3D treatment.

## M3 — On the phone

- [ ] **T-11 [H] Capacitor iOS shell.** Follow TECH.md. Landscape lock, status bar hidden, safe areas.
- [ ] **T-12 Haptics.** `@capacitor/haptics` on land / bank / bail, behind a no-op wrapper on web.
- [ ] **T-13 [H] Tilt verification + calibration.** Confirm axis in both landscape orientations; add "hold level and tap" calibration.

## M4 — Depth

- [ ] **T-14 Special meter.** Fills on banked combos; spend for signature trick or boost.
- [ ] **T-15 Loadout screen.** Choose the trick per slot from unlocked ones.
- [x] **T-16a Stacks course.** Done 2026-11-21: a second course, STACKS, with rails over rails and ledges (double-decker, steps up, steps down, triple-decker, high rail over cones). Chosen on the menu (sticker beside SKATE, or C). Climb by jumping rail to rail, come down with ↓. Bot clears it 200/200 for every skater; `npm run sim` now reports both courses. No bonus for riding high yet.
- [x] **T-23 Finite stage, first cut.** Done 2026-12-04 (0.11.0) on his answers (finite stages, lives with a checkpoint or two, crew pals cheering at the checkpoints). `core/stage.ts` (a stage is data), rules in `core/sim.ts` (`checkpoint` / `respawn` / `finish` events), fixed layout in `Level.layOutStage`. STAGE 1 is on the menu's course sticker beside STREET and STACKS: street art, 12,000 px, two checkpoints, a finish gate, three stars (finish · 15,000 points · no restarts), results screen, best stars saved. Out of lives = back to the last checkpoint, never game over. The other three crew members stand at the checkpoints and the finish line. `npm run sim` checks the bot finishes it every time without a restart. Follow-ups are the cards below.
- [x] **T-24 Slopes on a test course, first cut.** Done 2026-12-04 (0.12.0). New course SLOPES on the menu sticker (`?course=slopes`): the street course with the ground climbing to a raised stretch and dropping back. Downhill is about a quarter faster and uphill a quarter slower, fading on the flat; a jump off an up-slope goes higher and one off a down-slope lower (`slopeSpeed`, `slopeMax`, `slopeJump` under *tuning → T-24*). Rails, ledges, cones and kickers stand on whichever level they are laid on (`Feature.base`). Bot survives 200/200; the other courses and all golden runs are unchanged. Left for later cards: a handrail down a slope, things standing on slopes, the skater leaning with the ground, rails tipping faster downhill, more than two heights (needs T-25).
- [x] **T-24a The wall climbs with a slope.** Done 2026-12-05 on his note ("the wall abruptly cuts off at the slope areas… have the wall slope too").
- [x] **T-28 Glitch sweep.** Done 2026-12-05 after a tester saw a rail "reappear, flicker and disappear" on a bail. Found and fixed: sprites left on screen when the world jumps (sent back to a checkpoint, a tutorial lesson laid out); hidden world sprites being drawn anyway. `npm run qa` now hunts for both. See DECISIONS.
- [x] **T-29 Apartment blocks with fire escapes.** Done 2026-12-05 (0.14.0) on his ask for apartments with awnings, fire-escape balconies and ladders as new rail lines. Three patterns on STREET and STACKS: stoop → shop awning (54) → second-floor balcony (84) → third-floor balcony (132), and a walk-up without the shop. Each balcony is a rail with its stretch of block behind it; ladders are scenery. Toggle under *tuning → T-29*. Ideas not built: climbing a ladder, a roof to skate, a balcony-to-balcony gap between two blocks.
- [x] **T-29a A bot that climbs.** Done 2026-12-05 on his question ("why don't we have the bot climb it? would give us test coverage too"). `climberInput` in `core/bot.ts`: the plain bot plus a jump for any higher rail it can land on, timed from the jump's own arc. `npm run sim` now fails if it cannot get onto the fire escapes: it rides 99.5–100% of those it passes with all four skaters (about 2 in 3 are second-floor, 1 in 3 third-floor) and never loses a run. Also `?bot=climb`, two `npm run qa` scenarios, and the balcony screenshot is now the bot's own run. The plain bot is untouched, so its fairness numbers still compare with earlier ones.
- [x] **T-23a Being sent back is felt.** Done 2026-12-04 on his note ("the restart feels weird, like seamless"): you start 180 px before the checkpoint at a tenth of the starting speed and roll through it again.
- [x] **T-25 Camera that follows you up, with parallax — first cut.** Done 2026-12-04 (0.13.0). The camera climbs with the ground (SLOPES: the raised stretch now sits at normal height with the whole wall showing, and the skylines slide behind at 45% and 20%) and part of the way with a skater who is well above the ground (a kicker jump moves it a few px; an ordinary jump not at all). Four knobs under *tuning → T-25*. Capped at 96 px until the backdrop art is taller. On SLOPES the wall now stands on the ground and steps at the top of each climb. Next for 4–5 decks: taller sky and skyline art, then raise `CAM_MAX`.
- [x] **T-24b Slopes a little stronger.** Done 2026-12-07 on his note ("hardly noticeable, increase it just a small bit"): about a third faster downhill and slower uphill, was a quarter. PLAYTEST.md has the numbers and the answer to how long it lasts on the flat.
- [x] **T-25a Camera dead zone per skater.** Done 2026-12-07 on his note (NOVA's ordinary jump moved the camera): the dead zone is scaled to each skater's own jump.
- [x] **T-25b Taller backdrop, camera cap raised.** Done 2026-12-07 on his go-ahead: skylines and sky reach the bottom of the screen at any camera height, `CAM_MAX` 96 → 200. Nothing reaches past about 90 yet; for 4–5 decks the next knob is `camFollow`, then the lines themselves (T-27).
- [x] **T-29b Doors a skater fits through.** Done 2026-12-07 on his note ("the doors on the first floor of buildings are too small… if the character were to walk up to the door they wouldn't fit"). `npm run doors` for the still. If it is not enough: taller storeys.
- [x] **P-21 Combo multiplier cap (×8)** and **P-22 no points for rolling.** Done 2026-12-07 on his decisions. Rows in PLAYTEST.md.
- [x] **T-24c Uphill only slows you after two seconds, and gently; P-23 a push carries into the jump off a ramp; T-29c taller shops with the awning back.** Done 2026-12-07 on his second batch of notes. Rows in PLAYTEST.md, the shop in DECISIONS.md.
- [x] **P-23a push bonus lasts 2.5 s; T-29d taller storeys, higher awnings; T-29e buildings spaced apart; T-30 alleys in the wall.** Done 2026-12-07 on his third batch. Rows in PLAYTEST.md, reasons in DECISIONS.md.
- [ ] **T-29g A step between floors (proposed, needs his OK).** Third floors are NOVA-only since T-29d. A fire-escape stair landing halfway between the second and third floors would let every skater climb again. New art (`fireEscape` assumes a balcony on a floor line) and a rail in the tall patterns.
- [ ] **T-26 Pickups.** His ask: a few floating items per stage, clearly not obstacles, that last the stage (more speed or a stat up). Suggested to him: put them on the harder lines, and prefer steadier balance / bigger jump / score multiplier / an extra life over raw speed. Waiting on which effects he wants. Could become the third star ("collect them all").
- [ ] **T-27 Lines: several tracks to ride.** His main concept (2026-12-04): early cities 1–3 levels of rails and ledges, later 4–5, lots of vertical action, lines that connect if you can jump across or launch off a ramp or slope. Needs T-24 and T-25. Start by authoring line patterns for a stage rather than random ones.
- [ ] **T-16 Terrain — PLAN ONLY, see `docs/TERRAIN.md`** (drafted 2026-11-24 at his request: slopes, stairs, raised plazas, gaps, in that order, with concept art). Do not build until he answers its open questions. *(stacked rails are done as T-16a; what is left is the ground itself changing height)* Variable ground height: stairs, drops, gaps (fall = bail), upper/lower routes. Needs level + sim + bot changes; do as 2–3 cards.
- [ ] **T-17 Tagging + letter collectibles.**
- [ ] **T-18 Cities and stages — PLAN ONLY, see `docs/CITIES.md`** (drafted 2026-11-24 at his request: 5 cities × 3 stages, a city selector, concept art in `docs/concept/`). Do not build any of it until he answers the open questions there, starting with what a stage is. Supersedes the old card:  Pattern pools + palettes per district; transition every N metres.

## M5 — Retention

- [ ] **T-19 Daily seed + input replay recording.**
- [ ] **T-20 Leaderboard backend (re-simulate replays to validate).**
- [ ] **T-21 Missions + cosmetics.**
- [ ] **T-22 [H] Music licensing / commission.**

## Card template

```
- [ ] **T-NN Title.** What and why in two sentences. Files likely touched.
  Accept: observable outcome; tests to add; anything explicitly out of scope.
```
