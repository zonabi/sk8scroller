# RETRO SK8 — rename and new logo: design handoff

> **Built 2026-12-16, 0.35.0 (UI-09).** This file is the design record. The logo the game paints is `src/game/art/logo.ts`
> (its capitals were redrawn on the grid: the `logo-*.png` here still show the stand-in typeface); what was decided while
> building is in `docs/DECISIONS.md` 2026-12-16, and what is still open with him in `docs/BACKLOG.md`'s first section.

Session of 2026-12-15/16 (night). **Design only: no game code was changed.** Everything below was decided by him on mockups, over
eight rounds. The next session implements it. Read `CLAUDE.md` and `docs/HANDOFF.md` first, as always.

Look first: `final/retro-sk8-final-mockups.png` (every screen), `final/retro-sk8-logo.png` (the logo).

## What he decided

| | Decision | His words |
|---|---|---|
| Name | The game is **Retro SK8** (was SK8SCROLLER) | "rename this game from SK8Scroller to Retro SK8 in the mode of like Retro Bowl" |
| Mark | His own SK8 drawing (`final/source-SK8-02c.png`), redrawn on the pixel grid, shape unchanged | "make the logo a bit pixelated to match the 16-bit style" |
| Lockup | A banner with RETRO **behind** the mark, the mark's width, slanted top, welded to the mark so the paper edge is one unbroken outline | "one shape and outline (the white border outline should look continious)" · F2 "is perfect" |
| Banner colour | **Sunset**: violet fading to pink, white caps | "G5 Sunset wow! Love it." (he likes purples; the first red was dropped) |
| Name tags | **Crew colours**: each skater's tag in their own colour, no more red | "K5 - Crew colors - perfect!" · "Not really digging the red" |
| Menu top bar | Logo **top left** (small, with padding), best score right beside it, settings and intro at the **top right** | "move the logo to the top-left… Best score… next to the logo… settings/intro over to the right" |
| Intro title | Logo **centred**, smaller than the first try; the line "WIN THE GLOBAL GRIND" is **removed** | "get rid of win the global grind" · "logo can stay centered on the Intro scene" |
| Loading screen | Logo **centred** above the bar | "it can also stay centered on the last Loading UI screen" |

## The logo

Files in `final/`, one image pixel per logo pixel, transparent:

| File | Mark width | Whole sticker (w × h) | Used for |
|---|---|---|---|
| `logo-96.png` | 96 | 104 × 117 | intro title, loading screen |
| `logo-72.png` | 72 | 78 × 88 | menu, phone upright |
| `logo-64.png` | 64 | 69 × 77 | menu, desktop / tablet sideways |
| `logo-56.png` | 56 | 61 × 68 | menu, phone sideways |
| `logo-96.json` | 96 | 104 × 117 | the same picture as data: a palette and one string per row (`.` = transparent), for painting it in code |
| `mark-96/64/48.png` | | | his mark alone on the grid (app icon, small spots) |

The smaller sizes are **redrawn from the vector at that grid, not scaled down** from the 96: scaling a pixel logo by a
non-integer smears it. Show any of them only at whole multiples of a pixel.

Build (at mark width 96; everything scales with it):

- **Mark**: 96 wide, about 82 tall. Line and oval `#1a1026` (PAL.ink), letters `#f5f5f5` (PAL.white), a one-pixel shade
  `#b8c2d8` (PAL.steel) on the letters' lower-right inside edges (light from the upper left).
- **Banner**, behind the mark: exactly the mark's width. Its top edge and the caps lean 3° (rising to the right). Its two sides
  drop **straight down** at the mark's leftmost and rightmost columns and stop where each meets the mark's own curve — that is
  what makes one outline. A one-pixel ink line inside its edge, a one-pixel highlight `#b593f6` under the top line.
- **Banner fill**: a vertical fade `#7a3cf0` → `#7a3cf0` → `#a83adf` → `#ff3d6e` (PAL.pink), ordered-dithered (4×4 Bayer), from
  the banner's top to 10 px below the mark's top.
- **RETRO**: heavy block caps about 15 px tall, white, with a one-pixel shadow `#4a1fa8` down-right. Their feet sit 2 px above
  the mark's highest point; about 4 px of banner above them.
