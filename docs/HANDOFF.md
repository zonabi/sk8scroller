# Handoff — where the project stands

Updated 2026-12-08 (evening), version 0.20.0. Read after `CLAUDE.md`. Keep this file current: rewrite it at the end of any session that changes the state below.

## State in one paragraph

A playable browser build of the whole core loop: run, jump, grind with balance, switch-ups, air tricks, combos, bails, XP, four skaters, push, and fakie. 16-bit art generated in code, graffiti UI, synthesised sound, an intro cutscene. Every human run is recorded and can be replayed and analysed. **Four courses on the menu's course sticker:** STREET (endless, now with apartment blocks), STACKS (endless, rails above rails), STAGE 1 (the first finite stage: finish line, two checkpoints, stars) and SLOPES (a test course where the ground climbs and drops). The camera climbs with the ground and with a skater who is high up, with parallax. Two bots check the game: the plain one for fairness, a climbing one for reachability; `npm run qa` hunts for misplaced sprites. **60 fps on his Mac and on his iPhone** (measured 2026-12-04 on STREET and STACKS).

## The session of 2026-12-07 in one list

He answered the open questions from the 12-03 → 12-06 batch and six changes came out of it. One commit each; IDs are the commit subjects.

| ID | What | His word so far |
|---|---|---|
| T-24b | Slopes change your speed by about a third (was a quarter) | Asked for it ("hardly noticeable, increase it just a small bit"). Unplayed |
| T-25a | Camera dead zone scaled to each skater's jump, so NOVA's ordinary jump leaves the picture still | Asked for it. Unplayed |
| T-29b | Taller doors on shops and apartment blocks; awning canvas hangs 10 px, was 20 | Asked for it; seen as a still (`shots/doors.png`), not in play. **If doors still read small, his stated next step is taller storeys** |
| T-25b | Skylines and sky reach the bottom of the screen; `CAM_MAX` 96 → 200 | His go-ahead. Nothing visible changes yet |
| P-21 | Combo multiplier stops at ×8 | His decision (chose 8 from 5 / 8 / 10). Unplayed |
| P-22 | No points for rolling along: the score is tricks only | His decision. Unplayed |

Second batch the same evening, after he played 0.15.0 (0.16.0):

| ID | What | His word so far |
|---|---|---|
| T-24c | Uphill costs no speed for the first 2 s, then 40% of what downhill gives. No slope in the game lasts 2 s, so today nothing slows you uphill | Asked for it. Unplayed |
| P-23 | A push still going at take-off: 6% more take-off speed off an up-slope or a kicker | Asked for it ("a tad bit higher"). Unplayed. He said "ramp"; kickers were included on that reading |
| T-29c | Shops 128 px tall (wall is 96); awning canvas climbs 20 px above its bar; door 58 px | Asked for taller storeys and the awning back. Seen only as a still |

His verdicts on the first batch: **downhill speed good** (T-24b), **camera good** (T-25a kept), **combo cap "really good"** (P-21 kept), doors "better, not quite right" (→ T-29c). No word yet on P-22 or T-25b.

Third batch, after he played 0.16.0 (0.17.0):

| ID | What | His word so far |
|---|---|---|
| P-23a | Push bonus counts for 2.5 s before the ramp (was 1.5) | Asked for it. Unplayed |
| T-29d | Ground floors 102, storeys 60; awning 64, balconies 114 and 174. **Third floor is NOVA-only**; awning from the street NOVA-only | Asked for taller storeys and higher awnings, accepted that lines change. Unplayed — the reach question is his to judge (BACKLOG T-29g is the fix if he wants one) |
| T-29e | Buildings no longer overlap: rails 44 apart, an alley's width of wall between them | Asked for it. Unplayed |
| T-30 | Two alleys in the back wall tile | Asked for it. Unplayed |

His verdicts on the second batch: **uphill good** (T-24c kept), **push bonus on kickers good** (P-23 kept).

Fourth batch, after he played 0.17.0 on the dev server (S11, two recorded runs) (0.18.0):

