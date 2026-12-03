# Craft notes — storyboarding, 16-bit cutscenes, and the PaRappa model

Research digest from 2026-11-29. Lines marked *(practice)* are working rules of thumb, not from a cited source.

## 1. Storyboard grammar — the words used in every scene file

**Framing** (`type` on a shot): ELS extreme long / establishing · WS wide · MS medium · MCU medium close-up ·
CU close-up · ECU extreme close-up · INSERT (an object that matters) · CARD (graphic) · `A > B` = the framing changes during the shot.

**Camera moves** (`move` on a shot), and what each one is for:

| Move | In this engine | Use it to |
|---|---|---|
| Static | one `cam` key | Let the action do the work |
| Pan / tilt | change `x` / `y` | Reveal: follow the eye from one thing to the next |
| Push-in | raise `z` | Say "this matters" |
| Pull-out | lower `z` | Reveal context: one skater becomes a crew |
| Track | `cam` as a function following a subject | Keep pace with motion |
| Whip / punch | `'snap'` ease, a few frames | Land a beat: a click, a lock, a name |
| Dutch | `r` (roll, degrees) | Energy, unease. Keep it under ~8° |
| Shake | `shake` | Impact only. Decays in under a quarter second |

- A storyboard is static; an **animatic** adds duration and motion, which is where pacing problems show up. Board first, then time it.
- On paper, arrows show camera and subject movement. Here the sheet shows the first, middle and last frame of each shot instead.
- Change framing by a lot or not at all: WS → CU cuts cleanly, WS → slightly-less-wide looks like a mistake. *(practice)*
- One idea per shot. If the `note` needs "and then", it is two shots. *(practice)*
- Subjects travel left to right, like the game. Don't cross that line without a reason. *(practice)*

## 2. Making it feel 16-bit

What consoles of that era actually did, and how this engine does the same:

- **Big still art, moved.** A large painted picture with the camera panning or scaling across it. → dedicated close-up art in `art.ts`, moved with `cam`.
- **Limited animation.** A few strong poses held, not smooth in-betweens. → pose swaps (`roll0..3`, `jump`, a grind) on a timer.
- **Parallax.** Layers scrolling at different speeds for depth. → `Layer.par`.
- **Speed lines and bursts** instead of animated backgrounds. → `speedCard()`, `burst()`.
- **Dithering and short colour ramps**, light from one side, ink outlines. → `pixel.ts` house style.
- **Hard cuts and wipes on the beat.** Title sequences were cut like music videos.

Sonic CD's animated opening was fully storyboarded before it was drawn (its designer has published the boards), and
a 1990 Genesis game fitted an animated intro on a 4-megabit cartridge — the form has always been about a few
strong images cut well, not about volume.

Rules for this project *(practice)*: nearest-neighbour only; zoom dedicated art rather than tiny sprites when a
face or prop has to read; no full-screen flashes; stay in the game's palette.

## 3. The PaRappa model — what to borrow

- The hero wants something small and human, and **lacks confidence, not talent**.
- **Every stage is a lesson from a teacher**: a problem appears in a short cutscene, someone teaches a skill,
  and *playing the level is the learning*. The cutscene sets up; the play pays off.
- One **catchphrase** carries the theme and is said right before play starts, every time.
- The story is simple, told in a quietly odd way; charm comes from the characters, not the plot.
- Cutscenes are short and funny, and end on a reason to play the next level.

Borrow the structure and the warmth. Do not borrow characters, lines, songs or designs.

## 4. Story in an action game *(practice)*

- Say it in play first, in a picture second, in words last.
- Every scene answers: what does the skater want right now, what is in the way, what changed by the end?
- Skippable, always. A returning player sees the intro in under a second if they want to.
- Tie story to mechanics: a skater's weakness in the story should be their weak stat in play.

## 5. From animatic to game

**As shipped (0.10.0):** `src/game/IntroScene.ts` plays a scene with the software renderer below, one picture every
other display frame, uploaded as a single texture. That was the quick route, taken because the user wanted the intro
in the build. It costs about 6 ms of JS per frame on a desktop and is unmeasured on a phone. The plan that follows is
the upgrade if that proves too slow, or when titles should use the game's graffiti lettering.

The animatic renders every pixel in software (about 8 ms a frame in Node). That is fine for review and **not**
for the game's budget of 3 ms of JS per frame. The plan when a scene is approved:

1. Keep the scene file as the source of truth for shots, timing and camera.
2. Write a Phaser `CutScene` that reads the same `Shot` data but draws with textures: layers and big art are
   uploaded once (in `textureSteps()`, behind the loading bar), sprites are ordinary images, the camera is Phaser's.
3. Titles switch from block capitals to `graf()` lettering.
4. `npm run perf` must pass, and the scene must be skippable by touch and by key.

## Sources

- [Boords — 16 storyboard shot types and camera moves](https://boords.com/blog/storyboard-shot-types-and-camera-moves)
- [StudioBinder — how to storyboard camera movement](https://www.studiobinder.com/blog/storyboard-camera-movement)
- [Envato Tuts+ — storyboard lingo, shots and techniques](https://design.tutsplus.com/tutorials/storyboarding-part-2-lingo-camera-shots-techniques--cms-31171)
- [NUS CS5245 — storyboarding and animatics (lecture notes)](https://www.comp.nus.edu.sg/~cs5245/lecture/storyboard.pdf)
- [GoNintendo — Sonic CD opening storyboards shared by Naoto Ohshima](https://www.gonintendo.com/contents/24709-sonic-cd-s-opening-animation-storyboards-showcased)
- [Time Extension — a 1990 Genesis intro on a 4Mb cart](https://www.timeextension.com/news/2024/04/we-have-yuji-naka-to-thank-for-one-of-the-coolest-genesis-intros-of-all-time)
- [Giant Bomb — PaRappa the Rapper: story and stages](https://www.giantbomb.com/games/3030-18360/)
- [Hardcore Gaming 101 — PaRappa the Rapper](https://www.hardcoregaming101.net/parappa-the-rapper/)
- [MobyGames — PaRappa the Rapper](https://www.mobygames.com/game/3525)
- [Wikipedia — Aggressive inline skating (parts, H-block, wheel setups)](https://en.wikipedia.org/wiki/Aggressive_inline_skating)
- [SkatePRO — aggressive skate wheel setups](https://www.skatepro.com/en-us/a262.htm)
