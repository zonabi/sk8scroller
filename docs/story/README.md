# Story room — start here

Everything about SK8SCROLLER's story, cutscenes and storyboards lives in this folder and in `src/cine/`.
It is built to be picked up cold by a new Claude session: **the files are the memory.**

Read in this order: this file → `LOG.md` (what happened last, what is next) → `BIBLE.md` (what is decided)
→ the scene you were asked about in `scenes/`. Open `CRAFT.md` when you need the method.

## The map

| File | What it holds | Who changes it |
|---|---|---|
| `BIBLE.md` | Premise, crew, world, the comp, tone. Every line is **LOCKED**, **PROPOSED** or **OPEN** | Only the user locks things |
| `ARC.md` | The story spine: chapters, what the player's skater learns in each | Story sessions |
| `scenes/NN-name.md` | One scene: purpose, beats, notes from reviews, open issues | Storyboard sessions |
| `boards/<scene>.png` + `.shots.md` | Storyboard sheet and shot table. **Generated** — never edit by hand | `npm run board` |
| `CRAFT.md` | Research digest: shot grammar, 16-bit cutscene technique, the PaRappa model | Rarely |
| `LOG.md` | One entry per session: decided, built, next. Newest first | End of every session |
| `src/cine/scenes/<scene>.ts` | **The scene itself, as data.** Single source of truth for shots and timing | Storyboard / animation sessions |
| `src/cine/engine.ts`, `art.ts`, `font.ts` | Timeline + camera engine, close-up art, lettering | Animation sessions |

## Commands

- `npm run board -- intro` — paint the storyboard sheet and shot table for a scene.
- `npm run board -- intro --shot S09` — eight frames across one shot (check a move).
- `npm run board -- intro --at 21.4` — one full-size frame (check a note).
- `npm run dev`, then open `/cine.html?scene=intro` — the animatic player. Scrub, loop a shot, step frames,
  slow motion, beat click. Press **N** to copy a note stamp like `intro S09 @ 21.4s: `.

## How feedback works

The user watches the animatic and gives notes as **shot ID + timecode + what felt wrong**
(`intro S09 @ 21.4s: pull-out is too slow`). For each note: find the shot in the scene file, change one
thing, re-render that shot's sheet, and look at it before saying it is done. Stills are not motion —
say so, and ask him to watch the move when timing is the question.

## The three kinds of session

1. **Story room** — decide what happens and why. Output: `BIBLE.md`, `ARC.md`. No code.
2. **Storyboard** — turn one beat into shots. Output: a scene file with rough shots, a sheet, a scene doc.
3. **Animate** — refine timing, camera and art on an approved board. Output: the animatic, then (later) the in-game cutscene.

Never skip a stage: don't animate a scene whose beats are still OPEN in the bible, and don't polish art
on a board whose shot order isn't approved. Cheap things first.

## Rules that always apply

- **Review first (his rule, 2026-12-03):** any change to a scene that is already in the game is made in isolation —
  on a branch other than `main`, shown to him as the animatic and stills — and goes into the game build only after he
  approves it. `main` deploys to the testers on every push, so never commit scene, cutscene-art or engine changes there unreviewed.
  Story documents (this folder's `.md` files) may go straight to `main`.
- Same look as the game: 640×360, 16-bit console style, the helpers in `src/game/art/pixel.ts`. Reuse game art
  (`art/world.ts`, `art/skater.ts`) before drawing anything new, so cutscenes and play are the same place.
- Original characters only. No real skaters, brands, logos, songs or other games' characters.
- No full-screen flashes (photosensitivity). Use stripes, wipes, punches and shake instead.
- A scene is a pure function of time: no `Math.random`, no `Date`. Any frame can be drawn on its own.
- He skates. On skates, tricks and how a crew behaves, ask him rather than guess.
- Cutscenes are skippable and short. In the game the skip control is always on screen (bottom right) and ESC / Enter / Space do the same. The intro is a ~36 s title sequence; story scenes aim for under 20 s.
- The story is about **whoever the player picked**. Never write a scene that only works for one skater.

## Status

- **Intro (scene 00):** in the game. Revision 8, approved by him 2026-12-14 after four rounds on video that night, shipped as 0.28.0 (35.9 s, 13 shots). Before it: revision 4, 2026-12-03, 0.10.1 (29.9 s). `npm run film -- --scene intro` films it to an mp4 for review (keep the videos out of git).
- **Engine:** renders in Node, in the animatic player, and in the game through `src/game/IntroScene.ts` (software-painted, 30 pictures a second, skippable). See "From animatic to game" in `CRAFT.md` for what a faster renderer would take.
- **Story:** premise only. See the open questions at the bottom of `BIBLE.md`.
