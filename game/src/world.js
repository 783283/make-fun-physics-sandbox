// The sandbox itself: what the tools build, the demo structures, and the scoreboard.
// The world owns the physics engine plus the things a sandbox counts — parts built,
// beams snapped, the tallest point anything reached — and the drag state for the
// beam/rope/grab tools. It has no drawing and no browser in it.

import { BALL, BEAM, BLOCK, CAPS, ERASE_RADIUS, FIELD, GRAB_RADIUS, PALETTE, ROPE, STEP, WHEEL } from './config.js';
import { createPhysics, EVENT_BOUNCE, EVENT_BREAK } from './physics.js';

export const TOOL_BEAM = 'beam';
export const TOOL_BLOCK = 'block';
export const TOOL_BALL = 'ball';
export const TOOL_WHEEL = 'wheel';
export const TOOL_ROPE = 'rope';
export const TOOL_GRAB = 'grab';
export const TOOL_ERASE = 'erase';

export const TOOLS = [TOOL_BEAM, TOOL_BLOCK, TOOL_BALL, TOOL_WHEEL, TOOL_ROPE, TOOL_GRAB, TOOL_ERASE];

export const EVENT_BUILT = 16;

function dist(x0, y0, x1, y1) {
  return Math.hypot(x1 - x0, y1 - y0);
}

