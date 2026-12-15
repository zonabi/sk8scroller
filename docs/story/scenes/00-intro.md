# Scene 00 — Intro / title sequence

Source of truth: `src/cine/scenes/intro.ts`. Sheet: `../boards/intro.png`. Shot table: `../boards/intro.shots.md`.
Status: **revision 8 approved by him 2026-12-14 ("Perfect") and in the game since 0.28.0.** Revision 4 was in the game from 0.10.1.

![Intro storyboard](../boards/intro.png)

## What it has to do

In 36 seconds, with no words: there is a comp → these four are a crew → their skates are special → they roll as one → play.

## Beats

| Beat | Shots | Time | Job |
|---|---|---|---|
| The goal | S01 | 0:00–0:04.6 | Tilt down from the skyline to a street corner: ZEMOG COMICS, planters, the crew at a flyer on the wall. CRUZ rolls up, ROB stands from his buckle, MARIA points. Push in until the flyer fills the frame |
| Gear up | S02, S03a–c | 0:04.6–0:07.5 | Four buckles snap shut, a leg in each boot, one long and three quick. Rhythm: 1 … 2-3-4 |
| Roll call | S04–S07 | 0:07.5–0:15.5 | One card each: face, name, what they ride, their grind. Sides alternate |
| The skate | S08 | 0:15.5–0:17.9 | Three-quarter view down a rail: two feet land, lock on their H-blocks and grind toward us, knees out |
| Roll-out | S09 | 0:17.9–0:30.9 | Tight on one skater → pull out to all four, strung out and never the same distance apart → they play down the street (low rail, brick planter, kicker to an awning, long planter) → CRUZ turns fakie → dutch push-in on the rail they all take, CRUZ backwards → out → they launch, staggered |
| Freeze | S10 | 0:30.9–0:32.7 | Top of the jump, four different grabs, CRUZ fakie; SK8ATX slams in |
| Title | S11 | 0:32.7–0:35.9 | Title slams in; the crew crosses under it at four different speeds on a dressed street |

## Choices worth knowing about

- **The flyer comes first** so every later shot reads as "getting ready for that". It is on the wall again in S09.
- **Close-ups are drawn big, not zoomed.** The 72 px game sprite can't carry a face or a skate, so cards and
  the skate use dedicated art (`src/cine/art.ts`); wide shots use the real game sprites and street.
- **S08 is a three-quarter view** (his direction): the rail runs away from the camera and past it, and the skate is the side view turned and given thickness (`skate3q()`).
- **Roll-out order** is CRUZ, MARIA, ROB, SHEA. It should become "the skater you picked leads".

## Open for his review

- Is the H-block lock in S08 right? Rail position, the groove, anti-rocker wheels beside it.
- Are the four setups paired with the right skaters (Q-03)?
- Portrait style (Q-10). These are the weakest art in the scene.
- Pace: 2 s per card may be slow for a hype reel; 1.5 s is an easy change.
- S09's wide shot is at game scale, so the crew is small. Hold it closer?

## Review notes

### 2026-12-03 — his first notes (revision 1)

1. "The H block looks alright, however I would say the two smaller inner wheels on the skate look way too small. They should be roughly 70% the size of the outer wheels."
   → Inner wheels on the anti-rocker went from 10 to 13 against 18 (72%). `bigSkate()` in `src/cine/art.ts`.
2. "The camera angle / perspective on S08 might look better if it was not directly front-on. Try making it from a slight angle so you can see that it is a rail bar going away from the camera into the distance."
   → The end-on disc is replaced by `railAway()`: the cut end of the rail sits in front of the groove and the bar recedes up and to the right behind the skate, with posts closing up. The skate itself is still drawn side-on. The skate moved left to give the rail room.
3. "I would prefer if their skates each looked slightly different (instead of being identical, picture them buying different brands). This is just for the animated scenes."
   → Four invented makes (`MAKES` in `art.ts`): CRUZ classic lace-up; ROB low cuff, instep strap, perforated side, slotted frame; MARIA side band, ribbed frame; SHEA box toe, wide soul plate, laces plus strap, two-tone shell. Sheet: `../boards/skates.png` (`npm run board -- --skates`).
4. Names: crew SK8ATX, comp Global Grind (tentative).
   → Flyer and title line say GLOBAL GRIND (globe in place of the crown); SK8ATX slams in under the freeze-frame in S10.

Checked as stills only. He should watch S08 looped for the rail, and S10 for the name landing.


### 2026-12-03 — revision 2

