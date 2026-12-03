# Scene 00 — Intro / title sequence

Source of truth: `src/cine/scenes/intro.ts`. Sheet: `../boards/intro.png`. Shot table: `../boards/intro.shots.md`.
Status: **in the game since 0.10.0, still awaiting his first review of the shots.**

![Intro storyboard](../boards/intro.png)

## What it has to do

In 30 seconds, with no words: there is a comp → these four are a crew → their skates are special → they roll as one → play.

## Beats

| Beat | Shots | Time | Job |
|---|---|---|---|
| The goal | S01 | 0:00–0:03.6 | Tilt down from the skyline to a flyer on a wall. Push in until it fills the frame |
| Gear up | S02, S03a–c | 0:03.6–0:06.5 | Four buckles snap shut, one long and three quick. Rhythm: 1 … 2-3-4 |
| Roll call | S04–S07 | 0:06.5–0:14.5 | One card each: face, name, what they ride, their grind. Sides alternate |
| The skate | S08 | 0:14.5–0:18.1 | A skate drops onto a rail and locks on its H-block. Pull out, name the parts |
| Roll-out | S09 | 0:18.1–0:26.1 | Tight on one skater → pull out to all four → dutch push-in on the grind → out → they launch |
| Freeze | S10 | 0:26.1–0:27.9 | Top of the jump, four different grabs |
| Title | S11 | 0:27.9–0:31.1 | Title slams in; the crew rolls through under it |

## Choices worth knowing about

- **The flyer comes first** so every later shot reads as "getting ready for that". It is on the wall again in S09.
- **Close-ups are drawn big, not zoomed.** The 72 px game sprite can't carry a face or a skate, so cards and
  the skate use dedicated art (`src/cine/art.ts`); wide shots use the real game sprites and street.
- **The rail in S08 is seen end-on** — that is the only angle where a side-on skate can show the H-block doing its job.
- **Roll-out order** is RIO, NOVA, DEX, TANK. It should become "the skater you picked leads".

## Open for his review

- Is the H-block lock in S08 right? Rail position, the groove, anti-rocker wheels beside it.
- Are the four setups paired with the right skaters (Q-03)?
- Portrait style (Q-10). These are the weakest art in the scene.
- Pace: 2 s per card may be slow for a hype reel; 1.5 s is an easy change.
- S09's wide shot is at game scale, so the crew is small. Hold it closer?

## Review notes

_None yet._
