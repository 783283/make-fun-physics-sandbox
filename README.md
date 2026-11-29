# Tumbleworks — a physics sandbox

[![Competition](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/783283/make-fun-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/783283/make-fun-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

Entry for the make.fun bounty **Make the best physics sandbox game**
([bounty page](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)).

- **Prize:** $100 in USDC, shared by the 50 best entries (judge win rate over pairwise comparisons)
- **Deadline:** 2026-11-30 11:00 CST (2026-11-30T03:00:00Z)
- **Status (2026-11-29 ~12:30 CST):** game code complete; **4 real-render
  screenshots taken and verified by eye, interactive play verified in-browser
  (CDP checks, 23/23), dossier builds twice byte-identical, nothing submitted yet.**
  See "Verification status" below.

## The game

A 2D physics sandbox. Build towers, bridges and cars from beams, blocks, balls
and motor wheels, then watch gravity pull them down: towers stand, sag and
topple, beams snap under a hard hit, bridges sag under a load, cars drive.

- **Tools (toolbar, or keys 1–7):** Beam — drag between two points, snapping to
  joints (start on the ground for a bolted anchor); Block — click to drop a
  rigid block; Ball — click to drop a bouncy ball; Wheel — click to drop a
  motor wheel, driven with **← →** or **A D**; Rope — drag between two points,
  ropes only pull, never push; Grab — drag any part while the world runs;
  Erase — click or drag over parts to remove them.
- **Actions:** Tower (T) builds a braced demo tower, Car (V) a demo car,
  Gravity (G) flips gravity, Clear (C) empties the yard, Space/P pauses.
- **Physics:** a self-contained verlet engine (points, sticks, circles) with
  mass-weighted constraints, ground/wall/beam collision, and beams that snap
  (tension or buckling) when their load passes a strain limit, with debris
  particles and a snap sound. No libraries, no network.
- **Scoreboard:** parts built, beams snapped, and best tower height, kept in
  the browser between visits.
- **Sound:** place thocks, beam snaps and bounces synthesized with WebAudio.
  No audio files. Mute with M.
- **No network, no libraries:** vanilla JS + Canvas 2D, no engine, no
  framework, no assets, no fonts. The only vendored file is the kit's own
  dossier library (`vendor/makefun-game.ts`).

## How to open it

Open `game/index.html` in desktop Chrome (double-click, or serve the
`game/` folder with any static server, e.g. `node serve.ts` then
http://localhost:8080). No install, no network.

## Verification status

- `node --check` passes for all `game/src/*.js` files.
- 4 real-render screenshots verified by eye (each ≤ 256 KiB, 1280×720):
  `screenshots/1-start.jpg` (title over a standing tower),
  `2-play.jpg` (tower standing, car driving, toolbar),
  `3-collapse.jpg` (tower mid-collapse, 28 beams snapped, debris),
  `4-result.jpg` (suspension bridge holding a block and ball, car parked).
- Interactive play verified live over CDP with the stock Playwright Chromium
  (23/23 checks): page loads with zero console/page errors and zero external
  network requests; toolbar clicks select tools; a beam drag creates a beam;
  a block click drops a block; a dropped ball falls under gravity; a motor
  wheel drives right on ArrowRight (x 300 → ~700); G flips gravity both ways;
  a demo tower stands on its own for 5 s with zero snapped beams; wrecking
  balls plus a shove snap beams (4–10 snapped); best height is recorded.
- Headless Node harness (`test/node-harness.mjs`) replays the demo scenes
  without a browser: tower, bridge, slim tower and car all settle with no
  spontaneous breaks across seeds.
- `main.ts` run twice produces byte-identical `dossier.json`.

## Files

- `main.ts` — hand-in program: copies `game/` + `screenshots/` to `/output`
  and writes `/output/dossier.json` via `vendor/makefun-game.ts`.
- `game/` — the game: `index.html`, `favicon.svg`, `src/` (10 JS files:
  config, random, physics, world, input, render, audio, shots, main).
- `screenshots/` — the 4 screenshots above.
- `shots.json` — the `?shot=` scenes the screenshots were taken from.
- `serve.ts` — tiny static server for local play-testing.
- `test/drive.mjs` — the CDP verification driver (23 checks, screenshots).
- `test/node-harness.mjs` — headless scene replay without a browser.