| ID | What | His word so far |
|---|---|---|
| P-24 | A jump pressed on a kicker is the kicker's launch (it was a weaker ordinary jump that wasted the ramp — he did that at 13 of 16 kickers) | Asked for it. Unplayed |
| P-05b | 4 s between pushes (was 2.2) | Asked for it. Unplayed |
| T-29g | **Mock-up only**: a stair landing between the second and third floors, `docs/concept/fire-escape-landing.png` | Asked for the mock-up to understand it. Waiting on his yes/no |

His verdicts on the third batch: **storey and awning sizes right**, alleys fine for now, push window "much better". He confirmed he cannot reach a third floor (TANK).

Fifth batch, after more play on the dev server (0.19.0):

| ID | What | His word so far |
|---|---|---|
| P-23c | Rolling off a kicker with no jump takes half the push bonus | Asked for it ("tone it down just a touch"). Unplayed |
| T-29h | All storeys 102; three-storey blocks are one building with a zig-zag fire escape: balcony (114) → stair handrail you grind up → balcony (216). Joined rails (`Feature.join`). Camera follow 0.7 | Asked for equal storeys, the zig-zag, and a handrail instead of the landing. Seen as a still only (`npm run block`) |
| T-31 | An opaque row of low buildings between the wall and the skylines | Asked for a middle layer. Unplayed |

His verdicts on the fourth batch: **pushes, jumps and the 4 s cooldown "feel right now"** (P-24, P-05b, P-23a kept).

2026-12-08, after he played 0.19.0 (0.20.0):

| ID | What | His word so far |
|---|---|---|
| T-29i | A second three-storey block, from his photo: balconies stacked at 114 and 216, the stair across the wall between them. Hop onto the stair's handrail to ride up; stay on the lower balcony to ride under it | Asked for it as an exploration next to the long block. Seen as a still only |

His verdicts on the fifth batch: likes the taller storeys, the block behind the street and the jump changes; camera "seemed OK"; **the long block (T-29h) stays** — not what he meant, but "quite interesting… the long rail line is fun". More feedback and a phone test of the tall storeys to come.

Settled on 2026-12-07: **rails are right** (P-20 kept); the camera "in general feels pretty good"; **S10's cone slams were deliberate — there is nothing to fix about cones at speed**; he will keep trying for the third-floor fire escape. Earlier in the week (all on `main`): STAGE 1 (T-23, T-23a), SLOPES (T-24, T-24a), the climbing camera (T-25), the glitch sweep and `npm run qa` (T-28), apartment blocks and the climbing bot (T-29, T-29a).

## What the user has approved

- Art style (Genesis/SNES, "think Sonic") and graffiti lettering.
- Performance on Mac ("still feels really good and buttery").
- Feel after P-01…P-04 ("It feels much better now!").
- Push (P-05): "I can notice it and it feels good to boost the player."
- Sound: "good enough for the feel" — no further sound work wanted for now.
- Rail balance after P-20 (2026-12-07): "it feels good now, balance is right, especially for the starter stages." Leave it alone; harder rails for later stages would be a per-stage setting.
- Rail difficulty after P-15, P-15a and P-16 (2026-11-21, on the phone): "The new rail system feels real good!" Leave the balance numbers alone unless he raises them.
- Dropping off a rail with ↓ (P-17, 2026-11-21): "jumping 'down' on a rail also feels good."
- Turn round mid-jump (P-12) and push at 22% (P-05a), 2026-11-21: "feels good"; "stronger push feels right now".
- Shopfronts and awnings on STACKS after T-16e/f (2026-11-23): wall-height shop at the wall's depth, awning rail at 54 — "this feels really good now."
- Fakie mechanic and all fakie sprites (P-06, P-06a…h): "approved here on that fakie addition".

## On trial (shipped, no verdict yet)