5. "Skate needs to also turn slightly to look right. Have it slide down the rail a bit too (add legs, and maybe the other leg foot further away from camera)."
   → S08 is now a three-quarter view. `skate3q()` turns the side-view skate toward the camera (toe nearer: bigger and lower) and gives the boot, frame and wheels thickness by sweeping each part back along the rail's direction. Two feet with trouser legs land on the rail, the second one further up it, smaller and dimmer. They lock at 0.6 s and grind toward the camera until 2.4 s; the camera tracks the near foot, then pulls out for the callouts. S08 grew from 3.6 s to 3.8 s (later timecodes shift by 0.2 s).
6. Brand names for the four makes: "unnamed for now. Will likely make up some brands later." → nothing shown; Q-12 parked.

Known weak spots to judge: the swept "far side" of the boot is a flat tone; the rail stub is drawn in front of the H-block rather than visibly inside its groove. Checked as stills only — loop S08 for the slide.


### 2026-12-03 — revision 3

7. "The '3d' depth of the skate looks a bit off… adding some dark lines and reducing the depth slightly could fix it. It looks boxy." → boot depth 30 → 20, frame 12 → 9; ink lines along the edges that run back through the skate, and an ink outline round the whole shape (`skate3q()`).
8. "Make the H-block a slightly different gray to match the frame better." → bone colour replaced by a lighter grey of the frame's family, on every big skate (S02–S03 and S08).
9. "Two new pill-shapes on S08… they slide with the skate… can we just remove them completely?" → they were short lengths of rail drawn in front of each skate so the rail would pass in front of its far wheels. Removed.
10. "Make the rail continue towards the camera and go off-screen. Don't wanna see the end." → the rail is one sprite running from the distance past the camera, drawn behind the skates and again (clipped) in front of each one on the camera side of its H-block. No cut end. Engine: `Sprite.clipX`.
11. "Shorten S08 a tad, cut out the section that shows the skate parts, and cut to the next scene as soon as the camera starts zooming back out." → S08 is 2.4 s (was 3.8 s); the callouts are gone. The camera hits tight on the lock, eases back to both boots while tracking the slide, and the shot cuts on that move. Intro is now 29.9 s.
12. "The legs and skate look too rigid and straight… crouched… the leg closer to the camera would be bending outward to the left a bit, and the opposite for the back leg… the skates would also slightly tilt." → legs are bowed (`leg(sk, bend)`): near one leans left going up, far one right. Near skate rolled −7°, far +5°, with a small wobble while grinding. Engine: `Sprite.rot`.

Judgement call to check: to show the legs at all, the camera now eases back during the grind (to about 1.2×) rather than staying tight until the cut. Checked as stills only.


### 2026-12-03 — revision 4: approved, merged to `main` (0.10.1)

"It's beautiful, you nailed it! Last edit and we can push it to the game build."

13. "On S08… want the skates a touch higher, you can see the h block is clipping into the rail, think we just scoot the legs up a touch." → both skates and legs lifted 7 skate pixels (`LIFT` in S08), so the H-block sits on top of the rail.


### 2026-12-14 — his notes on the revision 5 video (`intro-v2.mp4`) → revision 6

His words, unchanged:

1. "good first pass"
2. "the skaters all still skate at the same exact speed and same exact distance, it feels unnatural, have they vary"
   → S09: the gaps are uneven from the first frame (0 / 52 / 150 / 205 behind the front) and keep changing through the shot, between about 40 and 250 px (revision 5 moved them between 58 and 70). ROB starts well back and sprints past MARIA; SHEA drops a long way back and catches up; CRUZ pumps ahead then coasts. Each has two slow beats of their own on top. On the rail they are 50 / 78 / 52 apart, still drifting. Each rides at their own depth on the pavement. The wide part of the shot is held closer (zoom 1.2, was 1) so this can be seen. `PARTS9`, `slot9`, `CAM9`.
3. "remove those cones in the beggining, i dont want them weaving around like that"
   → Cones and CRUZ's slalom removed.
4. "have them keep fakie and jump into a grind fakie—so maybe he waits longer to start fakie closer to his grind - whatever u think is best."
   → CRUZ rides forward until past the taco shop, turns fakie about 1.5 s before the rail (`FAKIE9.from`), and stays fakie: hops on backwards, grinds the rail fakie, pops off fakie, and is fakie in the last jump. Poses are the game's fakie versions (`drawSkater(…, true)`, mirrored), never a plain mirror. S10's freeze still shows him forward.
5. "i thought we also discussed adding in some of the new city furniture/objects like planters etc … bring in some of the new art and objects from the test levels"
   → They were in revision 5 but set back against the shops and read as scenery. Now they start as soon as the camera is wide and are ridden: a bench planter, a low rail (CRUZ, soul), a brick planter (ROB, fishbrain), two tubs, the kicker onto the TACOS awning (MARIA), the long concrete planter under it (SHEA), NOODLES with two tubs. Not yet in: apartment blocks and fire escapes (a three-storey block would need the camera to climb), hills, barriers.