- **Die-cut edge**: 3 px of paper `#f2ead8` (PAL.paper) round the whole shape, and a 2 px drop shadow `#0a0614` down-right.

**Known rough spot:** the caps are a stand-in typeface (Bungee) brought down to the grid. They are fine at 96 and get ragged at
64 and 56. Redraw R, E, T, O by hand as pixel glyphs (one set per size, or one set at the menu size) before shipping.

## Where it goes on each screen

Mockup numbers, in art pixels unless said. The mockups were made on real screenshots of a scratch build, so the positions are
ones the game can actually hold.

| Screen | Logo | Position | Rest of the bar |
|---|---|---|---|
| Menu, desktop / tablet sideways (AW 640) | `logo-64`, 1 art px per logo px | top-left at (12, 9) | BEST starts at x = 10 + L + 94, y 8; "held by" under it; settings + intro right-aligned at AW − 10 − R, side by side |
| Menu, phone upright (AW 400) | `logo-72`, 3 device px per logo px | top-left at (13, 12) below the safe top | BEST at x = 10 + L + 98; settings above intro, both right-aligned (no room side by side) |
| Menu, phone sideways | `logo-56`, 3 device px per logo px | top-left at (11, 7) | BEST at x = 10 + L + 78; settings + intro side by side at the right |
| Intro title (S11, 640×360) | `logo-96`, 1:1 | centred, its centre at y ≈ 62 | no "WIN THE GLOBAL GRIND"; "TAP TO ROLL" stays |
| Loading, desktop | `logo-96` at 2 CSS px | centred, its centre about 35% down | bar, wheel and tip as now |
| Loading, phone upright | `logo-96` at a whole multiple that gives about a third of the width | centred, about 30% down | as now |

To make room on the sideways menus the crew's tags were moved **down 12–14 art px** in the scratch build
(`crew.card`: 176 → 190, and 170 → 182 on the wide layout). The old centred title (`titleC`, "SK8SCROLLER", its drips and the
tagline "grind the city") is gone from every mockup.

## Name tags: crew colours

Header and foot of each tag, and the darker line under the header (today `0xd62839` / `0xa81c2c` in `MenuScene.ts`):

| Skater | Tag | Dark line | From |
|---|---|---|---|
| CRUZ | `#c2255c` | `#8e1742` | the pink beanie, deepened |
| ROB | `#1c9a62` | `#127045` | the green hair, deepened |
| MARIA | `#7b2ff7` | `#5a1fc0` | the purple trousers |
| SHEA | `#e07a10` | `#a8590a` | the orange top |

Names stay white. The style line under the name was yellow on red; in the mockups it is a pale yellow `#fff1a8` so it reads on
all four. These belong beside each skater's other looks (a `tag` colour in `src/core/skaters.ts` `colors`, or a table in the
view — the rules never read it).

## Where the name and these pieces live in the code (found 2026-12-16, version 0.34.2)

- `index.html`: `<title>SK8SCROLLER</title>`; the loading screen's `.piece` (three stacked spans of the word, CSS drips, the
  `slap` animation). The loading screen is plain HTML/CSS shown before any script, so the logo there is an inline image
  (a data-URI PNG, `image-rendering: pixelated`), and it may only animate `transform` / `opacity`.
- `src/game/MenuScene.ts`: the title `graf(this, 0, 0, 'SK8SCROLLER', …)` in `titleC` with `drips` and the tagline; the top
  corners (settings, intro, `crewBest`, "held by"); the tag colours in the `SKATERS.forEach`; `crew.title`, `skaterScreen.title`,
  `crew.card`. Positions belong where the file already lays out `tall` / `big` / `wide`.
- `src/cine/scenes/intro.ts`: `const GAME = 'SK8SCROLLER'`; S11 pushes `tag(GAME, 8, …)` with a `slam` scale-in, then the
  `WIN THE …` label and `TAP TO ROLL`. `src/cine` is pure TypeScript (no DOM): the logo there is pixel data (`logo-96.json`
  shows the shape of it). Keep the slam.
