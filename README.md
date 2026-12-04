# space-game-20261204

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Efendiiii/space-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Efendiiii/space-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

STARWARD — a complete 2D space exploration game. Fly the survey ship SS Venture
across the Virellan Reach: survey 6 planets, mine 40 ore from asteroid fields,
manage fuel and hull, dodge solar flares and gravity wells, and dock back at
Haven Station to complete the mission. Keyboard + mouse controls, synthesized
WebAudio sound, no network — runs in any desktop browser.

## How to play

- **Win:** survey all 6 planets (fly into a planet's scan ring, hold **E** until
  100%), mine **40 ore** (gently bump ore asteroids, +4 each, or take survey
  bonuses), then dock at Haven Station at speed under 90.
- **Lose:** run out of fuel and drift away from Haven, or smash into a planet
  at speed until hull hits 0%.
- **Controls:** W / ↑ thrust · A / D or ← / → steer · S / ↓ brake · E scan ·
  click a planet to fly there (autopilot) · click empty space for a waypoint ·
  P pause · M mute · Enter start / restart.
- **Depth:** fuel is life — thrust burns it, refuel by docking at Haven or
  derelict tankers (+30, one use each). Each survey changes what comes next:
  Virella +10 ore, Kethra marks the next planet, Nyxara +25 fuel from ice,
  Brumal +15 ore, Ossuary reveals a new ore field, Thalos triggers a solar
  flare (thrust costs double for 30 s). Planet gravity pulls ships that fly
  too close — fast, but risky.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser — or open `game/index.html`
directly, no server or build step needed. All logic lives in `game/src/`
(vanilla JS + canvas, no libraries, no network).

## Entrypoint

`main.ts` (harness program/v1) copies `game/` and `screenshots/` into the
grader's output directory and writes `dossier.json` with the vendored make.fun
library in `vendor/`. Local run:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Verification

Played to completion in a real browser (Playwright Chromium, real keyboard +
mouse input): 6/6 surveys, 45/40 ore, docked at Haven, MISSION COMPLETE screen,
0 console errors, 0 page errors. Screenshots in `screenshots/` are renders of
the real game (`?shot=…&seed=7`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=4fxfm1jz&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
