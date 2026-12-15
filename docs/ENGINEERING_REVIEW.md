# SK8SCROLLER engineering review

Reviewed 2026-12-12 at version 0.27.0 (commit 4deff17), from the seat of a principal engineer joining the project.

## Summary

SK8SCROLLER has an unusually strong foundation for a game this young.  The rules live in a pure, deterministic core that is bot-played and replayed in CI, human runs are recorded and re-verified, and every recording carries device performance numbers.  Very few shipped indie games have that.

The debt is in what grew around that core while it was a proof of concept.  Three things will cost the most as the game gains cities, stages and outside testers: the rules carry every past behaviour behind a switch, shipped stages are regenerated from pattern code instead of stored, and the view layer is one 66 KB scene that also decides progression.

Nothing found is on fire.  Device recordings show 58 to 59 fps with no frame over 33 ms on both the iPhone and the Mac.  The findings below are ordered by what they cost if left, and what fixing them buys.

28 findings: 7 high, 14 medium, 7 low.  None is critical.

### How findings are scored

- **Severity** is what it costs if left alone: High hurts within the next few releases, Medium slows the work or risks a regression, Low is tidiness.
- **Value** is what fixing it buys, 1 to 5.
- **Effort** is Small (under a session), Medium (one to three sessions) or Large (more, in stages).

## Scorecard