- Also naming the game: `cine.html`, `package.json` (`name`), `README.md`, `CLAUDE.md` and `AGENTS.md` (headers), `vite.config.ts`,
  `src/game/tuning.ts`, `quality.ts`, `recording.ts`, `storage.ts`, `collector/src/worker.ts`, `tools/menu.mjs`, `qa.mjs`,
  `results.mjs`, `pull-runs.ts`, `tests/storage.test.ts`.

**Do not rename without asking him** — these are identifiers, not the title, and changing them breaks things players and testers
already have: the save key `sk8scroller.save.v1` (every tester's progress), the GitHub repo and the Pages address
`/sk8scroller/` (the link testers use), the collector `sk8scroller-runs.zonabi.workers.dev`, the folder `zemog-gamez/sk8scroller`.

Per the project's conventions the logo should be **painted in code at boot** like the rest of the art (a painter in
`src/game/art/` from the row data, a texture through `textures.ts` / `textureSteps()`), or, as the conventions allow for
hand-drawn sheets, shipped under `public/assets/` with a relative path. UI is drawn at canvas resolution: give the texture
nearest-neighbour filtering and place it at whole device pixels.

## Answered by him (2026-12-16, 00:48)

- **The skater's screen needs no mockup first**: "implementation can probably deduce how it should look". Work it out from the
  crew screen's top bar (logo top left, best score beside it, settings / intro top right) and move the picked tag and what hangs
  off it down to make room; show him the result in `npm run menu` stills after building, as with any visual change.
- **The tagline "grind the city" goes**: "remove 'grind the city'".

## Still open, for him

1. **Hand-drawn RETRO caps** (above): do it as part of the build; he has not seen them yet.
2. **Title card, pause, how-to card, results sheet**: none carries the name today as far as was checked; say if the logo should
   appear on any.
3. **App icon**: `mark-*.png` on a colour was shown once (round 1) and not discussed since. Sunset behind the mark is the obvious try.
4. **The loading screen's drips and slap**: the mockup has neither. Keep the slap on the logo?
5. **How far the rename goes**: title and docs only, or also the repo, the address and the package name (see the warning above).

## Suggested order for the build

1. Logo as data + painter + texture, shown on a test sheet (`npm run` tool or `shots`), hand-drawn caps.
2. Menu: top bar and logo on all three layouts, tags in crew colours, cards moved down. `npm run menu`, `npm run phone`.
3. Intro S11 and the loading screen. `npm run board -- intro --at 35.2`, `npm run shots`.
4. The name in text: page title, how-to card, docs, `package.json` if he says so.
5. The skater's screen, worked out from the crew screen's bar (he waived a mockup first); stills to him afterwards.

All of it is view only (`src/game`, `src/cine`, `index.html`): no rule changes, so recordings must still replay
(`npm run check`), and `npm run perf` and `npm run qa` apply as for any change under `src/game/`.

## What is in this folder

- `final/` — the final mockups (sheet and one file per screen), the logo files above, his source drawing.
- `final/tools/` — the scratch Python that drew the logo and the sheets (`mark.py` pixelates his file; `lockb.py` builds the
  lockup, the final one is `FINAL`; needs Pillow, OpenCV, numpy and the Bungee font as `fonts/bungee.ttf`). Kept so a size can
  be regenerated; not part of the game or its checks.
- `round1` … `round8` — the exploration sheets, on his Mac only (not in git).

How the mockups were made, so nobody mistakes them for the game: real screenshots from a throwaway clone in which the menu's
title was hidden, the top bar rearranged, the tags recoloured from the address bar and the intro's two title lines removed; the
logo was then pasted on. None of that clone was kept.

Seen in passing: `tools/board.ts` has merge-conflict markers (`<<<<<<< Updated upstream` …) inside its header comment on main.
Harmless where it sits, but it should be tidied.

## A smooth version, to compare (2026-12-18)

His note after living with it: the logo "looks too pixelated, can we make a regular resolution version and try that".
`smooth/` holds the same lockup drawn smooth from his source drawing (`final/tools/smooth.py`): the logo itself
(`retro-sk8-logo-smooth.png`), the two side by side at the sizes the game shows (`pixel-vs-smooth.png`) and three menu
screenshots with the pixel logo on the left and the smooth one on the right (`in-game-*.png`). A mockup: the game still
paints the pixel logo. RETRO is in Bungee, the typeface the pixel capitals were first taken from.