- **STAGE 1, the first finite stage** (T-23, 0.11.0) — his decisions of 2026-12-04: stages are finite with a finish line; lives everywhere with a checkpoint or two; a crew pal cheering at each checkpoint. On the menu's course sticker (STREET → STACKS → STAGE 1). Street art, about 65 s for the bot, two checkpoints, three stars (finish · 15,000 points · no restarts). Out of lives sends you back to the last checkpoint with full lives and the score you passed it with; it never ends in game over. Rules in `core/stage.ts` + `core/sim.ts`; `?course=stage` for tools. **His verdict after a first play (2026-12-04): "feels pretty good and fair", length good, maybe a bit easy but fine for a first stage, cheer fine.** His one note — being sent back was so seamless he did not notice — is T-23a (start 180 px before the checkpoint, nearly standing), which he has not played yet.
- **SLOPES, a test course for ground that climbs and drops** (T-24, 0.12.0) — his go-ahead of 2026-12-04. On the course sticker after STAGE 1. Two ground heights, one slope size, camera still; speed and jump height change with the slope behind three knobs. Read the T-24 entry in `DECISIONS.md` before extending it. He has played it (S9, S10: his longest run ever, 168 s, is on it); no verdict on the speed or the jump yet.
- **Camera that climbs, with parallax** (T-25, 0.13.0) — his go-ahead. Follows the ground on SLOPES and a skater who is well above it everywhere; capped at 96 px until the backdrop art is taller. Knobs under *tuning → T-25*; two entries in `DECISIONS.md`. **Unseen in motion by a person.**
- **Stairs concept redrawn and approved** (2026-12-04: "the new road stairs look right"): steps belong to the sidewalk, the road beside them slopes.

- **Intro cutscene and the story system** (T-20, 0.10.0) — a 31 s title sequence plays on every launch between the loading screen and the menu: the comp flyer, buckles, a card per skater, the H-block skate, the crew on a rail, title. Skip is bottom right (or ESC / Enter / Space); `intro` on the menu replays it. Built from data in `src/cine/`; the story, open questions and how to continue are in `docs/story/README.md`. **Intro revision 4 approved by him 2026-12-03 (0.10.1)** after four rounds of notes on S08 (three-quarter skate, two feet, rail past the camera). Decided: setups, four different makes of skate, crew SK8ATX and comp Global Grind (both tentative). Parked by him: what they want the win for. **His rule: changes to a scene that is in the game go on a review branch first and reach `main` only after he approves** (`docs/story/README.md`). Nothing has been seen on a phone. Three skills were proposed to him for this work: `sk8-story-room`, `sk8-storyboard`, `sk8-cutscene-animate`.