6. "make that first scene where it pans down, more interesting. make it a shop or store front, w the crew standing there too, planters, etc"
   → S01 is 4.6 s (was 3.6): the tilt lands on a street corner — the TACOS shop under its awning, a planter box and a tub at its foot, a bench planter — with SHEA (arms folded) and MARIA at the flyer, ROB down on one knee at the planter doing up a buckle (the next shot), and CRUZ rolling up from the right. MARIA points at the flyer, and the push-in goes past her arm. New standing poses are cutscene-only (`STAND`, `POINT`, `FOLDED` in `intro.ts`).

The intro is 35.9 s. Checked as stills and strips; not watched in motion and not run inside the game. Videos: `intro-v3*.mp4` (sent to him, not committed).


### 2026-12-14 (later) — his notes on the revision 6 video (`intro-v3.mp4`) → revision 7

"much better, still some tweaks"

1. Spread: "their distance and speed should vary more, throughout the whole scene (includin the end)"
   → Slot keys widened again and carried through the rail and the jump: CRUZ no longer sits at the front mark (−30 to +40), ROB closes to within about 45 of him on the rail and falls back, MARIA and SHEA swing 104–146 and 176–214. The small per-skater beats stay on (at 40%) on the rail. The jump is staggered more: ROB 0.10 s early and lower, MARIA 0.12 s late and highest, SHEA 0.22 s late.
2. CRUZ's fakie hop and fakie grind: "good".
3. Standing poses, ROB's crouch: "seems ok. didnt register a crouch will watch it again" — open.
4. Freeze-frame: "yes fakie" → CRUZ is fakie in S10 (the game's fakie version of his grab, mirrored).
5. "Their shadows look a bit weird sometimes, i think theyre supposed to fade when they are high on a rail etc. and Maria on the awning shold have no shadow"
   → S09: the street shadow shrinks with height (to 35%) and is not drawn above 76 px; none while on the awning, a planter or the kicker (`Line9.solid`). It had been drawn full size under everyone at all times, including across the face of the planter SHEA grinds.

Checked as stills and strips, not in motion. Videos: `intro-v4*.mp4` (sent to him, not committed).


### 2026-12-14 (late) — his notes on the revision 7 video (`intro-v4.mp4`) → revision 8

"Excellent. Very good overall."

1. "The last last scene, they're still equidistant-make them vary (\"tap to roll\")." and "the background should be more interesting in that final final scene where they're just skatng across"
   → S11: each crosses at their own speed (CRUZ 175, MARIA 165, ROB 235, SHEA 205 px/s), so ROB comes from the back and passes MARIA and then CRUZ. SHEA grinds a bench planter, MARIA pops her grab, ROB grinds a low rail. The street is dressed: NOODLES and TACOS either side (kept clear of the title's two lines), tubs, a bench planter, a long planter, the flyer on the wall. Shadows follow the S09 rule. `PARTS11`.
2. "rename the Tacos store in first scene to ZEMOG COMICS"
   → S01's shop is ZEMOG COMICS (indigo, yellow awning, green sign). A cutscene-only shop passed to the game's painter (`prop(…, { shop })` in `src/cine/art.ts`); the game's own shop list is unchanged. One addition outside `src/cine`: the letter G in the sign font (`SIGN_FONT`, `src/game/art/world.ts`) — no game shop uses it.
3. "make him stand up after buckling up"
   → ROB rises (one in-between pose) and is standing with the others before the push-in starts. The hold on the corner is a little longer (push-in starts at 0.64 of the shot, was 0.60).
4. "when it shows the scenes of each of their skates snapping shut, add legs in the scene so it looks realistic"
   → S02–S03: the trouser leg from the rail shot (`leg()`) comes down into the cuff, behind the boot so the buckle stays clear, bowed alternately left and right. Framed a little higher and wider so the leg is in the picture (zoom 1.6–2.05, was 1.9–2.5). No hand on the buckle yet.

Checked as stills and strips, not in motion. Videos: `intro-v5*.mp4` (sent to him, not committed).


### 2026-12-14 — revision 8: approved, on `main` (0.28.0)

"Perfect. Lets tidy up and wrap this session, merge it in and ship it." Brought to main as one commit of `src/cine`, the tools and the boards — not a merge of the branch, whose history holds 80 MB of review videos. Cost measured in Node, playing it as the game does: warming S09 mid-S08 is 83 ms (was 60), every other frame as before (average 11.1 ms a picture against 10.1; the first S08 frame was already the worst, 341 against 354). Not yet seen on a phone.
