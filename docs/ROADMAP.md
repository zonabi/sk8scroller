# Roadmap

Each milestone ends with something you can hand to a friend. Task cards are in BACKLOG.md.

| | Milestone | Outcome | Cards |
|---|---|---|---|
| ✅ | **M0 Prototype (v0.1)** | Core loop playable in a browser: run, jump, grind, balance, switch-ups, air tricks, combos, bails, XP, 4 skaters. Placeholder art. | — |
| ◐ | **M1 Feel** | It's fun for 10 minutes on a phone. Done: sound, run recording, tuning panel, forgiving balance and inputs (P-01…P-04, P-07), push (P-05), fakie (P-06), turn mid-jump (P-12), touch button pads that mirror the keyboard (P-13, P-14), harder rails with no mashing or hop-reset exploits (P-15…P-18), drop off a rail (P-17), progression pacing (P-11), how-to-play card, playable tutorial, pause and settings. First phone sessions played 2026-11-20/21. Left: his verdict on the trial items (P-07, P-11, P-13, P-14, P-18, tutorial); mid-trick slams and ignored trick presses still uninvestigated; manuals and landing quality on hold at his request. | T-01, T-03, T-06, P-09, P-10 |
| ◐ | **M2 Look** | 16-bit art generated in code, graffiti UI, loading screen, 3D spin turnaround, fakie sprite set — all approved on Mac. Added: depth on stacked decks, fence and shopfront looks. Left: animation depth, hand-drawn sheets if wanted. | T-07, T-08, T-10b |
| ▢ | **M3 On the phone** | Capacitor iOS build on TestFlight with haptics, tilt verified, safe areas. On hold at his request until the web build settles. Phone measured 2026-12-04: 60 fps, audio starts. | T-11 … T-13 |
| ◐ | **M4 Depth** | Special meter, loadouts, tagging, terrain, cities and stages. Done: STACKS, rails above rails (T-16a–f); **the first finite stage** with checkpoints, lives and stars (T-23); **slopes** on a test course (T-24); **a camera that climbs, with parallax** (T-25); **apartment blocks with fire escapes**, three decks high (T-29); a climbing bot and a glitch hunt as standing checks (T-29a, T-28). Decided by him 2026-12-04: stages are finite, lives everywhere with checkpoints, several tracks to ride (1–3 levels early, 4–5 later). Left: taller backdrop for higher cameras, more ground heights, stairs / plazas / gaps (`TERRAIN.md`), pickups (T-26), authored lines (T-27), and the cities themselves (`CITIES.md`: 5 cities × 3 stages). | T-14 … T-18, T-26, T-27 |
| ▢ | **M5 Retention** | Daily seed + leaderboard, missions, cosmetics, music. | T-19 … T-22 |
| ▢ | **M6 Launch** | Store page, trailer, analytics, crash reporting, Android. | later |

Updated 2026-12-07 at version 0.15.0. The testers' build is https://zonabi.github.io/sk8scroller/ (deploys on every push to `main`).

Current state and what to do next: `docs/HANDOFF.md`.
