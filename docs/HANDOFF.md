# Handoff — where the project stands

Updated 2026-12-15, night (his verdicts on 0.27.0 – 0.32.0; then the etched ledges, the phone menu lettering and the new tag, the end-of-stage sheet, `npm run stagestats` and S17), version 0.33.0. Read after `CLAUDE.md`. Keep this file current: rewrite it at the end of any session that changes the state below.

## State in one paragraph

A playable browser game with real content: run, jump, grind with balance, switch-ups, air tricks (grabs can be held), combos, bails, lives, four skaters (CRUZ, ROB, MARIA, SHEA) who each level up and keep their own best scores and stars, push, fakie. **Six finite stages in two cities** — New York 1–3 and Austin 1–3 (set 2: 14,500 / 19,500 / 25,500 long, 2 / 3 / 4 checkpoints, about 79 / 100 / 123 s) — picked on a map on the skater's screen of the menu, each announced by a title card, with pick-ups (balance, air, life), three stars (no bails · a score · 5 pick-ups), hills with bends in Austin, shops, planters, apartment blocks with fire escapes and ground rails. Plus the endless courses STREET and STACKS and the test courses SLOPES and STEPS. 16-bit art generated in code (Austin has its own set), graffiti UI, synthesised sound, an intro cutscene. It plays on a phone held either way and on a tablet; 58–59 fps on his iPhone, 123 on his iPad. Every human run is recorded with its performance and can be replayed, analysed and rescored. Tools review a stage from the rules (`npm run review`) and by eye (`npm run stageshots`). **Everything since 0.24.0 has been bot-played and seen in emulated stills; his own play so far: S15 (set 1, 0.25.0) and S16 (set 2, 0.26.0). 0.27.0's scoring changes, held grabs, new stars and recessed tubs are unplayed by him as far as the recordings read so far show.**

## Start here next session

