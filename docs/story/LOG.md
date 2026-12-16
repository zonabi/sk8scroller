# Session log (newest first)

## 2026-12-15 (23:30) — His notes on 0.34.0 in the game; the street gets its effects (branch `intro-street-sfx`, for review)

**His notes after hearing it on his phone:** the level "a bit too high"; no sound until he turned the phone's silent mode
off ("I don't think I should have to do that"); and "when we show them cruising the city together — add in sound effects
there, their jumps, landing, railing, etc."
- **On main at once (0.34.1), not picture or music:** the score 3 dB down, and the page asks iOS for a playback audio
  session so the silent switch no longer mutes the game (DECISIONS: it also stops other apps' music).
- **Approved on the video ("great, merge in") and on main as 0.34.2.** Built for his review first (branch `intro-street-sfx`): what the four do in S09, heard. `streetMoves()` in the scene reads
  every hop, lock, pop, landing, the kicker, CRUZ's turn and the four launches off the same tracks the picture is drawn
  from (38 moves), so sound and picture cannot drift; the score puts a voice on each: wheels under the whole street until
  the last of them is in the air, a rush of air on a hop, a thud and clack on a landing, a scrape for each grind as long as
  it lasts — steel high with a ring, a planter's edge low, each skater's pitched a little apart so four on the rail are four.
  After the beat cuts for the jump, the last pops, landings and the four launches are all there is. Measured: the effects
  sit 9–12 dB under the music through the street (they were 16–18 under before being raised): present, not on top. His ear.

## 2026-12-15 (night) — Score revision 2 approved and merged (0.34.0)

**His word on the video:** "Nice, approved, lets merge it in." On main and the testers' build as 0.34.0. Heard by him on the video only: in the game, on a phone's speaker, the level against the game's own effects and the silent start before the first tap are still his to judge. Not asked yet: a loop for the menu, and whether 90 a minute stays.

## 2026-12-15 (night) — Score revision 2: harder, chopped, MPC (branch `intro-sound`)

**His word on the first pass:** "nice first attempt, but it sounds too funky, too slow, and not enough boom-bap hip hop
energy. Save this track as a reference in case we want to dig it back up, but try again and make it sound like MF DOOM
style hip hop, heavy on MPC pad smashing etc, punchier sound."

**The first pass is kept:** branch `intro-sound-v1` on origin (the code that plays it), and on his Mac
`docs/story/video/intro-sound-v1-funk.mp4` and `intro-score-v1-funk.wav` (git-ignored, like every review video).

**Revision 2** (same files, `src/cine/score.ts` and `src/game/music.ts`; an original beat in that manner — nothing sampled,
nothing quoted from a record):
- **One beat from the first name card to the end.** v1 nodded at half time under the cards and only then grooved: that was
  the "slow". Now 90 a minute, which is what the picture is cut to — a card is 2.0 s, three beats, so the four cards are
  three bars and every cut lands on a kick or a snare. The street's grid is counted back from the freeze so that lands on
  a beat too. **Faster than 90 means recutting the cards** (1.8 s each is 100 a minute): his call, not done.
- **A chopped loop in place of the played chords** (the "funky" was the electric piano on ninths and the horn answers):
  one dusty minor chord a bar (Cm9 · A♭maj7 · Fm9 · G7♭9), hit like a sample on a pad — held and cut dead, stuttered on
  the sixteenths, the same slice thrown up a third — over a plain sub. A vibraphone note on each name; no horns.
- **Drums played hard and loose:** sixteenth hats swung at 64% with uneven hands, the snare 14 ms late with a clap on it,
  ghost kicks, snare rolls smashing into the first card, the street and the title. Every drum is shorter and louder at the
  front, and the kit goes through a soft clip (`driveCurve`) so the hits flatten like pads.
- **The shape:** the loop starts muffled, as if through the shop's wall, while CRUZ rolls up, and opens over the buckles;
  the beat smashes in on CRUZ's card; it stops dead on the rail (clank, the grind climbing); a roll brings it back for the
  street; three beats of nothing for the jump; everything at once on the freeze; the beat back for the title and a last hit.
- Measured: peak −0.8 dB, about 3.4 dB louder overall than v1 (rms −16.3 against −19.7), 41% of the energy above 200 Hz
  (v1: 33%). **Still unheard by anyone here.**

## 2026-12-15 (late) — The intro gets sound: a boom-bap score, first pass for his ears (branch `intro-sound`)

**Decided by the user:** "Let's add some sound here. Are you able to make a generic music track too?" — and the feel:
"boom-bap hip hop!". The intro itself "looks great in-game" (his first word on revision 8 on a device).

**Built for review first (branch `intro-sound`, NOT on main — his rule):** the storyboard's Sound column, as data.
- `src/cine/score.ts`: every hit, note and noise with its second, read off the scene's own shot lengths (a retimed shot
  moves its sound). S01–S08 is scored to the picture — city hum, wheels rolling up, a kick from the push-in, a ratchet on
  each buckle, a scratch, a horn stab and a slow head-nod under each name card, then the beat out for the rail: clank and
  a grind that climbs. S09 is the beat at 92.3 a minute (a bar is 2.6 s; the shot is five): a two-beat pick-up, the full
  beat on the pull-out, four bars in A minor (Am9 · Am9 · Fmaj7 · Dm9, a turnaround on E7), drums out before the jump.
  S10 one held chord and a scratch; S11 the beat back for a bar, ending on a hit that rings into the menu.
