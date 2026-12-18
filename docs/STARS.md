# Stage stars — options to try

Drafted 2026-12-18 on his ask ("draft up a list of potential star options so we can try a few things out"). Nothing here is
built. The stars today, where they live in the code, what the recordings say about them, a list of candidates, and three
sets that could go on trial behind a switch.

> **2026-12-18: he picked T1, "Ladder", and it is built (0.38.0, T-27f, switch `starSet`).** "I like the concept of 'no restarts' and
> flawless being an extra crown." The stars are now no restarts · five pick-ups · the score, with a crown for a run without a
> slam. Stars already earned moved to their goal's new place and a flawless run already made kept its crown (save v4). What
> follows is the draft as he read it; "Today" below describes the stars before that day.

## Today

| Star | Asks | Earned (37 stage runs to 2026-12-18, S18) |
|---|---|---|
| 1 | No bails: a flawless run (his pick, 2026-12-11) | **2 of 37 (5%)** |
| 2 | Beat the stage's score (the climbing bot's median × 1.25) | 0–69% by stage; about half overall |
| 3 | Collect 5 pick-ups | 33–100% by stage; about three in four |

Two things stand out. The first star is the rarest by far, so most runs end with star 1 dark and stars 2 and 3 lit, which
reads backwards. And all three are the same on every stage, so a stage has nothing of its own to chase.
Most of those 37 runs are his own; the casual numbers (his daughter's iPad: 0.54× the score targets, 4.3 bails a run) say
a regular player earns star 3 and little else. He is holding the score targets until there is more tester data.

Where it lives: `stageStars` and `goalLabels` in `src/core/stage.ts` (pure, tested), read by the results sheet, the title
card and the skater's screen. A save keeps which stars were got per stage (`got: [bool, bool, bool]`), by position.

## Candidates

"Has it" says whether the run already counts what the star needs (`StageResult` in `core/stage.ts`, or the sim's state).
"Casual" is a guess at how a regular player fares: easy, fair or hard.

### Staying on your feet

| # | Star | Asks | Has it | Casual | Note |
|---|---|---|---|---|---|
| A1 | Flawless | No bails | yes | hard | Today's star 1. Better as a top prize than as the first star |
| A2 | Clean run | 3 bails or fewer | yes | fair | The gentle form of A1; the number could differ by stage (2 / 3 / 4) |
| A3 | No restarts | Never out of lives | yes (`continues`) | fair | Was the third star on the first stage set |
| A4 | Life to spare | Cross the line with a life left | yes | fair | Reads at a glance on the HUD's wheels |
| A5 | Checkpoint streak | No bail between two checkpoints, anywhere | needs a counter | easy–fair | A flawless *stretch*: reachable, and teaches A1 |

### Score

| # | Star | Asks | Has it | Casual | Note |
|---|---|---|---|---|---|
| B1 | Score | Beat the target | yes | fair–hard | Today's star 2 |
| B2 | Big combo | Bank one combo worth N | yes (`bestCombo`) | fair | One good line, not a whole good run |
| B3 | Multiplier | Reach ×5 in a combo | yes (`bestMult`) | fair | Rewards variety, which 0.27.0's scoring is built on |
| B4 | Trick list | Land N different tricks in the run | needs a counter | easy | Median today is 9 different; unlocks grow it per skater |
| B5 | Bronze / silver / gold | Three scores, three stars | yes | all three | The classic. Simple, but then stars are only about score |

### Collecting

| # | Star | Asks | Has it | Casual | Note |
|---|---|---|---|---|---|
| C1 | Pick-ups | Collect 5 | yes | easy | Today's star 3 |
| C2 | All pick-ups | Every one on the stage | yes | hard | Was star 3 on 0.26.0; both hardest lives went uncollected |
| C3 | S · K · 8 | Three letters hidden on the stage's best lines | new pick-up kind | fair | A reason to learn each stage's lines; needs the letters placed by hand |
| C4 | The golden one | One pick-up on the stage's stretch line | new pick-up kind | hard | The `sk8-rail-lines` skill already names stretch goals |

### Lines and places

| # | Star | Asks | Has it | Casual | Note |
|---|---|---|---|---|---|
| D1 | Top floor | Grind a third-floor rail | needs a flag | fair–hard | New York's twist (height) |
| D2 | Long grind | Stay on one rail for 4 s | needs the longest kept | fair | Sydney's twist; balance is the skill |
| D3 | Rail to rail | Go rail to rail without touching the street, N times | needs a counter | fair | The game's "line" idea as a goal |
| D4 | The signature line | Ride one named line start to end | needs authored lines (T-27) | hard | The best version of a stage's own star, and the most work |
| D5 | Downhill combo | Hold a combo across a whole hill | needs a flag | fair | Austin's twist (flow) |

### Style

| # | Star | Asks | Has it | Casual | Note |
|---|---|---|---|---|---|
| E1 | Hold it | Hold a grab for 1 s | yes (`held`) | easy | He holds 0.25 s on average: a star would teach it |
| E2 | Fakie | Land 3 tricks fakie | needs a counter | fair | Teaches the left button |
| E3 | Switch-ups | Two switch-ups in one grind | needs a counter | fair | Risky on purpose |
| E4 | Beat the clock | Finish under a par time | yes (`seconds`) | fair | Rewards pushing and not slamming; fights with score |

## Shapes the three stars could take

1. **A ladder (easy → hard).** Star 1 is the one most players get, star 3 the one few do. Today's set is the wrong way
   round for this; any set below fixes it.
2. **Finish · score · the stage's own.** Two stars the same everywhere, one written for the stage (D1 in New York, D5 in
   Austin, D2 in Sydney). Gives every stage something to chase and every city its twist.
3. **Any three of five.** Five goals on the card, a star for each of the first three you tick in a run. Forgiving, and
   every player finds their own way to three; the card needs room for five lines.
4. **Flawless as a crown, not a star.** Keep his flawless run, as a mark beside the three stars (a crown on the stage's
   ticket) so it stays the bragging right without blocking star 1.

## Three sets to try

| Set | Star 1 | Star 2 | Star 3 | Extra | What it tests |
|---|---|---|---|---|---|
| **T1 "Ladder"** | A3 no restarts | C1 five pick-ups | B1 score | Crown for A1 flawless | Whether an easy first star and a crown feel better than today. Needs nothing new counted |
| **T2 "The stage's own"** | A2 clean run (3 bails) | B3 reach ×5 | One per stage: D1 / D2 / D5 | Crown for A1 | Whether a goal written for the stage makes stages feel different |
| **T3 "Any three of five"** | — | — | — | A3 · B1 · C1 · B3 · E1, a star for each of three | Whether choice beats a fixed list for casual players |

My pick to try first is T1: it is a morning's work, moves no stage and answers the biggest question (is flawless the wrong
first star?) with the data already coming in. T2 is the one with the most to gain and wants the per-stage goals chosen
with him.

## What a trial takes

- A switch `starSet` in `core/config.ts` (`TRIAL_OFF` = today's), read by `stageStars` and `goalLabels`; tests for each set.
  Scoring switches do not change a run's path, so **every recording so far can be re-scored under a new set** with
  `npm run stagestats` before anyone plays it: T1's earn rates can be read off the 37 runs the day it is written.
- Counters the candidates marked "needs" would add to the sim's state: view-free, a line each, tested.
- Saves keep stars by position. A new set has to say what happens to stars already got: dropped (as on 0.26.0), kept as
  they stand, or mapped. A crown is a fourth flag on the stage's entry (`migrateSave`, a new `v`).
- The results sheet, the title card and the skater's screen read the labels from `goalLabels`: three stars need no layout
  change; a crown or five goals do.

## For him

1. Is flawless the first star, a crown, or the last star?
2. One of T1 / T2 / T3 to put on trial, or a mix from the lists?
3. Should the score star wait for tester data in any case (his call of 2026-12-15 stands until he says)?