- **P-11 progression pacing** — his target: 1–2 runs of 3–5 min per level. Built as about five minutes of play per level (XP = seconds + points/1000). His runs are far shorter than 3–5 min (median 35 s), so check with him whether levels feel right from a reset save.
- **Pause and settings** (T-05) — pause button / P / ESC / auto on app switch; settings sheet with sound, left-handed pads, tilt, reset progress. All HTML sheets share `game/panels.ts`. Unseen by him.
- **Terrain is a plan, not a task.** `docs/TERRAIN.md` + concept art: slopes, stairs, plazas, gaps. It decides which cities are buildable (Barcelona and Sydney need it). Wait for his answers.
- **Cities and stages are a plan, not a task.** `docs/CITIES.md` + concept art (`npm run cities`, `docs/concept/`). He asked for plans and test art only ("I don't want to actually add these levels yet"). Wait for his answers to its open questions.
- **Read S7 in `PLAYTEST.md` before touching rails or tricks** — the recordings were analysed on 2026-11-23: he does not steer rails (93% of grinds hands-off), P-18 looks harsh on STACKS, runs are still ~39 s, slams are late presses of long tricks, and a jump buffer is missing. All of it is waiting on his decisions.
- **P-18 the lean follows you**, softened by **P-18a** (2026-12-05, his ask): half the lean and tipping speed carry over to the next rail; how tired the grind was still carries in full so hopping is not a rest. If he says hopping is a hack again, raise `balanceCarry`.
- **Playable tutorial** (T-04) — eight lessons, repeat-until-done, offered on first launch and from the how-to card. Rules live in `core/tutorial.ts`; the course is `course: 'tutorial'` on the Sim. Unplayed by a person.
- **Depth on stacks** (T-16b) — his rule: the higher deck is always further back. Draw order and tint are set in `GameScene.decksInFront`; fence and awning looks are `skin` on a rail (`core/level.ts`, art in `art/world.ts`); an awning is always drawn with its shopfront (`shopfront()`), because he said a bare awning looked out of place. His rules for the shop: top level with the back wall's top, standing at the wall's foot (not on the pavement), at the wall's depth. Looks never use the level's dice, so layouts and recordings are unchanged.
- **Stacks course** (T-16a) — his request for a level with multi-level rails. `course: 'stacks'` on the Sim, own pattern pool in `core/level.ts`, picked on the menu and saved. Recordings carry the course. Unplayed by a person.
- **How-to-play card** (T-04a) — his request: a controls screen on first start and from the menu. Not yet seen by him on the phone. Keep `game/howto.ts` in step with any control change.
- **P-13b pads on tablets** — he found the upper corners wrong on an iPad; tablets now have their own position, size and edge gap (lower corners). If he wants them lower still, the next step is making the letterbox band under the picture take touches.
- **P-13 touch button pads** — left pad is the arrow keys (jump, turn/fakie, push), right pad is W A S D (tricks); faint, set above centre. Built from his spec after S5. First play: "pretty good", then enlarged and moved in at his request (P-13a: "that feels much better"). He wants to iterate on variations: position, size and faintness are sliders under *tuning → P-13*, and `touchLayout` 0 brings back zones and swipes. New variations go in as layout 2, 3…
- **P-14 one thumb, two trick buttons** — touching between two buttons on the right pad presses both; rolling onto another presses it. Watch the next phone recordings for accidental doubles (`padChordDeg` narrows or disables it).
- **P-15 rushed switch-ups** — his idea, to stop a points hack: trick buttons jammed under 200 ms apart on a rail shove your balance, harder under 100 ms. It also taxes his own habit of pressing two trick buttons together (P-14); ask how a quick pair feels.
- **P-15a / P-16 harder rails, eased part of the way back by P-20** (2026-12-05: "slightly more generous… too hard to ride a rail for a while") — he found rails still too easy after P-15 ("both in regular simple grinding and in button-mashing"). P-16 raises general sensitivity (hands-off grinding now falls; it used to be safe on 3 rails in 4); P-15a makes rushed switch-ups escalate. All tuned on a modelled player. P-01 was the opposite complaint (too hard to save), so compare falls per grind with S1 (17 of 153) and S2–S5 (3 of 316) after the next session.
- **P-17 drop off a rail** — ↓ (keyboard or left pad) while grinding steps down to whatever is below. On this level that is always the street; it will matter more once T-16 adds stacked routes.
- P-07 pre-jump trick buffer.
- P-12's touch question is moot on the pads (the tap gesture only exists in touch layout 0). He never said what he was seeing when he asked to jump while grinding; the recordings showed it already worked.

## Parked by the user

- **P-08 real blading trick names.** Proposal in `TRICKS.md` ("Naming model"). He is thinking it over. Don't build it until he brings it back.

## Suggested next steps, in order

1. **His fuller feedback** on 0.19.0–0.20.0 and the phone test he said he would do. Ask for a `?fps` look as a three-storey block of each kind appears. Then his pick between the two blocks, or both.
2. **Ledge hits on STACKS** (S8): he asked what this was and has been reminded — 8 of 9 obstacle bails there were a ledge rolled into with no jump, five of them 11–13 s in. Find the pattern in his `runs/` before proposing anything.
3. **T-27 Lines** — authored multi-track lines for a stage; his core level concept, and now unblocked (camera approved, cap raised to 200). When lines go past three decks, raise `camFollow` so the skater stays on screen.
4. **A second stage / the first city.** `CITIES.md` §9 has his answers; still open there: fixed or fresh layouts (built fixed), how many cities at launch, time of day per stage, and whether the three stars are the right three.
5. **T-26 pickups** once he says which effects he wants (suggested to him: on the harder lines; steadier balance, bigger jump, score multiplier or an extra life in preference to speed).
6. If apartment lines still pay too much under the ×8 cap: bank the combo on a change of level (DECISIONS, 2026-12-07).
7. Parked by him: **T-03 manuals, T-06 landing quality, P-19 jump buffer, P-08 trick names**. **T-11 Capacitor iOS shell** when the web build is worth wrapping.