| Area | Grade | Why |
|---|---|---|
| Core architecture (rules / view split) | A- | No Phaser, DOM or Math.random in src/core (one Date: a recording's timestamp).  The split is real, and it pays for everything else. |
| Determinism, replay, bot checks | A | 216 tests, 105 golden runs replay exactly, four bots across every stage and skater. |
| Rule-change process | B- | Reversible and evidence-driven today.  The switches never retire, so cost compounds. |
| View layer | C+ | Works and performs, but GameScene owns too much, including rules. |
| Runtime performance | B+ | Holds 60 fps on device.  CPU per frame is over its own budget on the phone, and textures are still painted mid-run. |
| Build, CI, release | C+ | One workflow, deploys every push to main, no browser checks, no tags. |
| Code hygiene and tooling | C | No linter or formatter, 480-character lines, two 70 KB test files. |
| Launch readiness | C- | Save data, tester telemetry, crash visibility and debug gating are all still prototype-grade. |

## What to keep

- The one rule is kept.  src/core has no Phaser, document, window, Math.random or performance.  (Corrected after ER-A5: the lint found one Date, the timestamp on a saved recording, which a grep had missed.)
- Feedback is investigated, not guessed.  Recordings, flags, the replay report and PLAYTEST.md are a real process.
- Fairness is a failing test.  The bot sim gates CI, and stage targets are derived from bot medians.
- Performance lessons are written down with numbers, and each recording now carries fps, p95, worst frame and CPU ms.
- The QA audit (GameScene.audit) asks the scene every frame whether a sprite is somewhere it should not be.  That is a rare and valuable check.

## All findings, ranked

| ID | Finding | Area | Severity | Value | Effort |
|---|---|---|---|---|---|
| A1 | Old behaviours never retire: 56 legacy switches and growing | Architecture | High | 5/5 | Medium |
| A2 | Shipped stages are regenerated from pattern code, not stored | Architecture | High | 5/5 | Medium |
| D1 | Runs from the testers' build never reach you | Delivery | High | 5/5 | Medium |
| D2 | Nothing stands between a push to main and the testers | Delivery | High | 4/5 | Small |
| A3 | The core reads one global, mutable CFG | Architecture | High | 4/5 | Medium |
| D3 | Save data is prototype-grade | Delivery | High | 4/5 | Medium |
| A4 | GameScene is a god object, and it decides progression | Architecture | High | 4/5 | Large |
| A5 | The layer rule is enforced by convention only | Architecture | Medium | 4/5 | Small |
| H1 | npm run check takes 4 min 39 s | Code health | Medium | 4/5 | Small |
| P1 | Feature textures are still painted and uploaded mid-run | Performance | Medium | 4/5 | Medium |
| P3 | No interpolation between 60 Hz sim steps | Performance | Medium | 4/5 | Medium |
| A6 | Stringly-typed rules and inline magic numbers in the sim | Architecture | Medium | 3/5 | Small |
| P2 | CPU per frame is over its own budget on the phone | Performance | Medium | 3/5 | Small |
| P4 | The quality step-down only ever goes down | Performance | Medium | 3/5 | Small |
| D4 | No crash or error visibility | Delivery | Medium | 3/5 | Small |
| D5 | The debug surface ships to everyone | Delivery | Medium | 3/5 | Small |
| H2 | No linter or formatter; very long lines | Code health | Medium | 3/5 | Small |
| H4 | The docs are load-bearing and only grow | Code health | Medium | 3/5 | Small |
| A7 | level.ts is five modules in one 68 KB file | Architecture | Medium | 3/5 | Medium |
| P5 | One 1.64 MB JavaScript bundle | Performance | Medium | 3/5 | Medium |
| H3 | Tests cover the core only, in two very large files | Code health | Medium | 3/5 | Medium |
| P6 | The sim allocates every step | Performance | Low | 2/5 | Small |
| D6 | The repository is public | Delivery | Low | 2/5 | Small |
| D7 | Dependency upkeep | Delivery | Low | 2/5 | Small |
| H5 | TypeScript could catch more for almost nothing | Code health | Low | 2/5 | Small |
| H6 | Repository hygiene | Code health | Low | 2/5 | Small |
| A8 | Run state is split between the sim and the level, with no snapshot | Architecture | Low | 2/5 | Medium |
| D8 | The dev server accepts run uploads from anyone on the network | Delivery | Low | 1/5 | Small |

## Suggested order

### Now: one or two sessions, low risk

Get tester data flowing, put the browser checks in CI, make the gate fast and the layer rule mechanical.  None of these change the game.

- **D1** Runs from the testers' build never reach you (Done in 0.27.1 · collector live since 2026-12-13)
- **D2** Nothing stands between a push to main and the testers (Done in 0.27.1)
- **H1** npm run check takes 4 min 39 s (Done in 0.27.1)
- **A5** The layer rule is enforced by convention only (Done in 0.27.1)
- **P4** The quality step-down only ever goes down (Done in 0.27.1)
- **H2** No linter or formatter; very long lines (Done in 0.27.1)

### Next: before the third city

Bake stages, cut a ruleset epoch, pass tuning into the sim, pre-paint stage textures, give the save real migrations.  Do A2 before A1 so shipped stages survive the cleanup.

- **A2** Shipped stages are regenerated from pattern code, not stored (Done in 0.30.0)
- **A1** Old behaviours never retire: 56 legacy switches and growing (Done in 0.31.0: ruleset 2 · 20 switches and `LEGACY` gone · four kept on his word)
- **A3** The core reads one global, mutable CFG (Done in 0.30.0 · switches are still numbers, the STAGES proxy goes with A1)
- **P1** Feature textures are still painted and uploaded mid-run (Done in 0.30.0 for stages · no atlas yet)
- **D3** Save data is prototype-grade (Done in 0.30.0 · the native store itself comes with the Capacitor build)

### Later: before a store release

Break up GameScene and level.ts, add interpolation, split the bundle, add crash reporting and a release build without debug switches.

- **A4** GameScene is a god object, and it decides progression
- **A7** level.ts is five modules in one 68 KB file
- **P3** No interpolation between 60 Hz sim steps
- **P5** One 1.64 MB JavaScript bundle
- **D4** No crash or error visibility
- **D5** The debug surface ships to everyone
- **H3** Tests cover the core only, in two very large files

## Findings in detail

### Architecture

#### A1. Old behaviours never retire: 56 legacy switches and growing

**Severity High · Value 5/5 · Effort Medium · Done in 0.31.0**

- **Evidence.**  config.ts holds 110 tuning keys, 56 LEGACY values and 96 tuning-panel knobs.  sim.ts and level.ts branch on them throughout (CFG.comboDistinct, CFG.grabHold, CFG.apartments, CFG.stageBlocks and so on).  The 105 golden runs require every pre-change behaviour to keep replaying exactly.
- **Why it matters.**  Each new rule must be written to coexist with every earlier one, and each is another path the tests have to cover.  level.ts already carries three generations of stage layout side by side (layOutStage, layOutPool, layOutActs; HILL and HILL2 tables; layPickups and layPickups2; dress and dress2).  This is the main reason core files are hard to read.
- **Recommendation.**  Introduce ruleset epochs.  At a chosen release, freeze the current defaults as ruleset 2, delete every switch whose default has been on for several versions, and delete the layout code only old stage sets use.  Keep the old golden runs in a git tag rather than in the test suite, and seed a new golden set from bot runs plus a curated handful of human runs recorded on the new baseline.  Keep switches only for changes still under evaluation.

#### A2. Shipped stages are regenerated from pattern code, not stored

**Severity High · Value 5/5 · Effort Medium · Done in 0.30.0**

- **Evidence.**  A stage is a seed plus a pattern pool (core/stage.ts).  The agent guide says a change to any pattern a stage draws on means a new seed search and new star targets, and a test fails when a target is stale.  Six stages exist; docs/concept holds art for five cities.
- **Why it matters.**  Every pattern edit can silently move every shipped stage: its layout, its pick-ups, its star targets and the validity of players' saved stars.  At 6 stages this is a chore.  At 15 to 30 it blocks pattern work, and after launch it changes levels players have already learned.
- **Recommendation.**  Bake approved stages.  Once a stage is signed off, write its laid-out features, terrain and pick-ups to a data file and load that at runtime; keep the generator as the authoring tool.  Add an npm run retarget that recomputes bot-derived targets and rewrites them, so nobody hand-edits numbers.  Pattern code can then evolve freely for new stages.

#### A3. The core reads one global, mutable CFG

**Severity High · Value 4/5 · Effort Medium · Done in 0.30.0**

- **Evidence.**  CFG is a module-level object that sim, level and bot read at use.  withTuning() and GameScene.makeSim swap its contents for a replay and restore them afterwards.  Tests assign to it and reset it in hooks.  Every value is typed number, including the on/off switches.
- **Why it matters.**  Two sims with different tuning cannot exist in one process, so side-by-side rescoring, ghost replays and a replay viewer inside a live session all depend on swap-and-restore discipline.  A missed restore corrupts later runs without an error.
- **Recommendation.**  Pass the tuning in: new Sim({ ..., cfg }) with CFG as the default, and have Level and the bots take it from the sim.  The change is mechanical (CFG.x becomes this.cfg.x).  Type switches as boolean while there.  This also removes the Proxy that makes STAGES follow CFG.stageSet.

#### A4. GameScene is a god object, and it decides progression

**Severity High · Value 4/5 · Effort Large**

- **Evidence.**  GameScene.ts is 66 KB in 951 lines with about 100 private members.  It holds the sim loop, camera, world drawing, HUD, sparks, tutorial hooks, perf telemetry, the QA audit and the whole results screen.  finish() (lines 869 to 951) awards XP, updates the best score and merges stage stars into the save.
- **Why it matters.**  XP, bests and star merging are game rules sitting in src/game, which the one rule forbids, and they have no tests.  Any change to the results screen risks the save.  The file is also the merge-conflict hotspot when two tasks run in parallel.
- **Recommendation.**  First, move the award logic to a pure core function (applyRun(save, result) returning the new save and what changed) with tests.  Then peel off pieces that have clean seams: a results overlay, a perf meter, the feature-sprite layer, the HUD.  Do it one extraction per commit with npm run qa and shots between.

#### A5. The layer rule is enforced by convention only

**Severity Medium · Value 4/5 · Effort Small · Done in 0.27.1**

- **Evidence.**  One tsconfig covers src, tests and tools with the DOM lib, so document or window would typecheck inside core.  src/cine is described as pure like core, yet four of its files import from src/game/art (pixel.ts, world.ts).
- **Why it matters.**  The split is clean today because every session reads the guide.  One hurried change can break it without any check failing, and the pure painters living under game/ already blur which direction imports may go.
- **Recommendation.**  Give core its own tsconfig with lib ES2022 only (no DOM), or add an ESLint no-restricted-imports rule per folder.  Move the pure painters (pixel.ts and the world painters) to src/art so cine and game both depend on it.

#### A6. Stringly-typed rules and inline magic numbers in the sim

**Severity Medium · Value 3/5 · Effort Small**

- **Evidence.**  sim.ts flips stance with tr.id.startsWith('spin') and Number(tr.id.slice(4)); fakie tricks are identified by a 'fakie-' id prefix; the view picks rotation with tr.id === 'backflip' || 'misty'.  Inline numbers include a 0.3 s turn cooldown, 99 as "long ago", 0.15 start lean, 0.92 lean clamp, 1500 look-ahead and 1350 for the practice rail.
- **Why it matters.**  Adding a trick named differently, or a 900 spin, silently gets the wrong behaviour.  The numbers contradict the guide's own rule that tuning never lives inline, and they are invisible to the tuning panel.
- **Recommendation.**  Put the facts on the trick definition (halfTurns, flips) and read those.  Name the constants; move the ones that are feel into config.

#### A7. level.ts is five modules in one 68 KB file

**Severity Medium · Value 3/5 · Effort Medium**

- **Evidence.**  It contains the feature model, six pattern libraries, hill tables, three stage layout generations, pick-up placement, landing clearance and the runtime queries.
- **Why it matters.**  Almost every content task edits this file.  It is slow to navigate for a person and expensive context for an agent.
- **Recommendation.**  Split along the seams that already exist: level/model, level/patterns/*, level/layout/* and level/terrain.  Do it after A1 so the dead generations are deleted rather than moved.

#### A8. Run state is split between the sim and the level, with no snapshot

**Severity Low · Value 2/5 · Effort Medium**

- **Evidence.**  SimState holds most of a run, but pick-ups are marked taken on the Level, the endless courses trim Level.features as you go, and respawn restores fields by hand.
- **Why it matters.**  There is no way to copy or restore a run mid-way, so replay seeking re-simulates from zero and a future rewind, ghost or practice-from-here feature would need this first.
- **Recommendation.**  Not urgent.  When a feature needs it, move per-run state (taken pick-ups) into SimState and add snapshot() and restore().

### Performance

#### P1. Feature textures are still painted and uploaded mid-run

**Severity Medium · Value 4/5 · Effort Medium · Done in 0.30.0 (stages)**

- **Evidence.**  featureTexture() keys rails, ledges and kickers by feature id.  GameScene.draw() calls it the first time a feature scrolls in, which paints the sprite in JavaScript and uploads a new GPU texture, then removes it about half a second after the feature leaves.  With maxTextures: 1, every distinct texture is also its own draw call.
- **Why it matters.**  This is the pattern the performance rules forbid (nothing generated mid-run).  Recordings show no frame over 33 ms yet, but the median worst frame is 29 ms on the iPhone, and apartment blocks are the largest sprites.  It is the most likely source of the remaining uneven frames, though that is not proven.
- **Recommendation.**  A stage is fully known before it starts and has at most 99 features, so paint them all behind the title card.  Key the cache by shape (kind, size, skin, look) instead of id so identical rails share one texture.  Longer term, pack them into one atlas per stage, which also restores sprite batching.

#### P2. CPU per frame is over its own budget on the phone

**Severity Medium · Value 3/5 · Effort Small**

- **Evidence.**  The budget is 3 ms of JavaScript per frame, checked in headless Chrome on the dev machine.  Recorded on the iPhone: 3.5 to 3.7 ms on upright street runs at 0.23.0, and 4.1 to 4.2 ms on upright stage runs at 0.26.0 and 0.27.0.  The Mac sits at 3.0 to 3.2 ms.  The courses differ between those versions, so the rise is suggestive, not conclusive.
- **Why it matters.**  The gate that fails the build measures a machine that is not the target, so the number can drift on the phone unnoticed.  There is still headroom inside a 16.7 ms frame, but mid-range Android phones will be several times slower than this iPhone.
- **Recommendation.**  Make npm run replay -- --all print CPU ms by app version and view so drift is visible.  State the budget for the device (for example 5 ms on the reference iPhone) and keep the headless number as a relative regression check.

#### P3. No interpolation between 60 Hz sim steps

**Severity Medium · Value 4/5 · Effort Medium**

- **Evidence.**  GameScene.update() runs whole fixed steps from an accumulator and draws the latest state.  No frame rate is set in the Phaser config, so drawing follows the display.
- **Why it matters.**  On a 60 Hz screen this is exact.  On a 90 Hz Android screen the pattern is one step, one step, no step, which shows as judder in a side-scroller.  On 120 Hz every other frame repeats.  This could not be checked on a device from here.
- **Recommendation.**  Keep the previous step's x, y and camera and draw at prev + (cur - prev) × acc / dt.  It is contained in draw() and does not touch the rules.  Needs a human look on a 90 Hz or 120 Hz device.

#### P4. The quality step-down only ever goes down

**Severity Medium · Value 3/5 · Effort Small · Done in 0.27.1**

- **Evidence.**  After a run where more than 30% of the time was in slow frames, finish() writes a lower zoom cap to localStorage.  view.ts reads it at boot.  Nothing raises it again and no setting shows it.
- **Why it matters.**  One bad run (a background download, a hot phone) permanently lowers sharpness on that device, and the player cannot tell or undo it.
- **Recommendation.**  Store the cap with the app version and a count; try one step up again after a few clean runs or on a new version.  Show it in settings.

#### P5. One 1.64 MB JavaScript bundle

**Severity Medium · Value 3/5 · Effort Medium**

- **Evidence.**  vite build produces a single chunk of 1,641 KB (465 KB gzipped) plus 20 asset files.  It includes all of Phaser, the intro cutscene engine, the tuning panel and the bots.  Rubik Spray Paint ships four unicode subsets in two formats.  On the iPhone, code is 479 ms of an 810 ms boot.
- **Why it matters.**  Download and parse of this chunk is the largest part of boot.  It matters most on a first visit over mobile data, and it grows with every city.
- **Recommendation.**  Load the cutscene, tuning panel and bot code with dynamic import.  Import only the latin subset of each font.  Consider a custom Phaser build later; measure before and after with the existing boot marks.

#### P6. The sim allocates every step

**Severity Low · Value 2/5 · Effort Small**

- **Evidence.**  advance() creates a new events array each step; level.near() builds a filtered array and is called twice per step; kickerAt(), joined() and groundY() scan the feature list linearly.
- **Why it matters.**  Small in practice: stages have 37 to 99 features and garbage collection was 3.3% of a bot-run profile.  It is the same per-frame allocation the view rules ban, and it sits in the hottest loop of both the game and the CI sim.
- **Recommendation.**  Reuse one events array, and keep a moving index into the sorted feature list instead of filtering.  Low priority.

### Delivery

#### D1. Runs from the testers' build never reach you

**Severity High · Value 5/5 · Effort Medium · Built in 0.27.1 · collector needs deploying**

- **Evidence.**  saveRun() posts to the absolute path /__run, which only the Vite dev server answers.  On GitHub Pages the request goes to the site root and fails, and the run is kept in that device's localStorage with a "tap to save this run to a file" note.  The absolute path also breaks the repo's relative-path rule.
- **Why it matters.**  The whole evidence loop (recordings, flags, device perf) works only for people on your Wi-Fi.  The stated reason for merging to main fast is to get builds to testers, and their data is the part that does not come back.
- **Recommendation.**  Stand up a small collector (a serverless function writing to object storage is enough), post to it from production builds, and tell testers the build records their inputs and device type.  Only post to /__run when import.meta.env.DEV is true.

#### D2. Nothing stands between a push to main and the testers

**Severity High · Value 4/5 · Effort Small · Done in 0.27.1**

- **Evidence.**  pages.yml runs npm run check and the build, then deploys, on every push to main.  The browser checks (qa, perf, review, shots) never run in CI.  There are no git tags, and the only rollback is another push.  Commits go to main directly by standing instruction.
- **Why it matters.**  The definition of done depends on each session remembering to run qa and perf by hand.  A visual or performance regression reaches testers with no automated check, and a known-good build cannot be restored by name.
- **Recommendation.**  Add qa, perf and review -- --all to the workflow (GitHub's Ubuntu runners have Chrome at the path the tools already default to).  Tag each version bump.  Keep the fast merge policy; this makes it safer rather than slower.

#### D3. Save data is prototype-grade

**Severity High · Value 4/5 · Effort Medium · Done in 0.30.0**

- **Evidence.**  The save is one localStorage blob (storage.ts).  Versioning is ad hoc: v: 2 for the XP curve, and a stageSet number that drops all stars and bests when it changes.  Only the stage field is validated on load.  The file lives in src/game and has no tests.
- **Why it matters.**  Fine while every player is a tester.  After launch, a stage-set bump erases progress, a malformed value can reach the menu, and iOS can evict web storage for a wrapped app.
- **Recommendation.**  Move load and migrate to a pure core module with a fixture per historic version and tests.  Put storage behind a small interface so the Capacitor build can use native preferences.  Decide a policy for stars when a stage changes (A2 mostly removes the need).

#### D4. No crash or error visibility

**Severity Medium · Value 3/5 · Effort Small**

- **Evidence.**  There is no window error or unhandledrejection handler.  main.ts awaits font loading at the top level with no catch or timeout.  WebGL context loss is not handled explicitly.
- **Why it matters.**  A tester whose game stops on the loading screen, or goes black after switching apps, has nothing to send and you have nothing to read.  These paths are untested, not known to be broken.
- **Recommendation.**  Add a global handler that shows a plain "something broke, tap to reload" sheet and, once D1 exists, posts the error with the app version.  Time-box the font wait and fall back.  Test background and resume on the iPhone.

#### D5. The debug surface ships to everyone

**Severity Medium · Value 3/5 · Effort Small**

- **Evidence.**  About 20 URL switches are read in 22 places across src (?bot, ?seed, ?t=, ?replay, ?fps, ?z, ?stage and more).  Nothing uses import.meta.env.DEV.  The tuning panel is on the menu in every build, and its overrides persist per device across releases.  Five window.__sk8* globals are always exposed.
- **Why it matters.**  Right for a tester build.  Before a store release it is a cheating and support surface, and a tester can stay on non-default rules for weeks without knowing (their recordings do carry the tuning, so it is detectable).
- **Recommendation.**  Read all URL switches in one flags.ts.  Add a build flag that strips them and the tuning panel for release.  Expire tuning overrides when the app version changes, or show a visible "custom tuning" mark in runs.

#### D6. The repository is public

**Severity Low · Value 2/5 · Effort Small**

- **Evidence.**  It cloned anonymously.  It includes docs/MONETIZATION.md, the story bible, the roadmap and the playtest log.
- **Why it matters.**  This may be intended (GitHub Pages on a free plan needs a public repo).  If it is not, the business and story documents are readable by anyone.
- **Recommendation.**  Decide deliberately.  If private is preferred, move the docs to a private repo or host the build elsewhere.

#### D7. Dependency upkeep

**Severity Low · Value 2/5 · Effort Small**

- **Evidence.**  npm audit reports 3 advisories (2 critical, 1 moderate) in the vitest toolchain (tinypool and the vitest mocker).  npm outdated shows Phaser 4.2.1 against 4.3.0, and vite, vitest and TypeScript each at least one major version behind.  The working tree carries an uncommitted package-lock.json change.
- **Why it matters.**  The advisories are in development tools, not in the shipped game.  The lockfile churn is noise in every session, and the guide already has a rule to work around it.
- **Recommendation.**  Pin the npm version with packageManager in package.json so the Mac and the cloud write the same lockfile.  Schedule one upgrade session; re-test the maxTextures: 1 workaround on the new Phaser.

#### D8. The dev server accepts run uploads from anyone on the network

**Severity Low · Value 1/5 · Effort Small**

- **Evidence.**  vite --host exposes POST /__run without authentication.  File names are sanitised and each body is capped at 5 MB; the number of files is not capped.
- **Why it matters.**  Low risk on a trusted network.  On shared Wi-Fi anyone could fill runs/.
- **Recommendation.**  Cap the file count, or require a token printed when the server starts.

### Code health

#### H1. npm run check takes 4 min 39 s

**Severity Medium · Value 4/5 · Effort Small · Done in 0.27.1**

- **Evidence.**  Measured on 2 cores: typecheck 5 s, vitest 39 s, bot sim 3 min 25 s, replay verify under 1 s.  The sim plays 200 seeded runs for each of four courses and six stages, four skaters and up to four bots.
- **Why it matters.**  This is the inner loop for every task and the gate before every deploy.  A slow gate gets run less, or its output goes unread.
- **Recommendation.**  Fan the sim out over worker threads (each run is independent).  Add check:fast with 20 seeds for local iteration and keep 200 in CI.  Print a summary and only the failing rows.

#### H2. No linter or formatter; very long lines

**Severity Medium · Value 3/5 · Effort Small · Done in 0.27.1**

- **Evidence.**  There is no ESLint or Prettier config.  512 lines in src/core and src/game exceed 160 characters; the longest is 486.  Many lines hold several statements.
- **Why it matters.**  Diffs and blame are hard to read, and two parallel changes to one long line always conflict.  Review, by you or by an agent, gets slower with every such line.
- **Recommendation.**  Adopt Prettier at about 140 columns and a small ESLint config (which also carries the import rules from A5).  Land it as one mechanical commit listed in .git-blame-ignore-revs.

#### H3. Tests cover the core only, in two very large files

**Severity Medium · Value 3/5 · Effort Medium**

- **Evidence.**  216 tests live in tests/sim.test.ts (77 KB) and tests/stages.test.ts (67 KB), with close to 490 exact-value assertions.  Nothing under src/game or src/cine is tested, including save loading, view.measure() and the input state machine.
- **Why it matters.**  The core is well protected.  The untested parts are the ones that differ per device and that hold player data.  The file size makes finding the test for a rule slow.
- **Recommendation.**  Split tests by rule area.  Extract the pure parts of storage, measure() and input into functions that take plain values and test those.

#### H4. The docs are load-bearing and only grow

**Severity Medium · Value 3/5 · Effort Small**

- **Evidence.**  CLAUDE.md is 24 KB, HANDOFF.md 35 KB, BACKLOG.md 38 KB, DECISIONS.md 29 KB and PLAYTEST.md 78 KB.  The guide tells every session to read the first two and a backlog card before starting.
- **Why it matters.**  Each session spends a growing share of its context on history.  The "where to change what" table restates code structure and will drift as files are split.
- **Recommendation.**  Archive closed backlog cards, old playtest sessions and superseded handoffs by version.  Keep CLAUDE.md to rules and commands, and let the table shrink as modules get clear names.

#### H5. TypeScript could catch more for almost nothing

**Severity Low · Value 2/5 · Effort Small**

- **Evidence.**  Enabling noImplicitOverride gives 4 errors, noUnusedParameters 2 and exactOptionalPropertyTypes 7.  noUncheckedIndexedAccess gives 1,032.  Nine window as unknown as casts set debug globals.
- **Why it matters.**  The first three are an hour of work for permanent checks.  The fourth is too noisy to adopt now.
- **Recommendation.**  Turn on the three cheap flags.  Declare the debug globals once in a global type.

#### H6. Repository hygiene

**Severity Low · Value 2/5 · Effort Small**

- **Evidence.**  146 commits and no tags.  Recent commits bundle several task IDs and up to 1,379 added lines, against the guide's one-ID-one-commit rule.  A stale worktree is marked prunable, old remote branches remain (claude-push-test, intro-review), and the Claude outputs folder is untracked but not ignored.
- **Why it matters.**  Bundled commits make a bisect or a revert of one rule change impractical, which is the property PLAYTEST.md relies on.
- **Recommendation.**  Prune the worktree and branches, ignore Claude outputs, tag versions, and hold rule changes to one ID per commit even when the view work is bundled.

## Scope and method

Read in full: core/sim.ts, core/config.ts, core/rng.ts, core/progression.ts, game/main.ts, game/backdrop.ts, game/recording.ts, game/storage.ts, game/tuning.ts, vite.config.ts, the CI workflow.  Read in part: core/level.ts (structure, Level class, queries), core/replay.ts, core/stage.ts, game/GameScene.ts (update, draw, finish), game/textures.ts, game/view.ts, game/input.ts, tools/sim.ts.  Skimmed only: the art painters, cine/, core/bot.ts, core/review.ts, the two test files.  Measured in a clean Linux clone (2 cores): npm run check, vite build, a CPU profile of the bot sim, npm audit, tsc with stricter flags.  Device numbers come from the 25 recordings in runs/ that carry perf data.  The game was not played and nothing was changed.
