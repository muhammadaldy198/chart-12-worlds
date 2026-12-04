# Chart 12 Worlds

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/muhammadaldy198/chart-12-worlds/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/muhammadaldy198/chart-12-worlds/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A complete space exploration game for the make.fun bounty
[Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200).
It plays offline in a desktop browser from the static files in `game/` — no
network request, no library, original art, names and synthesized sound.

![Charting the ringed giant](screenshots/1-chart.jpg)

## The voyage

You fly the survey ship *SS Cartographer* across one hand-placed star system.
Twelve distinct worlds — a verdant homeworld, a volcanic forge, an ocean
world, an ice world, a ringed giant, a crystal world, a dead archive world
and the aurora rim world among them — wait to be charted and sampled. Sample
all twelve and bring the chart home to Haven Dock to win. Run out of hull,
oxygen or fuel and the voyage is lost.

- **Fly with thrust and drift** — W thrusts, A/D turn, S brakes; gravity near
  a world bends your course, and the velocity vector shows your drift.
- **Scan** — hold F inside scan range; the ring closes, the world is charted,
  and the discovery log records what was found.
- **Land and sample** — slow down, press E, then collect the sample and
  harvest the local resource on the surface. Hazards can scour the hull.
- **Manage the route** — fuel, oxygen and hull make every leg a decision.
  Outer worlds pay more data and credits; comet ice, a stranded skiff and a
  derelict ark reward detours.
- **Dock and refit** — three stations refuel, refill oxygen, repair and fit
  permanent upgrades: long tank, deep scanner, plated hull, ion engine.
- **Missions** — a six-mission chain pays credits and points the way east.
- **Star chart** — the minimap tracks charted worlds, samples, stations and
  sites; click it (or press Tab) to set a course, N for nav assist.
- Solar flares, asteroid belts, pause, help, restart, mute, best score,
  keyboard, mouse and on-screen touch pads.

## Controls

| Key | Action |
| --- | --- |
| W / ↑ | Thrust |
| A D / ← → | Turn |
| S / ↓ | Brake |
| Hold F | Scan a world or site |
| E | Land on a world · dock at a station |
| 1–7 | Surface and dock choices |
| Tab | Cycle course target |
| N | Nav assist |
| P / Esc | Pause |
| H | Help |
| M | Mute |
| R | Restart |

## Run it

```sh
node serve.ts          # serves game/ on http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes the hand-in dossier
```

## Layout

- `game/index.html` — the page; loads `game/src/main.js`
- `game/src/config.js` — tuning, palette, the twelve worlds, stations, missions
- `game/src/world.js` — simulation: physics, scanning, landing, docking, hazards
- `game/src/render.js` — the star system, ship, HUD, star chart and log
- `game/src/input.js` — keyboard, mouse and touch
- `game/src/audio.js` — synthesized WebAudio sound, no audio files
- `game/src/shots.js` — the staged screenshot scenes (`?shot=start|surface|dock|end`)
- `main.ts` — copies `game/` and `screenshots/` out and writes `dossier.json`
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged
- `screenshots/` — four real renders of the game

## License

MIT — see [LICENSE](LICENSE).