export function createWorld(random) {
  const physics = createPhysics();
  const broken = [];
  const state = {
    physics,
    tool: TOOL_BEAM,
    built: 0,
    brokenCount: 0,
    bounces: 0,
    bestHeight: 0,
    time: 0,
    drive: 0,
    // The drag in progress: { kind, startPoint, startX, startY, grabbed, moved }.
    drag: null,
    // The beam preview end while dragging, in field coordinates.
    preview: null,
    // Filled blocks: { pts: [p0..p3], color } — the renderer paints these as quads.
    blocks: [],
    // The sticks that snapped on the last step, for the HUD and for debugging.
    lastBroken: [],
  };

  function reset() {
    physics.clear();
    state.blocks.length = 0;
    state.built = 0;
    state.brokenCount = 0;
    state.bounces = 0;
    state.bestHeight = 0;
    state.time = 0;
    state.drive = 0;
    state.drag = null;
    state.preview = null;
  }

  /** The nearest free point to (x, y) within `radius`, or null. */
  function nearestPoint(x, y, radius) {
    let best = null;
    let bestD = radius;
    const pts = physics.points;
    for (let i = 0; i < pts.length; i += 1) {
      const d = dist(x, y, pts[i].x, pts[i].y);
      if (d < bestD) {
        bestD = d;
        best = pts[i];
      }
    }
    return best;
  }

  /** The nearest stick to (x, y) within `radius`, or null. */
  function nearestStick(x, y, radius) {
    let best = null;
    let bestD = radius;
    const sticks = physics.sticks;
    for (let i = 0; i < sticks.length; i += 1) {
      const s = sticks[i];
      const mx = (s.a.x + s.b.x) / 2;
      const my = (s.a.y + s.b.y) / 2;
      const d = dist(x, y, mx, my);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  /** A point on the ground becomes a pinned anchor (a bolt); elsewhere a free joint. */
  function anchorPoint(x, y) {
    const pinned = y >= FIELD.groundY - 14;
    const p = physics.addPoint(x, Math.min(y, FIELD.groundY - 4), pinned, 4);
    return p;
  }

  function placeBeam(x0, y0, x1, y1) {
    if (dist(x0, y0, x1, y1) < 18) return false;
    let a = nearestPoint(x0, y0, BEAM.snapRadius);
    if (!a) a = anchorPoint(x0, y0);
    let b = nearestPoint(x1, y1, BEAM.snapRadius);
    if (!b) b = anchorPoint(x1, y1);
    if (!a || !b) return false;
    const s = physics.addStick(a, b, 'beam');
    if (!s) return false;
    state.built += 1;
    return true;
  }

  function placeRope(x0, y0, x1, y1) {
    if (dist(x0, y0, x1, y1) < 18) return false;
    let a = nearestPoint(x0, y0, ROPE.snapRadius);
    if (!a) a = anchorPoint(x0, y0);
    let b = nearestPoint(x1, y1, ROPE.snapRadius);
    if (!b) b = anchorPoint(x1, y1);
    if (!a || !b) return false;
    const s = physics.addStick(a, b, 'rope');
    if (!s) return false;
    state.built += 1;
    return true;
  }

  function placeBlock(x, y) {
    const half = BLOCK.size / 2;
    const color = PALETTE.blockColors[Math.floor(random() * PALETTE.blockColors.length)];
    const pts = [
      physics.addPoint(x - half, y - half, false, BLOCK.pointRadius),
      physics.addPoint(x + half, y - half, false, BLOCK.pointRadius),
      physics.addPoint(x + half, y + half, false, BLOCK.pointRadius),
      physics.addPoint(x - half, y + half, false, BLOCK.pointRadius),
    ];
    if (pts.includes(null)) return null;
    const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];
    for (const [i, j] of edges) physics.addStick(pts[i], pts[j], 'beam');
    // Remember the block's colour on its corner points so the renderer can paint it.
    for (const p of pts) p.blockColor = color;
    state.blocks.push({ pts, color });
    state.built += 1;
    return pts;
  }

  function placeBall(x, y) {
    const r = BALL.minRadius + random() * (BALL.maxRadius - BALL.minRadius);
    const p = physics.addPoint(x, y, false, BALL.pointRadius);
    if (!p) return false;
    const c = physics.addCircle(p, r, { bounce: BALL.bounce });
    if (!c) return false;
    p.ballColor = PALETTE.ball;
    state.built += 1;
    return true;
  }

  function placeWheel(x, y) {
    const p = physics.addPoint(x, y, false, WHEEL.pointRadius);
    if (!p) return false;
    const c = physics.addCircle(p, WHEEL.radius, { motor: true, bounce: WHEEL.bounce });
    if (!c) return false;
    p.wheel = true;
    state.built += 1;
    return true;
  }

  function eraseAt(x, y) {
    let removed = false;
    const pts = physics.points;
    for (let i = pts.length - 1; i >= 0; i -= 1) {
      if (dist(x, y, pts[i].x, pts[i].y) < ERASE_RADIUS) {
        physics.removePoint(pts[i]);
        removed = true;
      }
    }
    const sticks = physics.sticks;
    for (let i = sticks.length - 1; i >= 0; i -= 1) {
      const s = sticks[i];
      const mx = (s.a.x + s.b.x) / 2;
      const my = (s.a.y + s.b.y) / 2;
      if (dist(x, y, mx, my) < ERASE_RADIUS) {
        physics.removeStick(s);
        removed = true;
      }
    }
    return removed;
  }

  // ---- pointer tools: press / move / release in field coordinates ----

  function press(x, y) {
    const tool = state.tool;
    if (tool === TOOL_BEAM || tool === TOOL_ROPE) {
      state.drag = { kind: tool, startX: x, startY: y, moved: false };
      state.preview = { x1: x, y1: y };
      return false;
    }
    if (tool === TOOL_BLOCK) return placeBlock(x, y);
    if (tool === TOOL_BALL) return placeBall(x, y);
    if (tool === TOOL_WHEEL) return placeWheel(x, y);
    if (tool === TOOL_ERASE) return eraseAt(x, y);
    if (tool === TOOL_GRAB) {
      const p = nearestPoint(x, y, GRAB_RADIUS);
      if (p && !p.pinned) {
        state.drag = { kind: 'grab', grabbed: p, moved: false };
        return true;
      }
      return false;
    }
    return false;
  }

  function move(x, y) {
    const drag = state.drag;
    if (!drag) return;
    if (drag.kind === 'beam' || drag.kind === 'rope') {
      state.preview = { x1: x, y1: y };
      if (dist(drag.startX, drag.startY, x, y) > 10) drag.moved = true;
    } else if (drag.kind === 'grab' && drag.grabbed) {
      drag.grabbed.x = x;
      drag.grabbed.y = y;
      drag.grabbed.px = x;
      drag.grabbed.py = y;
      drag.moved = true;
    } else if (state.tool === TOOL_ERASE) {
      eraseAt(x, y);
    }
  }

  function release(x, y) {
    const drag = state.drag;
    state.drag = null;
    state.preview = null;
    if (!drag) return false;
    if ((drag.kind === 'beam' || drag.kind === 'rope') && drag.moved) {
      const ok = drag.kind === 'beam'
        ? placeBeam(drag.startX, drag.startY, x, y)
        : placeRope(drag.startX, drag.startY, x, y);
      return ok;
    }
    return false;
  }

  // ---- demo builders: scripted structures, used by the title screen and the shots ----

  /** A tower of stacked blocks braced with beams, centred on `cx`. */
  function buildTower(cx) {
    const baseY = FIELD.groundY - BLOCK.size / 2;
    const rows = 4;
    const placed = [];
    for (let row = 0; row < rows; row += 1) {
      const y = baseY - row * BLOCK.size;
      const count = row === 0 ? 3 : row === 1 ? 3 : row === 2 ? 2 : 1;
      const span = (count - 1) * (BLOCK.size + 4);
      const rowBlocks = [];
      for (let i = 0; i < count; i += 1) {
        const x = cx - span / 2 + i * (BLOCK.size + 4);
        const pts = placeBlock(x, y - random() * 2);
        if (pts) rowBlocks.push({ pts, x });
      }
      placed.push(rowBlocks);
    }
    // Brace the tower into one structure: beam each block to its neighbours, so the
    // tower stands as a frame and snaps apart under a real impact instead of just
    // scattering loose blocks. Every cell is triangulated — two vertical struts plus
    // a crossing pair of diagonals between rows, one diagonal between blocks in a
    // row — because a rectangle of beams folds flat (the engine has no block-to-block
    // collision), while a triangle cannot fold without stretching a beam.
    for (let row = 0; row < placed.length; row += 1) {
      const rowBlocks = placed[row];
      for (let i = 0; i + 1 < rowBlocks.length; i += 1) {
        const a = rowBlocks[i].pts;
        const b = rowBlocks[i + 1].pts;
        physics.addStick(a[1], b[0], 'beam');
        physics.addStick(a[2], b[3], 'beam');
        physics.addStick(a[1], b[3], 'beam');
      }
      if (row + 1 < placed.length) {
        for (const upper of placed[row + 1]) {
          let below = null;
          let bestD = Infinity;
          for (const cand of placed[row]) {
            const d = Math.abs(cand.x - upper.x);
            if (d < bestD) {
              bestD = d;
              below = cand;
            }
          }
          if (below) {
            // Vertical struts from the upper block's bottom corners down to the lower
            // block's bottom corners, plus the crossing diagonals that stop the cell
            // folding into a parallelogram.
            physics.addStick(upper.pts[3], below.pts[3], 'beam');
            physics.addStick(upper.pts[2], below.pts[2], 'beam');
            physics.addStick(upper.pts[3], below.pts[2], 'beam');
            physics.addStick(upper.pts[2], below.pts[3], 'beam');
          }
        }
      }
    }
    // A ball resting on top.
    placeBall(cx, FIELD.groundY - rows * BLOCK.size - 60);
  }

  /** A little car: a beam chassis on two motor wheels. */
  function buildCar(cx) {
    const wheelY = FIELD.groundY - WHEEL.radius;
    const wl = physics.addPoint(cx - 42, wheelY, false, WHEEL.pointRadius);
    const wr = physics.addPoint(cx + 42, wheelY, false, WHEEL.pointRadius);
    physics.addCircle(wl, WHEEL.radius, { motor: true, bounce: WHEEL.bounce });
    physics.addCircle(wr, WHEEL.radius, { motor: true, bounce: WHEEL.bounce });
    wl.wheel = true;
    wr.wheel = true;
    const c1 = physics.addPoint(cx - 46, wheelY - 34, false, 4);
    const c2 = physics.addPoint(cx + 46, wheelY - 34, false, 4);
    const c3 = physics.addPoint(cx - 30, wheelY - 62, false, 4);
    const c4 = physics.addPoint(cx + 30, wheelY - 62, false, 4);
    const parts = [wl, wr, c1, c2, c3, c4];
    const edges = [[0, 2], [1, 3], [2, 3], [2, 4], [3, 5], [4, 5], [0, 3], [1, 2]];
    for (const [i, j] of edges) physics.addStick(parts[i], parts[j], 'beam');
    for (const p of [c1, c2, c3, c4]) p.blockColor = '#4fc3f7';
    state.built += 1;
  }

  /** A slim tower: one block per row, six high, held by diagonal braces. Tall and
   *  narrow, so a hard hit topples it instead of just denting it. */
  function buildSlimTower(cx) {
    const baseY = FIELD.groundY - BLOCK.size / 2;
    const rows = 6;
    let prev = null;
    for (let row = 0; row < rows; row += 1) {
      const x = cx + (row % 2 === 0 ? -7 : 7);
      const pts = placeBlock(x, baseY - row * BLOCK.size - random() * 2);
      if (pts && prev) {
        // Tall thin towers are fragile: their braces snap at 25% stretch, so a hard
        // hit topples the tower in pieces instead of tipping it over whole.
        physics.addStick(pts[3], prev[1], 'beam', 1.25);
        physics.addStick(pts[2], prev[0], 'beam', 1.25);
      }
      if (pts) prev = pts;
    }
    placeBall(cx, FIELD.groundY - rows * BLOCK.size - 60);
  }

  /** A bridge of beams across two block pillars, with a ball waiting on top. */
  function buildBridge() {
    const leftX = 300;
    const rightX = 980;
    const deckY = FIELD.groundY - 150;
    for (const px of [leftX, rightX]) {
      placeBlock(px, FIELD.groundY - BLOCK.size / 2);
      placeBlock(px, FIELD.groundY - BLOCK.size * 1.5);
    }
    // Deck: a chain of beams between the pillars, sagging slightly.
    let prev = null;
    const segments = 8;
    for (let i = 0; i <= segments; i += 1) {
      const x = leftX + ((rightX - leftX) * i) / segments;
      const y = deckY + Math.sin((i / segments) * Math.PI) * 10;
      const p = physics.addPoint(x, y, i === 0 || i === segments, 4);
      if (prev && p) physics.addStick(prev, p, 'beam');
      prev = p;
    }
    // Ropes from the deck ends up to high anchors, like a suspension bridge.
    const topY = 150;
    placeRope(leftX, deckY, leftX - 60, topY);
    placeRope(rightX, deckY, rightX + 60, topY);
    // A block cradled in the deck's sag, with a ball resting on the block: the deck
    // is a chain of joints 85 px apart, and a ball dropped straight onto it would
    // slip between two joints and fall through, so it needs a platform to sit on.
    placeBlock(640, deckY - 28);
    placeBall(640, deckY - 85);
    state.built += 1;
  }

  /** One heavy ball dropped from the sky onto whatever stands below. */
  function dropWrecker(x) {
    const p = physics.addPoint(x, 110, false, BALL.pointRadius);
    p.m = 8; // eight times the mass of a normal part: it hits like a wrecking ball
    const c = physics.addCircle(p, 26, { bounce: 0.3 });
    p.ballColor = '#3a3f4a';
    p.heavy = true;
    return c;
  }

  /** A shove: give every point within `radius` of (x, y) a velocity (px/s). Used by
   *  the collapse screenshot scene to knock a tower over with the real physics. */
  function shove(x, y, vx, vy, radius) {
    const pts = physics.points;
    for (let i = 0; i < pts.length; i += 1) {
      const p = pts[i];
      if (dist(x, y, p.x, p.y) < radius && !p.pinned) {
        p.px = p.x - (vx * STEP);
        p.py = p.y - (vy * STEP);
      }
    }
  }

  function toggleGravity() {
    physics.setGravitySign(-physics.gravitySign);
  }

  /** One fixed step; `drive` steers motor wheels. Returns EVENT_* flags. */
  function step(dt, drive) {
    state.time += dt;
    state.drive = drive;
    broken.length = 0;
    let events = physics.step(dt, drive, broken);
    if (broken.length > 0) {
      state.brokenCount += broken.length;
      state.lastBroken = broken.slice(0, 50);
      events |= EVENT_BREAK;
    } else {
      state.lastBroken = [];
    }
    if (events & EVENT_BOUNCE) state.bounces += 1;
    // Tallest point anything reached, measured from the ground.
    const pts = physics.points;
    for (let i = 0; i < pts.length; i += 1) {
      const h = FIELD.groundY - pts[i].y;
      if (h > state.bestHeight) state.bestHeight = h;
    }
    return events;
  }

  reset();
  return {
    state, reset, step, press, move, release,
    placeBeam, placeRope, placeBlock, placeBall, placeWheel, eraseAt,
    buildTower, buildSlimTower, buildCar, buildBridge, dropWrecker, shove, toggleGravity,
    nearestPoint, nearestStick,
    get parts() {
      return physics.points.length + physics.circles.length;
    },
  };
}