## How to work with this user

- He skates; trust his eye on poses and trick names over yours, and ask rather than guess on blading specifics.
- He gives feedback in short batches after playing, often five things at once across art, feel and bugs. Build each as its own ID and commit, and say plainly when one could not be reproduced.
- He will ask for more automation if it is on offer ("why don't we have the bot climb it?"): propose test coverage, don't wait to be asked.
- Earlier habit, still true: he gives feedback in short batches after playing. Work through it with the method in `PLAYTEST.md`: evidence from recordings, one ID and one commit per change, each behind a switch. Art-only changes need no switch but still get an ID and a row.
- For sprite feedback, send a still sheet (`npm run fakie`, `npm run sprites`) with each attempt; he judges from those faster than from play.
- Performance is a standing requirement ("it needs to feel buttery"): `npm run perf` after any change under `src/game/`.
- Say what was checked and how. Stills are not the same as seeing it in motion.

## Repo and delivery

- The working copy is on the user's Mac at `~/Documents/projects/zemog-gamez/sk8scroller`. `origin` is `https://github.com/zonabi/sk8scroller.git` (public). Cloud sessions can push to it (Claude GitHub App installed 2026-11-20) but cannot delete branches. **Push after each set of changes** — his standing instruction, repeated in chat 2026-11-21 ("push to github after every change so testers can see the latest"). A new session needs him to say so in the conversation before pushing to `main`; this file alone is not enough. (He said so again on 2026-12-06: "push all things up to main".)
- **Testers' build:** every push to `main` deploys to https://zonabi.github.io/sk8scroller/ via `.github/workflows/pages.yml` (runs `npm run check` first; a failing check blocks the deploy). `vite.config.ts` uses `base: './'` so the build works from a subfolder — keep asset paths relative. Runs played there are not collected (no dev server); only local/Wi-Fi play lands in `runs/`. `package-lock.json` shows as modified locally; that's from his `npm install`, leave it.
- `runs/` is git-ignored and holds his raw recordings. S8–S10 (Nov 27 – Dec 5, 20 runs on STREET, STACKS and SLOPES) are still only in `runs/` on his Mac: read and summarised in `PLAYTEST.md`, not kept. Sessions worth keeping are copied into `tests/golden-runs/` (105 runs: S1–S7, street course only) and must keep replaying exactly (`npm run check`).
- **Working from a cloud session:** develop and run everything (`check`, `perf`, `qa`, `shots`) in the cloud clone, push from there, then `git pull --ff-only` on his Mac through the desktop shell. That shell is Linux looking at a macOS `node_modules`, so `npm run …` fails there (esbuild); to read his recordings on the Mac, install `tsx` once in `/tmp` and run `tools/replay.ts` with it. The pull needs his delete permission each session, and the desktop connection can drop — check `git status -sb` on the Mac before saying it is up to date.
- The dev server picks up changes on reload; no restart needed unless `vite.config.ts` changes.

## Known gaps

- Phone: nothing since 0.10.1 has been measured on it (STAGE 1, SLOPES, the camera, the tall apartment sprites, the taller skyline textures of T-25b). Ask for a `?fps` screenshot on SLOPES and on a STREET apartment block. fps measured 2026-12-04 on his iPhone (60 fps, boot 810 ms on the testers' build; numbers in `CLAUDE.md`). Safari showed its speaker icon during runs, so audio is starting; he has not said how it sounds. Still unreported: tilt axis, full-screen on Android/iPad.
- Touches in the black bars beside the game on a wide phone do nothing (Phaser only hears the canvas); the pads sit inside the picture.
- Flips still rotate the side-view sprite (spins have a proper 8-frame turnaround).
- Trick descriptions in `TRICKS.md` not yet checked by the user.
- 56 trick swipes did nothing in the last session (P-10), not yet classified.
- SLOPES: two ground heights, one slope size, nothing stands on a slope, the skater does not lean with the ground.
- The crew pal's cheer is two frames and the sprites' arms cannot reach above the head.
- Hopping rail to rail never banks a combo; since P-21 its multiplier stops at ×8.
- Nothing tells the player the multiplier has hit its cap.
