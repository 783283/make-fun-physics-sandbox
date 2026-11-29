# Tumbleworks: dossier

## What it is

An original 2D physics sandbox in a desktop browser, from static files, with no
network request. Build towers, bridges and cars from beams, blocks, balls and
motor wheels, then watch gravity work: towers stand, sag and topple, beams snap
under a hard hit, bridges sag under a load, cars drive. There is no fail state
and no timer — the yard is yours, and the scoreboard counts parts built, beams
snapped and the best tower height.

## Controls

- **Toolbar (or keys 1–7)** — Beam, Block, Ball, Wheel, Rope, Grab, Erase
- **Beam / Rope** — drag from one point to another; beams snap to nearby joints,
  or start on the ground for a bolted anchor; ropes only pull, never push
- **Block / Ball / Wheel** — click to drop one; wheels are motorised
- **← → or A D** — drive motor wheels
- **Grab** — drag any part while the world runs
- **Erase** — click or drag over parts to remove them
- **T tower · V car · G flip gravity · C clear · Space/P pause · M mute · R reset**

## The sandbox

- **Physics:** a self-contained verlet engine — points, sticks and circles, with
  mass-weighted constraints, ground, wall and beam collision, and beams that
  snap in tension or buckle in compression when their load passes a strain
  limit. A wrecking ball is eight times the mass of a normal part, so it hits
  like one. Snapped beams burst into debris particles.
- **Structures:** demo builders make a braced tower (every cell triangulated,
  so it stands straight instead of folding), a slim tower with fragile braces
  that comes down in pieces, a beam car on two motor wheels, and a suspension
  bridge of beams hung from ropes that sags under a block and ball.
- **Look:** a sky gradient with sun, clouds and hills over a grassy yard, flat
  colours, distinct part colours, joint dots and bolted anchors.
- **Sound:** place thocks, beam snaps and bounces synthesized with WebAudio.
  No audio files.

## Structure

The game's own source is split into files with one clear job each:

- `src/config.js` — every constant (field, gravity, caps, palette)
- `src/random.js` — seeded random, so the screenshot scenes repeat
- `src/physics.js` — the verlet engine: points, sticks, circles, collisions,
  break detection (worst stretch per step, tension and buckling)
- `src/world.js` — the tools, the demo builders, the scoreboard, the drag state
- `src/input.js` — keyboard and pointer input, tool keys and one-shot actions
- `src/render.js` — drawing only: sky, ground, parts, toolbar, HUD, panels
- `src/audio.js` — synthesized sound effects
- `src/shots.js` — the four screenshot scenes, staged with the real rules
- `src/main.js` — boot and the one loop: title, play and paused screens