- `src/game/music.ts`: the voices, synthesised like the game's effects (no files, nothing sampled, nothing borrowed):
  kick, snare, rim, hats, crash, bass, electric piano, horn stab, scratch, ratchet, clank, grind, wheels, hum, vinyl dust.
  The film owns the clock: the player schedules half a second ahead of the picture each frame, so a slow frame or a skip
  stays in step.
- **A browser plays nothing before the first tap or key of a visit**, so the intro on a fresh launch starts silent: a small
  "tap for sound" sits bottom left until there is sound, and the score joins from wherever the film is. Replayed from the
  menu's `intro` link it has sound from the first frame. The mute in settings mutes it.
- `npm run score` renders it offline as the game would play it, writes a WAV, prints what can be measured, and with
  `--video` lays it under a film from `npm run film`.

**What is known without ears:** peak −2.9 dB (nothing clips), 33% of the energy above 200 Hz (a phone's speaker plays
that part; the kick has a knock and the bass a sawtooth for it), the rail shot is the quietest stretch by design, every cue
lands on its cut (tested). **What is not known: how it sounds.** Nobody here has heard it. Expect rounds, as with the picture.

**To ask him after the video:** is it boom-bap enough (tempo 92, swing 58%, the drum sounds)? Too busy or too thin under
the name cards? The scratch and the horn stab — keep, change, lose? Is the silence before the freeze right? Loudness
against the game's own effects. Should the menu get a loop of its own after it (the board says "menu loop takes over")?

## 2026-12-15 — The crew renamed

**Decided by the user:** RIO is CRUZ, DEX is ROB, NOVA is MARIA, TANK is SHEA, everywhere — intro, game, docs. He waived the review branch for this one ("no need to hold the intro review on a separate branch for this simple update"). The intro reads names from `core/skaters.ts`, so its cards changed with the rules; only comments, shot notes and the storyboard sheet needed the new names. Entries below this one keep the names they were written with.

## 2026-12-03 — His first answers; intro revision 1 prepared for review

**Decided by the user:** setups as proposed; each skater's skates look different (different makes), cutscenes only;
anti-rocker inner wheels about 70% of the outer; crew SK8ATX and comp Global Grind (both tentative); Q-04 parked;
S08's rail should be seen from a slight angle, running away from the camera, not end-on.
**New working rule:** intro changes are made in isolation and reach the game only after he approves them.

**Built for review first (branch `intro-review`, merged at the end of the session):** — the four makes of skate, bigger grind wheels, the
angled rail in S08, the new names on the flyer, title and freeze-frame.

**Revision 2 (same day, same branch):** rev 1 not approved yet — he asked for S08's skate to turn toward the camera too, slide down the rail, and show both legs with the second foot further away. Built as `skate3q()`, `leg()`, `railSeg()` in `src/cine/art.ts`. Brand names: unnamed for now.

