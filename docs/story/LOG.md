# Session log (newest first)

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