-6. **2026-12-15 (night), 0.33.0: he played 0.27.0 – 0.32.0 and answered; three looks-only changes and a tool followed.** *His verdicts:* ledge mix and recessed ledges liked, blocking "blocky"; the menu "looks great" but small text too small on a phone and HELLO to go; 0.27.0's scoring "perfect"; the intro good in-game. *Built, seen in emulated stills only:* **T-32f** a design etched into the blocking ledge's face, a motif per city (`npm run ledges`); **UI-08** phone lettering larger and the tag's red bar carrying name and style; **UI-06** the end of a stage as a paper sheet (`npm run results`). *Tool:* **`npm run stagestats`** and **S17** in `PLAYTEST.md` — 26 stage runs: his Mac scores 2.4× the second stars, a new skater on his phone 1×, an iPad 0.54×; no-bails star on 8% of runs, pick-ups on 88%; held grabs average 0.26 s. **His call: no re-base until there is tester data.** *The AUSTIN 1 barrier* (item 00) is explained: three jumps taken 100 px early that came down on its far end; the report's line was wrong and is fixed. **Waiting on him** (BACKLOG's first section): forgive that clip or not; whose iPad; the perf tool + skill (he leans to a skill: build `tools/replay.ts --perf` first, then `sk8-perf-review` on it); the feel for intro music (synthesised, like the rest; a video to him first — nobody here can hear it). **Next in the UI vein:** pause and settings in the sticker look (UI-05), the title card (UI-07), the skater's tag and the next stage's ticket on the results sheet. **Held by him:** known stage faults, the review's later list, the Low Power hint.
-5. **2026-12-15 (evening), no code: his phone "a bit choppy again" was Low Power Mode, and the bar held everywhere else.** Read four runs from his iPhone (`fb7r1s`, upright, Z3). Three clear the bar on 0.29.0 and 0.32.0: 59 fps, 0–0.3% slow, 19–38 uneven frames (0.3–0.7%), our code 1.5–1.6 ms. The fourth, NEW YORK 2 at 20:48 his time on the same 0.32.0 build that ran clean at midday: 23 fps start to finish, 100% slow, every frame two to four screen beats long, our code 2.4 ms, and a 28 s boot (the `sky` step 27 s where it takes 20–40 ms). He confirmed Low Power Mode was on: iOS holds Safari to 30 frames a second and slows the processor. **How to read this next time: a run at or under 30 fps with our code inside budget and a boot many times its usual length is the device's state, not a regression — ask about Low Power Mode, heat and charging before looking at code, and compare with the same build's other runs.** Two things offered to him and not asked for (BACKLOG, "Ideas from the 2026-12-15 phone read"): tell the player when the game is being held to 30, and do not soften the picture for it (that run will have stepped his phone's sharpness down a level; three clean runs bring it back). Still open from 2026-12-14: an iPad run since T-35b; the three performance-review recommendations (a `--perf` view in `tools/replay.ts` marking runs against the bar, a `sk8-perf-review` skill, a line in the playtest-triage skill) — he has not picked one.
-4. **2026-12-15, 0.32.0: T-32e, his note — every ledge on the six stages is one of the two STEPS designs.** Recessed (rolled past, grinds when landed on) in a stage's first third, blocking (the pavement stepped up) in its last, turn about between; `Level.layLedges`, switch `stageLedges`, stages re-baked, nothing moved but each ledge's design. Bot-played and seen in contact sheets only: the questions for him are in BACKLOG's first section, the reasons in DECISIONS. First use of the baked-stage and trial-switch routes after ER-A1/A2: `bake -- --all --write`, `retarget` (nothing stale), `review` (0/0), `golden -- --add t32e`.
-3. **2026-12-15, 0.31.0: ruleset 2 (ER-A1), on his go.** The 20 switches that carried old behaviour, `LEGACY`, stage set 1 and its layout code are gone; `portrait`, `touchLayout`, `planterTubs` and the STEPS ledges stay switches (his word). No rule moved: the bot report is identical line for line, the six baked stages are still what the generator lays, his 22 runs from 0.27.0 on replay to the same score. Recordings carry `ruleset`; older ones read "another ruleset" and replay on the tag `v0.30.0`. Golden runs: 30 bot (`npm run golden`) + 8 of his. A feel change is still one ID, one commit, one switch — now with a `TRIAL_OFF` value while it is on trial, and the switch deleted once settled (header of `core/config.ts`; DECISIONS 2026-12-15, Ruleset 2). **The review's "next" list is finished; its "later" list is next:** `level.ts` split (ER-A7, now that the dead generations are gone), GameScene's award logic into core (ER-A4, first step), interpolation (ER-P3), bundle split (ER-P5), crash visibility (ER-D4), debug gating (ER-D5), tests split (ER-H3).
-2. **2026-12-15, 0.30.0: the engineering review's second batch, four of five done; ER-A1 waits on his go.** No rule, layout or picture changed: the 105 golden recordings replay exactly, the six stages are byte for byte what the generator laid, `check`, `qa`, `perf` and `review -- --all` pass. *ER-A2:* the six stages are stored data (`src/core/stages/set2.ts`); `npm run bake` shows which stored stages have drifted from the generator and re-bakes by name, `npm run retarget` recomputes second stars. **A pattern can now be changed without a seed search**: the shipped stages do not move, only stages baked afterwards see it. The generator still runs the endless courses and any stage with nothing stored (he asked: procedural and random stages stay possible). *ER-A3:* `new Sim({ cfg })`; the global `CFG` is only the default. *ER-P1:* a stage's feature textures are painted behind the title card and kept. *ER-D3:* save validated, old and unreadable blobs put aside, a store interface for iOS. ER-A1 followed the same day (item -3). Read his next stage recordings for hitches against the bar (P1 is unmeasured on a device).
-1. **2026-12-15, 0.29.0: a session on the screens around the game, not the game.** His brief: depth and character, starting with the UI. Done and on main, **seen only in emulated stills and tapped by `npm run menu`**: the crew is CRUZ, ROB, MARIA, SHEA (ids too; old saves and recordings are carried); level, best, stars and stage bests are per skater (save v3); the menu is two screens — the crew row, and a skater's screen where the picked tag slides aside, the other three fan out behind it, and a sheet (level, tricks, best, stars, next unlock) and a world map (city pins, stage tickets, SKATE LAB for the endless and test courses) come in; the course sheet is gone; tuning lives under settings, marked experimental; the how-to card is a paper sticker with stages, stars, pick-ups and per-skater levels in it. Choices made for him are in DECISIONS 2026-12-15, what to ask him in BACKLOG's first section. **Next in this vein, his own list:** the end of a stage (UI-06), then pause and settings in the same look (UI-05), the title card (UI-07). Nothing under `src/core` changed but the skaters' names and ids.
00. **Settled 2026-12-14: the stutter on his Mac, and a bar for smoothness (T-35a, T-35b, 0.27.4).** He felt the laptop (Safari) choppier than before while his recordings read clean. They were blind to it (Phaser's averaged frame time, first second skipped), so 0.27.3 added measurement, which showed 637 of 4397 frames with no sim step or two on a clean 60 fps clock; 0.27.4 snaps a frame that is one step long to exactly one step (`game/pacing.ts`, `frameSnapMs`). His word after playing: "it feels good again", laptop screen and iPhone included, and the count fell to 0–3 on the Mac and 0.5% on the phone. **The bar is in CLAUDE.md (Performance): check a human run against it whenever he says it feels off, and after any change to the loop or to what a frame draws.** Left alone, in DECISIONS 2026-12-14: the snap could take the unsmoothed delta (the few uneven frames left follow late frames); a rough first 10 s on the first Safari run after a page load, seen once; drawing between steps, the bigger fix, on the shelf; why it felt worse that week than the one before, unexplained. He asked what to do about performance reviews and skills: recommended to him and not yet built — a `--perf` view in `tools/replay.ts` that marks each run against the bar, the same check in the Pages workflow's summary where it can be automatic, and a `sk8-perf-review` skill. Also read on 2026-12-13/14: 21 runs from the collector, his Mac (`mujcl3`), an iPhone (`fb7r1s`) and an iPad-sized screen (`hjdjf1`), all 59 fps with 0–1.3% slow frames. Both of his AUSTIN 1 runs of 12-13 hit the same barrier in the air at 18–20 s with the report reading "height 27 of 22 needed" — the report prints the barrier's own height where the rule tests its top over the ground; not yet looked at.
0. **The engineering review and its first batch (2026-12-12, 0.27.1).** `docs/ENGINEERING_REVIEW.md` scores 28 findings and gives an order; the first batch is done (ER-D1, ER-D2, ER-H1, ER-A5, ER-P4, ER-H2: see "Tooling done" in BACKLOG and five entries in DECISIONS). **The run collector is live since 2026-12-13** (`https://sk8scroller-runs.zonabi.workers.dev`, repo variable `RUN_COLLECTOR_URL` set): testers' runs come down with `npm run pull`, which needs his `.env.local` — a session on his Mac can run it, a cloud session cannot. Since 0.27.2 a new player's SKATE plays AUSTIN 1 (his call); tool links name their course. The second batch followed on 2026-12-15 (item -2): only the ruleset epoch (ER-A1) is left of it. A push to main is now checked on GitHub before it is published: read a red run, do not leave it.
1. **Read what is new in `runs/` on his Mac** (everything to 2026-12-15 is read: S17). `npm run replay -- --all`, then `npm run stagestats` (per stage: score against the second star, stars, multiplier, grabs, bails by cause and where they gather, pick-ups; `-- atx1` for a line per run, `--who` for one tester).
2. **Re-base the second-star targets — held by him (2026-12-15) until there is tester data; he wants them set for casual players.** Was: on his recordings once there are a few runs per stage under 0.27.0's scoring (he said: "we'll get new baselines and adapt later"). Today they are the climbing bot × 1.25, and that bot presses one trick button (×2–×3), so they will be low for a player who varies tricks. A recording can be rescored under other scoring switches: the path does not change.
3. **The intro on a phone.** Revision 8 (35.9 s) is on main since 0.28.0, approved by him as video only: a shop corner with the crew in S01, a leg in each buckle shot, S09 on the dressed street with uneven gaps and RIO fakie into the rail, a varied S11. Nobody has seen it inside the game on a device. In Node, played as the game plays it, warming S09 mid-S08 takes 83 ms (was 60) and nothing else moved; ask him how the wipe into S09 looks on his iPhone, and read the boot step `film` (S01 builds a shop and three planters now). Open with him: sound, a hand on the buckle, how often the intro plays. Review videos are made with `npm run film` and stay out of git.
4. **Known faults and thin spots from the reviews** (BACKLOG's first section): the how-to card needs a scroll cue on phones; the HUD combo pop still follows trick count; a set-back tub reads as a low trough; Austin 3 has a 7,400 px stretch with no pick-up; hills sit only in the first two thirds of Austin's stages.
5. **Bigger things he has pointed at:** hand-authored signature lines per stage (T-27 proper; the `sk8-rail-lines` skill), a seed-search tool for stages (the search is a scratch script that was not kept; any pattern change means a new search and new targets), more cities, per-stage unlocks.

## The session of 2026-12-09 → 12-12, in one list

One long session, versions 0.24.0 → 0.27.0, all on `main`, on the testers' build and pulled to his Mac (`26393d8`). Rows and evidence in `PLAYTEST.md` (S14, S15, S16 and the table); reasons in `DECISIONS.md`; the dated sections below have the detail.

| Version | What | His word |
|---|---|---|
| 0.24.0 | Phone sideways zoom ×1.67 (T-33d) · bigger phone menu (T-38) · iPad pads spread (T-34b) · coloured trick buttons (P-13e) · lower sounds for points (A-01) · clear landings under high rails (T-37) · buildings on STAGE 1 (T-23b) · mock-ups for bent slopes and planters | "Things are looking and feeling solid" (after 0.25.0). No word on each. |
| 0.25.0 | Six stages in two cities (T-18) · pick-ups (T-26) · ground rails under blocks (T-27a) · bent hills (T-24d) · planters (T-32c) · Austin's art · stage picker · `npm run review` and `npm run stageshots` · two skills | S15: too easy — all three stars on every stage first try |
| 0.26.0 | Stage set 2: longer, harder by acts, finales, buildings toward the end, tall lines in Austin (T-27b) · stars re-based (T-27c) · title card (T-39) | S16: played five; "v26 feedback" |
| 0.27.0 | Held grabs (P-25) · fakie 15% (P-26) · grace 0.4 s (P-27) · different tricks build the multiplier (P-28) · stars: no bails, score, 5 pick-ups (T-27d, T-27e) · one or two recessed tubs (T-32d) · card 3 s, LET'S DO THIS! (T-39a) · no palms in Austin (T-18a) | Fakie as a different trick: "Yes". First star: "a flawless run - no bails". Rest unplayed. |

**His standing decisions from this session:** merge to main to get builds to testers ASAP, ask only for a very big or risky change (CLAUDE.md); intro changes are still reviewed by him first; iPad upright "is what I imagined"; the lettered pad "feels great"; holding on other combo changes "until after testing the above".

**How the work was done, for whoever continues:** two or three agents at once in the one cloud clone, split by folder (rules: `src/core`, `tests`; view: `src/game`, browser tools; intro: `src/cine`), against type contracts committed first, none of them committing; the main session verified the whole tree (`check`, `qa`, `perf`, `phone`, `review`, `stageshots`), wrote the docs, committed and pushed. Worktree-isolated agents were not available in his app's auto mode. Costs seen: a browser tool run against half-finished rules leaves junk recordings in `runs/` (delete only those), and intro work must be stashed out of the tree before verifying and committing main.

## 2026-12-11: "v26 feedback" — 0.27.0

S16 read (set 2: harder, as asked — first restart, 1.2 bails a minute). Built by three agents: rows P-25…P-28, T-27d, T-32d, T-39a, T-18a in `PLAYTEST.md`. **Bot-played and stills only.**

- **Scoring changed:** held grabs, fakie 15%, 0.4 s grace, multiplier from different tricks. Bot scores roughly halved; second-star targets were recomputed and will need re-basing on his next recordings (a recording can be rescored under new scoring switches: the path does not change — see S16).
- **Stars:** no bails · score · 5 pick-ups.
- **Intro revision 8** is on main (0.28.0), approved by him 2026-12-14 on video. `tools/film.ts` films any scene to mp4 (`npm run film`).
- **Settled 2026-12-11:** fakie counts as a different trick; the first star is a flawless run, no bails (T-27e, `starFlawless`). **Open with him:** nothing on the intro's shots; see "What to do next" for what is unseen.

## 2026-12-10 (night): his first play of the stages, set 2 — 0.26.0

S15 read (one run per stage, all three stars everywhere: too easy). His notes built by three agents side by side; rows T-27b, T-27c, T-39 in `PLAYTEST.md`. **Bot-played and seen in stills only.**

- **Stage set 2** (`stageSet`): longer (14,500 / 19,500 / 25,500), harder by acts with a finale, more patterns, buildings weighted to the end, Austin with tall lines. `npm run review -- --all` is 0 errors, 0 warnings on it; `--set 1` reviews the old set.
- **Stars:** second = climbing bot × 1.25, third = all pick-ups (`starPickups`). Saves drop stars from set 1.
- **Title card** before a stage (`src/game/card.ts`), which is also where a city's art is painted.
- **Intro middle layer** (the block behind the street in S01, S09, S11) is on main with revision 8 (0.28.0).
- **Open with him:** how combos should score (rundown and four options sent in chat); whether tubs come back.
- **Tooling gap:** the stage seed search is a scratch script that was not kept; build it as a tool before the next retune.

## 2026-12-10 (later): stages, cities, pick-ups — 0.25.0

His answers to the three questions, and his go for planters and bent slopes. Built by two agents side by side (rules / view), checked together, on `main`. **Bot-played and seen in stills only.** Rows in `PLAYTEST.md` (T-26, T-27a, T-18, T-24d, T-32c), reasons in `DECISIONS.md`, what to judge and what the first review found in BACKLOG's first section.

- **Six stages:** NEW YORK 1–3 and AUSTIN 1–3 (`STAGES`, `CITIES`, `stagesOf` in `core/stage.ts`). Picked on a sheet from the menu's course sticker (`game/stages.ts`); `?course=stage&stage=atx2` for tools.
- **Pick-ups** (balance, air, life), **ground rails under blocks**, **bent asymmetric hills** (Austin), **planters** (four looks; tubs are a row of short ledges) — each behind a switch.
- **Austin's art** is a second city set (`game/art/cities.ts`, `art/austin.ts`), painted on first use.
- **Reviewing a stage:** `npm run review -- --all` (rules: anomalies, rail lines, stretch goals, pacing, bots) and `npm run stageshots` (the whole stage as contact sheets in `shots/stage-<id>*.png`). Two skills were proposed to him for this: `sk8-stage-review` and `sk8-rail-lines`.
- **Next:** hand-author lines where the review says a stage is thin (T-27), fix the merged-looking rails and the stray planter, more hill shapes, per-stage unlocks and a third star for pick-ups if he wants them.

## 2026-12-10: his batch after the iPad and phone sessions, 0.24.0

Twelve notes; rows and evidence in `PLAYTEST.md` (S14 and the table), reasons in `DECISIONS.md`. **None of it has been on a device, and the sounds have not been heard by anyone.** Merged to `main` on his word (2026-12-10), so it is on the testers' build.

- **His verdicts:** iPad upright is the game he imagined ("buttery, fast paced… the character is big and zoomed in"); the lettered trick pad "feels great" on real devices.
- **S14 read** (13 runs, iPhone both ways and iPad upright): 58–59 fps on the iPhone everywhere, sideways at Z3 and the squat Safari window included; 123 fps on the iPad.
- **Built, each behind a switch unless looks-only:** T-33d sideways zoom 1.33 → 1.67 · T-38 bigger menu on phones · T-34b iPad upright pads spread and moved in · P-13e a colour per trick button · A-01 lower, grittier sounds for points · T-37 nothing to hit where a high rail lets you down · T-23b STAGE 1 with shops and blocks.
- **Mock-ups sent, waiting on his pick:** slopes with bends (T-24d) and planter ledges (T-32c), `npm run mockups`.
- **Asked, waiting on answers:** full stages, a second city, pick-ups (T-26). He has said go in principle; the four questions are in BACKLOG's first section.
- Commits group IDs that share a file: T-34b with P-13e (`pads.ts`), T-37 with T-23b (`level.ts`). Each still has its own switch.
- Working in parallel this session: a second agent painted the mock-ups in the same clone while the code was changed, kept to `tools/` and `docs/concept/`. Worktree-isolated agents were not available in his app's auto mode.

## 2026-12-09: his answers, 0.23.0 and 0.23.1

Everything below is on `main` (`6cb4d11` plus this wrap-up), on the testers' build and pulled to his Mac. All of it since 0.22.0 has only been seen in emulation, except portrait on his iPhone.

- **Portrait is kept** ("works much nicer than landscape on smaller phones"). More feedback owed by him.
- **S13 read** (17 runs either side of the phone layout, `PLAYTEST.md`): the zoom did not cost him obstacles; unfinished 180s went up, 2 or 3 of them deliberate by his account.
- **T-35: recordings carry performance** (fps, frame times, hitches with their second, boot timeline, picture size and orientation). Do not ask him for `?fps` screenshots any more: read `npm run replay -- --all`.
- **T-33c:** a zoomed phone's picture goes to 3.1:1, for Safari sideways with both bars showing. **T-34a:** tablets play upright too, pads in the deck's bottom corners.
- **P-13d (0.23.1):** the trick pad's buttons are lettered X · A · B · Y (up · right · down · left), his ask; the movement pad keeps its arrows. The how-to card and the tutorial use the letters. Offered and unanswered: a colour per button.
- **What ends a run, for the recordings** (he asked): out of lives, the finish line, or leaving through the pause menu (quit or restart) after more than 3 s. Closing or reloading the tab mid-run loses it. Runs on the testers' build are not collected.
- **Parked or waiting:** T-36 boot time (parked by him), T-32c planters (his idea; he wants more play first), the trial ledges (set-back "looks and feels good", raised "a bit weird"), P-19 jump buffer (parked by him earlier; S13 gives it no new case: 2 of 23 dead jump presses).

## The session of 2026-12-08 (night): the phone layout

His notes after a phone session on the dev server. Built on the branch `mobile-layout` and **merged to `main` on his word ("Yes merge to main", 2026-12-09)**, so it is on the testers' build. Nothing has been on a real phone; `npm run phone` and `npm run qa` are all that have seen it.

- **T-33 the picture fills a wide screen** (no bars beside it on a phone), **T-33a** the world a third bigger on a phone with the skater clear of the left pad, **T-33b** Z from the screen instead of the window (his runs that night recorded Z2 on the iPhone that measured Z3 on 12-04), **P-13c** phone pads 52 → 64 and 0.22 → 0.34.
- **T-34 portrait, a trial behind `portrait`:** game on top, a deck with the pads below. One commit, so `git revert` takes the code out. Read its DECISIONS entry before changing its zoom: the narrow screen makes it short-sighted.
- **How it works** is in `CLAUDE.md` ("The screen is not always 640×360") — `AW`, `AH`, `PLAYER_X` are live now.
- **His `?fps` screenshots arrived the next day** (S13 in `PLAYTEST.md`): 60 fps at Z2 before, 60–62 fps at Z3 upright after. Sideways on the new build is still unmeasured; the recordings will say.

## The session of 2026-12-08 (evening): recordings read, two trial ledges

- **The four unread recordings are read** (S12 in `PLAYTEST.md`): median run 109 s, 3 balance falls in 149 grinds, nothing asking for a feel change.
- **The ledge hits are explained** (`PLAYTEST.md`, "Ledges"): it is the shop's front step — 10 hit of 44 met, plain ledges 0 of 20 — rolled into without a jump press for seconds beforehand.
- **T-32: his two ideas are on a new test course, STEPS** (`?course=steps`, last on the course sticker): *raised* (T-32a, looks only: the pavement steps up, no outline or shadow) and *set back* (T-32b, a rule: a ledge against the wall you roll past, still grindable). Fixed order: shop with raised, shop with set-back, rail, bare raised, bare set-back, cone. **Waiting on his pick**; then the winner goes into the real patterns behind a switch (DECISIONS, 2026-12-08). Unplayed by a person.

## The session of 2026-12-07 → 12-08 in one list

One long session, six rounds of his notes, versions 0.15.0 → 0.20.0. Everything is on `main`, on the testers' build and pulled to his Mac (`bd4f639` plus this wrap-up commit). One commit per ID; the rows with evidence are in `PLAYTEST.md`, the reasons in `DECISIONS.md`.

| ID | What | His word |
|---|---|---|
| T-24b, T-24c | Slopes: about a third faster downhill; uphill costs nothing for 2 s, then a little (no slope today lasts 2 s) | Both kept: "downhill… feels good now", "uphill feels good like this" |
| T-25a | Camera dead zone scaled to each skater's jump | Kept: "not seeing it bounce/pop on regular jumps" |
| T-25b | Skylines and sky reach the bottom of the screen; camera cap 96 → 200 | No word (nothing visible changed) |
| P-21 | Combo multiplier stops at ×8 | Kept: "combo cap feels really good" |
| P-22 | No points for rolling: score is tricks only | No word |
| P-23, P-23a, P-23c, P-24, P-05b | A push shortly before leaving a ramp lifts the jump (kicker or up-slope; 2.5 s window; half of it if you roll off a kicker without jumping); a jump pressed on a kicker is the kicker's launch; 4 s between pushes | All kept: "feels right now", "cooldown is good", "I like the jump boost changes" |
| T-29b → T-29d | Doors a skater fits through; shops and ground floors 102 tall; awning at 64 with its canvas climbing from the bar | Kept: "I like the taller storeys, high awnings. Size feels right now" |
| T-29e, T-30 | Buildings stand an alley apart; two alleys painted into the back wall | Spacing: no direct word. Alleys: "seems fine for now" |
| T-29h | Every storey 102; the long three-storey block: balcony → stair handrail → balcony as one joined rail; camera follow 0.5 → 0.7 | Kept: not what he had asked for, but "quite interesting… the long rail line is fun"; "camera seemed OK too" |
| T-31 | The block behind the street: an opaque row of low buildings between wall and skylines | Kept: "I like… the middle background layer" |
| T-29i | The stacked three-storey block from his photo: balconies one above the other, hop onto the stair's handrail to ride up | Played on the dev server: "works good". No detail yet |

**Still to come from him:** fuller feedback after more play, and a phone test of the taller storeys. The four runs from the evening of 2026-12-07 are read (S12); his 2026-12-08 play of 0.20.0 left no recording.

Also settled this session: **rails are right** (P-20 kept: "balance is right, especially for the starter stages"); **S10's cone slams were deliberate**, nothing to fix; a flat landing between floors was mocked up and turned down in favour of the fire escape's own stair. Earlier in the week (all on `main`): STAGE 1 (T-23, T-23a), SLOPES (T-24, T-24a), the climbing camera (T-25), the glitch sweep and `npm run qa` (T-28), apartment blocks and the climbing bot (T-29, T-29a).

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
- **P-13 touch button pads** — left pad is the arrow keys (jump, turn/fakie, push), right pad is W A S D (tricks, lettered X A B Y since P-13d; bigger and easier to see on a phone since P-13c); faint, set above centre. Built from his spec after S5. First play: "pretty good", then enlarged and moved in at his request (P-13a: "that feels much better"). He wants to iterate on variations: position, size and faintness are sliders under *tuning → P-13*, and `touchLayout` 0 brings back zones and swipes. New variations go in as layout 2, 3…
- **P-14 one thumb, two trick buttons** — touching between two buttons on the right pad presses both; rolling onto another presses it. Watch the next phone recordings for accidental doubles (`padChordDeg` narrows or disables it).
- **P-15 rushed switch-ups** — his idea, to stop a points hack: trick buttons jammed under 200 ms apart on a rail shove your balance, harder under 100 ms. It also taxes his own habit of pressing two trick buttons together (P-14); ask how a quick pair feels.
- **P-15a / P-16 harder rails, eased part of the way back by P-20** (2026-12-05: "slightly more generous… too hard to ride a rail for a while") — he found rails still too easy after P-15 ("both in regular simple grinding and in button-mashing"). P-16 raises general sensitivity (hands-off grinding now falls; it used to be safe on 3 rails in 4); P-15a makes rushed switch-ups escalate. All tuned on a modelled player. P-01 was the opposite complaint (too hard to save), so compare falls per grind with S1 (17 of 153) and S2–S5 (3 of 316) after the next session.
- **P-17 drop off a rail** — ↓ (keyboard or left pad) while grinding steps down to whatever is below. On this level that is always the street; it will matter more once T-16 adds stacked routes.
- P-07 pre-jump trick buffer.
- P-12's touch question is moot on the pads (the tap gesture only exists in touch layout 0). He never said what he was seeing when he asked to jump while grinding; the recordings showed it already worked.

## Parked by the user

- **P-08 real blading trick names.** Proposal in `TRICKS.md` ("Naming model"). He is thinking it over. Don't build it until he brings it back.

## Suggested next steps, in order

See **Start here next session** at the top. Still standing from before this session: his pick between the two trial ledges on STEPS (T-32; planters and recessed tubs have since taken over the shop steps on stages, so this may be moot — ask) and between the two three-storey blocks (both are in the stages now). Parked by him: **T-03 manuals, T-06 landing quality, P-19 jump buffer, P-08 trick names, T-36 boot time**. **T-11 Capacitor iOS shell** when the web build is worth wrapping.

## How to work with this user

- He skates; trust his eye on poses and trick names over yours, and ask rather than guess on blading specifics.
- He gives feedback in short batches after playing, often five things at once across art, feel and bugs. Build each as its own ID and commit, and say plainly when one could not be reproduced.
- He will ask for more automation if it is on offer ("why don't we have the bot climb it?"): propose test coverage, don't wait to be asked.
- Earlier habit, still true: he gives feedback in short batches after playing. Work through it with the method in `PLAYTEST.md`: evidence from recordings, one ID and one commit per change, each behind a switch. Art-only changes need no switch but still get an ID and a row.
- For sprite feedback, send a still sheet (`npm run fakie`, `npm run sprites`) with each attempt; he judges from those faster than from play.
- Performance is a standing requirement ("it needs to feel buttery"): `npm run perf` after any change under `src/game/`.
- Say what was checked and how. Stills are not the same as seeing it in motion.

## Repo and delivery

- The working copy is on the user's Mac at `~/Documents/projects/zemog-gamez/sk8scroller`. `origin` is `https://github.com/zonabi/sk8scroller.git` (public). Cloud sessions can push to it (Claude GitHub App installed 2026-11-20) but cannot delete branches. **His standing rule (2026-12-10, his words): "in general merge to main to get builds to testers ASAP. only stop and ask if it is a very big or risky change".** No need to ask each session; this replaces the earlier note that a new session had to hear it from him first. Then pull it onto his Mac so the dev server has it.
- **Testers' build:** every push to `main` deploys to https://zonabi.github.io/sk8scroller/ via `.github/workflows/pages.yml` (runs `npm run check` first; a failing check blocks the deploy). `vite.config.ts` uses `base: './'` so the build works from a subfolder — keep asset paths relative. Runs played there are not collected (no dev server); only local/Wi-Fi play lands in `runs/`. `package-lock.json` shows as modified locally; that's from his `npm install`, leave it.
- `runs/` is git-ignored and holds his raw recordings. S8–S12 (Nov 27 – Dec 7, 26 runs on STREET, STACKS and SLOPES) are still only in `runs/` on his Mac: read and summarised in `PLAYTEST.md`, not kept. To replay one exactly, check out the commit it was made on in a worktree (S8: `13ed1ac`; S9's STACKS runs: `b76a794`; S12: `bd2ab87` and `91d1c50`). Sessions worth keeping are copied into `tests/golden-runs/` (105 runs: S1–S7, street course only) and must keep replaying exactly (`npm run check`).
- **Working from a cloud session:** develop and run everything (`check`, `perf`, `qa`, `shots`) in the cloud clone, push from there, then `git pull --ff-only` on his Mac through the desktop shell. That shell is Linux looking at a macOS `node_modules`, so `npm run …` fails there (esbuild); to read his recordings on the Mac, install `tsx` once in `/tmp` and run `tools/replay.ts` with it. The pull needs his delete permission each session, and the desktop connection can drop — check `git status -sb` on the Mac before saying it is up to date.
- The dev server picks up changes on reload; no restart needed unless `vite.config.ts` changes.
- **Pulling onto his Mac, what goes wrong:** the desktop shell's delete permission lapses when the session's connection restarts, and a pull without it dies half-way leaving `.git/index.lock`, `.git/ORIG_HEAD.lock` and sometimes a new file as an untracked leftover that then blocks the next pull. Ask for delete permission again, remove the locks (no git running), remove a leftover only after `cmp` shows it identical to `origin/main`'s copy, pull, and check `git status -sb`.
- **Branches on origin:** `main`; `feedback-2026-12-10`, `mobile-layout`, `intro-review`, `claude-push-test` and `intro-midlayer` (revision 8 came to main as one commit; the branch still holds 80 MB of review videos) are merged or spent — cloud sessions cannot delete branches, so they are his to remove.

## Known gaps

- A-01's sounds were written from frequencies and loudness only. A phone speaker rolls off under about 200 Hz, so the kick and the lowest stabs may be nearly silent there; the stabs' harmonics should carry. Needs his ear.
- The hop onto a stair's handrail can miss at DEX's top speed (found by the climbing bot when T-37 moved a walk-up; the bot no longer hops where it need not). Not checked for the stacked block, where the hop is the way up.
- T-37 does not cover a drop taken in the middle of a pattern, and nothing yet shows the street while you are on a third floor.
- Sideways on a phone at ×1.67 our code was already 2.9 ms a frame at ×1.33 in the squat window (budget 3); watch the next recordings' `our code` number.

- Phone performance: measured on his iPhone 2026-12-09 — 60 fps at Z2 sideways on 0.20.0 (slope, long stair, both tall blocks) and 60–62 fps at Z3 upright on 0.22.0. Unmeasured: sideways at Z3, the squat Safari window, any tablet. The recordings carry it now (T-35). Boot on the dev server 1452 ms with sky, wall and film at about 660 ms between them: T-36, parked. Safari showed its speaker icon during runs, so audio is starting; he has not said how it sounds. Still unreported: tilt axis, full-screen on Android/iPad.
- The bars beside the game on a wide phone are gone (T-33). On a tablet the bars above and below the picture are still there and still take no touches.
- Portrait (T-34, kept): the intro plays letterboxed; the tutorial's prompts upright have not been looked at; nothing makes the short view fairer (about 0.7 s of warning at top speed). Sideways on a phone, the top of a full jump off a third floor cuts the skater's head off for a few frames (he has a still of it and has not noticed it in play).
- The widest phone picture (T-33c) shows the 640-wide skyline tiles more than once; it cannot be picked out in stills, so nothing was repainted.
- Recordings are only collected from the dev server; a run ended by closing the tab is lost.
- Flips still rotate the side-view sprite (spins have a proper 8-frame turnaround).
- Trick descriptions in `TRICKS.md` not yet checked by the user.
- 56 trick swipes did nothing in the last session (P-10), not yet classified.
- SLOPES: two ground heights, one slope size, nothing stands on a slope, the skater does not lean with the ground.
- The crew pal's cheer is two frames and the sprites' arms cannot reach above the head.
- Hopping rail to rail never banks a combo; since P-21 its multiplier stops at ×8.
- Nothing tells the player the multiplier has hit its cap.
- Nothing tells the player the stacked block's stair can be hopped onto, beyond its handrail being drawn bright.
- The alleys in the back wall are paint: they repeat with the wall tile and do not line up with the gaps between buildings.
- Coming down from a third floor you cannot see what is on the street below; the climbing bot lost 1 run in 800 that way.
- STAGE 1's second star is still 15,000 although distance no longer scores (P-22); the bot's median there is about 10,700.
