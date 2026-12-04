# Scene 00 — Intro / title sequence

Source of truth: `src/cine/scenes/intro.ts`. Sheet: `../boards/intro.png`. Shot table: `../boards/intro.shots.md`.
Status: **revision 4 approved by him 2026-12-03 and in the game since 0.10.1.**

![Intro storyboard](../boards/intro.png)

## What it has to do

In 30 seconds, with no words: there is a comp → these four are a crew → their skates are special → they roll as one → play.

## Beats

| Beat | Shots | Time | Job |
|---|---|---|---|
| The goal | S01 | 0:00–0:03.6 | Tilt down from the skyline to a flyer on a wall. Push in until it fills the frame |
| Gear up | S02, S03a–c | 0:03.6–0:06.5 | Four buckles snap shut, one long and three quick. Rhythm: 1 … 2-3-4 |
| Roll call | S04–S07 | 0:06.5–0:14.5 | One card each: face, name, what they ride, their grind. Sides alternate |
| The skate | S08 | 0:14.5–0:16.9 | Three-quarter view down a rail: two feet land, lock on their H-blocks and grind toward us, knees out |
| Roll-out | S09 | 0:16.9–0:24.9 | Tight on one skater → pull out to all four → dutch push-in on the grind → out → they launch |
| Freeze | S10 | 0:24.9–0:26.7 | Top of the jump, four different grabs; SK8ATX slams in |
| Title | S11 | 0:26.7–0:29.9 | Title slams in; the crew rolls through under it |

## Choices worth knowing about

- **The flyer comes first** so every later shot reads as "getting ready for that". It is on the wall again in S09.
- **Close-ups are drawn big, not zoomed.** The 72 px game sprite can't carry a face or a skate, so cards and
  the skate use dedicated art (`src/cine/art.ts`); wide shots use the real game sprites and street.
- **S08 is a three-quarter view** (his direction): the rail runs away from the camera and past it, and the skate is the side view turned and given thickness (`skate3q()`).
- **Roll-out order** is RIO, NOVA, DEX, TANK. It should become "the skater you picked leads".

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
   → Four invented makes (`MAKES` in `art.ts`): RIO classic lace-up; DEX low cuff, instep strap, perforated side, slotted frame; NOVA side band, ribbed frame; TANK box toe, wide soul plate, laces plus strap, two-tone shell. Sheet: `../boards/skates.png` (`npm run board -- --skates`).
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
