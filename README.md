# Sunset Cove Kart GP

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/sura19/kart-entry/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/sura19/kart-entry/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

A complete, original kart racer that plays offline in a desktop browser.
Eight karts, three laps around the Sunset Cove circuit, item boxes, drifting
with mini-turbo, boost pads, a dirt shortcut across the S-bend, and a results
standings screen at the finish. All names, art and sounds are original and
drawn/generated in code — no assets, no network requests, no build step.

## How to play

Serve the `game/` folder with any static file server (or open it through one)
and press **ENTER** or click **START RACE**.

| Control | Action |
|---|---|
| `W` / `↑` | Accelerate |
| `S` / `↓` | Brake / reverse |
| `A` `D` / `←` `→` | Steer |
| `SPACE` / `SHIFT` (hold, while steering) | Drift — release for mini-turbo |
| `E` / `F` or **USE ITEM** button | Use the item in your slot |
| `P` / `ESC` | Pause |
| `R` | Restart the race |
| `M` | Mute |

## Features

- **Real race structure** — starting grid, 3-2-1-GO countdown, lap counter,
  live position (1/8–8/8), race timer, finish detection and a full
  8-kart standings screen.
- **Seven AI rivals** with their own racing lines, corner braking,
  rubber-banding and item use.
- **Four comeback items** from item boxes (better draws when you're behind):
  Chili Boost, homing Coconut Cannon (spins a rival exactly once),
  Oil Slick trap, and Bubble Shield that eats one hit.
- **Track craft** — red/white kerbs, grass slowdown, tyre-wall barriers,
  cyan boost pads on the apexes, and a signed dirt **SHORTCUT** cutting the
  S-bend: shorter, bumpier, slower per metre.
- **Feel** — drift sparks that change colour as the mini-turbo charges,
  boost flames, spin-out twirls with stars, kart-vs-kart jostling,
  confetti at the finish, WebAudio bleeps (no audio files).
- **Readable HUD** — huge lap/position panels, minimap with coloured kart
  dots, speedometer, drift-charge meter and a big item slot.

## Source layout

One clear job per file under `game/src/`:

- `track.js` — circuit spline, surfaces, shortcut, boost pads
- `karts.js` — the eight racers and the starting grid
- `physics.js` — grip, drift/mini-turbo, boost, spin-outs, laps
- `ai-racers.js` — rival steering, braking and item use
- `items.js` — item boxes, projectiles, traps, shields
- `race-state.js` — phases, countdown, rankings, finish, demo staging
- `render.js` — pre-rendered circuit, karts, effects
- `hud.js` — lap/position/minimap/item slot/panels
- `input.js` — keyboard + mouse controls
- `audio.js` — WebAudio sound effects
- `main.js` — boot and game loop

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to the output directory and writes `dossier.json` via the vendored
`vendor/makefun-game.ts`. Run locally with
`MAKEFUN_OUTPUT_DIR=out node main.ts`.

MIT licensed — see `LICENSE`.