**Revision 3 (same day, same branch):** his notes on rev 2 — less boxy depth with dark edge lines, grey H-block, remove the rail stubs ("pill shapes"), rail runs past the camera, S08 shortened to 2.4 s without the parts callouts, bowed legs and tilted skates for a crouched grind. See the scene doc on the branch.

**Revision 4, approved ("it's beautiful, you nailed it"):** skates and legs lifted so the H-block sits on the rail. `intro-review` merged into `main` as 0.10.1 after check / perf / shots.

**Next:** story questions still open (Q-02 tour or single event, Q-04 parked, Q-05…Q-11); brand names for the makes when he invents them (Q-12); sound; phone check of the intro. If approved: merge `intro-review` into `main`, run check / perf / shots, push.

## 2026-12-02 — Intro added to the game build

**Asked for by the user:** a discreet skip control, the cinematic in the game build, pushed.

**Built:** `src/game/IntroScene.ts` (boot → intro → menu), `skip >>` bottom right plus ESC / Enter / Space, a tap
anywhere on the title card, and an `intro` link on the menu to watch it again. Version 0.10.0.

**Chosen without asking (Q-11, still his call):** it plays on every launch. `?nointro` turns it off for a session.

**Checked:** `npm run check`, `npm run perf`, `npm run shots` pass. In headless Chrome: frames from five moments of
the intro looked at, skip by tap and by key, running to the end, and `?bot` going straight to the menu — all work,
no console errors. Not seen in motion, not run on a phone.

**Next:** his notes on the shots; story questions Q-01…Q-04; phone check (see BACKLOG, "Needs human playtest").

## 2026-11-29 — Story system set up; intro POC built

**Decided by the user:** crew of four with a comp to win; PaRappa as the model; the lead is whoever you play;
mixed wheel setups; intro is a ~30 s title sequence; H-block skates in cutscene art only for now.

**Built:** `src/cine/` (engine, lettering, close-up art, intro scene, animatic player), `tools/board.ts`,
`cine.html`, this folder. Intro is 13 shots, 31.1 s.

**Checked:** storyboard sheet and single frames looked at for every shot. Not seen in motion by Claude
(no browser in that session) — motion and timing are unreviewed.

**Placeholders in the intro:** comp name CURB CROWN; who rides which setup; portrait style; block-capital
lettering (the game's graffiti fonts are browser-only); no sound (the `sound` line on each shot is a plan).

**Next, in order:**
1. User watches the animatic and gives notes as `intro S## @ time: note`.
2. Story room: answer Q-01…Q-04 in `BIBLE.md` (crew name, comp, setups, what they want it for).
3. Fix the intro from his notes. Then decide how it goes into the game (`CRAFT.md`, "From animatic to game").

## 2026-12-10 → 12-11 — intro revision 5, on the branch `intro-midlayer` (waiting for his review; not on main)

**His notes (2026-12-10):** "intro needs the middle background layer added"; then, for the shot where the four skate down the street together: different speeds that vary as they go, one speeds up and passes another, one turns fakie early; extend the scene a little and bring in the new art (planters, stores), "show them weaving around and riding lines having fun"; the jump at the end slightly varied, "very subtle".

**Built:**
- The game's block behind the street (`backstreet()`, T-31) in S01, S09 and S11 through `city()` in `src/cine/art.ts`, between wall and skylines at a parallax share of 0.75.
- S09 is 13.0 s (was 8.0); the intro is 34.9 s (was 29.9). S10 and S11 start 5 s later, unchanged. Beats: RIO turns fakie at about 1.5 s and rolls backwards; DEX speeds up and passes NOVA at about 3.4 s; RIO slaloms three cones fakie; DEX grinds a low rail; NOVA takes a kicker onto the TACOS awning while TANK grinds the concrete planter under it; RIO turns forward again at about 7.8 s; all four take the long rail (order now RIO, DEX, NOVA, TANK); the jump is staggered by 1–3 frames and a few pixels.
- `tools/film.ts` (`npm run film -- --scene intro --out …`, also `--shot S09`, `--speed 0.5`) films a scene to mp4 with ffmpeg. Videos in `docs/story/video/`: `intro-midlayer.mp4` (layer only), `intro-v2.mp4`, `intro-v2-street.mp4`, `intro-v2-street-slow.mp4`. Dense strips: `npm run board -- intro --shot S09 --every 0.25`.

**Sent to him:** the three videos and a before/after sheet. Checked in stills only, never in motion and never inside the game.

**For him to judge:** the tricks chosen (DEX fishbrain on the low rail, NOVA mizou on the awning with a Liu Kang off it, TANK frontside on the planter); RIO fakie for about 6.3 s (`FAKIE9.to` in `intro.ts` shortens it); the pass overlaps for about 0.3 s; the turn reads as a small hop-turn; a chain-link fence now sits behind the rail close-up's approach; S01's opening and flyer close-up change a little more than a gap fill.

**If he approves:** bring `src/cine/**`, `tools/board.ts`, `tools/film.ts` and the `film` script to main — **not the mp4s** (80 MB); update README's status (34.9 s) and `scenes/00-intro.md` as revision 5; measure S09's wider street layer in the game (it builds in 50–85 ms in Node, mid-S08).

## 2026-12-14 — intro revision 6, on the branch `intro-midlayer` (waiting for his review; not on main)

**His notes on the revision 5 video** are in `scenes/00-intro.md` word for word: a good first pass; the four still read as one speed and one spacing; no cones or weaving; RIO should stay fakie into a fakie grind; more of the stage furniture; a more interesting opening — a shopfront with the crew and planters.

**Built:** S09 — uneven, always-changing gaps (40–250 px), own depth per skater, wide part held at zoom 1.2; cones gone; RIO turns fakie 1.5 s before the rail and stays fakie through the grind and the jump; furniture from the first wide second and ridden (low rail, brick planter, kicker to awning, long planter; bench and tubs along the wall). S01 — 4.6 s, tilts down to a shop corner with the crew at the flyer, RIO rolling up, NOVA pointing; push-in as before. Intro 35.9 s. `main` merged into the branch first (0.27.4).

**Sent to him:** `intro-v3.mp4`, `intro-v3-street.mp4` (+ slow), `intro-v3-opening.mp4`, filmed with `npm run film`; kept out of git this time (the four revision 5 mp4s are still on the branch and must not reach main).

**For him to judge:** whether the spread now reads as natural or as too strung out; RIO's fakie hop onto the rail and his fakie soul grind; the crew's standing poses in S01 (new, cutscene-only) and whether DEX's crouch reads as buckling up; S10 still freezes RIO forward.

**If he approves:** as under revision 5, plus: S01 now builds a shop and three planters and S09 a wider dressed street — measure both in the game.

## 2026-12-14 (later) — intro revision 7, same branch, waiting for his review

His notes on revision 6 ("much better, still some tweaks") and what changed are in `scenes/00-intro.md`: more variation in gaps and pace through the rail and the jump; RIO fakie in the S10 freeze; street shadows shrink with height and are gone on the awning, planters and kicker. Approved by him in passing: RIO's fakie hop and grind. Still open: whether DEX's crouch in S01 reads. Sent: `intro-v4.mp4`, `intro-v4-street.mp4` (+ slow).

## 2026-12-14 (late) — intro revision 8, same branch, waiting for his review

His notes on revision 7 ("Excellent. Very good overall") and what changed are in `scenes/00-intro.md`: S11 varied (own speeds, a pass, a planter grind, a grab, a rail) on a dressed street; S01's shop is ZEMOG COMICS; DEX stands up after his buckle; a leg in each buckle shot. One line outside `src/cine`: G added to the game's sign font. Sent: `intro-v5.mp4`, `intro-v5-opening-buckles.mp4`, `intro-v5-title.mp4`.

## 2026-12-14 (night) — revision 8 approved and shipped (0.28.0)

He approved it ("Perfect … merge it in and ship it"). On main: `src/cine/**`, `tools/board.ts`, `tools/film.ts`, the `film` script, the boards, G in the sign font — as one commit, without the branch's history (its mp4s stay off main). `src/cine` and the two tools are now formatted with the rest (their `.prettierignore` lines are gone). The branch `intro-midlayer` is spent; it is his to delete. Still open: sound; the intro on a phone (S09 now warms in 83 ms mid-S08 in Node, was 60); a hand on the buckle in S02–S03; how often the intro plays.
