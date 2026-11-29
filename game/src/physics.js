// The physics engine: a small self-contained 2D verlet engine, no libraries.
// Points carry position and previous position (so velocity is implicit); sticks hold two
// points at a rest length and snap when overstretched; circles are points with a radius
// that bounce and roll; blocks are four points held rigid by six sticks. Nothing here
// knows about the screen, the tools or the browser: step() advances one fixed step and
// reports what broke as events, so the caller can react without the engine knowing
// about sound or score.

import { BALL, BEAM, CAPS, DAMPING, FIELD, GRAVITY, ITERATIONS, ROPE, WHEEL } from './config.js';

export const EVENT_BREAK = 1;
export const EVENT_BOUNCE = 2;

export function createPhysics() {
  const points = [];
  const sticks = [];
  const circles = [];
  const particles = [];
  let gravitySign = 1;

  function addPoint(x, y, pinned, radius) {
    if (points.length >= CAPS.points) return null;
    const p = { x, y, px: x, py: y, pinned: !!pinned, r: radius, m: 1, links: new Set() };
    points.push(p);
    return p;
  }

  function addStick(a, b, kind, breakStrain) {
    if (!a || !b || a === b || sticks.length >= CAPS.sticks) return null;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const rest = Math.hypot(dx, dy);
    if (rest < 4) return null;
    const s = {
      a, b, rest, kind,
      breakStrain: breakStrain ?? (kind === 'rope' ? ROPE.breakStrain : BEAM.breakStrain),
      alive: true,
      /** The worst stretch this step, as a multiple of rest length: the load signal. */
      peak: 0,
    };
    sticks.push(s);
    return s;
  }

  function addCircle(point, radius, opts) {
    if (circles.length >= CAPS.circles) return null;
    const c = {
      p: point, r: radius,
      motor: !!(opts && opts.motor),
      bounce: opts && opts.bounce !== undefined ? opts.bounce : BALL.bounce,
      spin: 0,
      grounded: false,
    };
    circles.push(c);
    return c;
  }

  function burst(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      if (particles.length >= CAPS.particles) particles.shift();
      const a = Math.random() * Math.PI * 2;
      const speed = 60 + Math.random() * 220;
      particles.push({
        x, y,
        vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 60,
        life: 0.5 + Math.random() * 0.5, maxLife: 1,
        color, size: 2 + Math.random() * 3,
      });
      particles[particles.length - 1].maxLife = particles[particles.length - 1].life;
    }
  }

  function collidePoint(p) {
    const floor = FIELD.groundY - p.r;
    const top = FIELD.toolbarH + p.r;
    if (p.y > floor) {
      p.y = floor;
      // Friction: keep part of the horizontal velocity, lose the rest.
      p.px = p.x - (p.x - p.px) * 0.82;
      p.py = p.y;
    }
    if (p.y < top) {
      p.y = top;
      p.py = p.y;
    }
    if (p.x < p.r) {
      p.x = p.r;
      p.px = p.x;
    }
    if (p.x > FIELD.width - p.r) {
      p.x = FIELD.width - p.r;
      p.px = p.x;
    }
  }

  function collideCircle(c, dt) {
    const p = c.p;
    const floor = FIELD.groundY - c.r;
    c.grounded = false;
    if (p.y > floor) {
      const vy = p.y - p.py;
      p.y = floor;
      // Bounce: flip the vertical velocity, damped by the circle's bounce.
      p.py = p.y + vy * c.bounce;
      p.px = p.x - (p.x - p.px) * 0.9;
      c.grounded = true;
      if (vy > 260) return true;
    }
    if (p.y < FIELD.toolbarH + c.r) {
      p.y = FIELD.toolbarH + c.r;
      p.py = p.y;
    }
    if (p.x < c.r) {
      p.x = c.r;
      p.px = p.x;
    }
    if (p.x > FIELD.width - c.r) {
      p.x = FIELD.width - c.r;
      p.px = p.x;
    }
    return false;
  }

  function satisfyStick(s) {
    const { a, b } = s;
    let dx = b.x - a.x;
    let dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    if (dist === 0) return;
    if (s.kind === 'rope' && dist <= s.rest) return; // ropes only pull, never push
    // The load signal: how far the stick is stretched or crushed right now, before
    // this pass pulls it back. Impacts stretch it in one step; resting weight barely
    // does. Both directions count: a beam snaps in tension and buckles in compression.
    const stretch = Math.abs(dist - s.rest) / s.rest;
    if (stretch > s.peak) s.peak = stretch;
    const diff = (dist - s.rest) / dist;
    const wa = a.pinned ? 0 : 1 / a.m;
    const wb = b.pinned ? 0 : 1 / b.m;
    const sum = wa + wb;
    if (sum === 0) return;
    const ox = dx * diff;
    const oy = dy * diff;
    if (!a.pinned) {
      a.x += (ox * wa) / sum;
      a.y += (oy * wa) / sum;
    }
    if (!b.pinned) {
      b.x -= (ox * wb) / sum;
      b.y -= (oy * wb) / sum;
    }
  }

  function collidePointCircle(p, c) {
    if (p === c.p) return;
    const dx = p.x - c.p.x;
    const dy = p.y - c.p.y;
    const min = p.r + c.r;
    const d2 = dx * dx + dy * dy;
    if (d2 >= min * min || d2 === 0) return;
    const d = Math.sqrt(d2);
    const push = (min - d) / d;
    const wa = p.pinned ? 0 : 1 / p.m;
    const wb = c.p.pinned ? 0 : 1 / c.p.m;
    const sum = wa + wb;
    if (sum === 0) return;
    p.x += (dx * push * wa) / sum;
    p.y += (dy * push * wa) / sum;
    c.p.x -= (dx * push * wb) / sum;
    c.p.y -= (dy * push * wb) / sum;
  }

  /** The push a beam gives a point resting on it: how far, and in which direction, the
   *  point must move to sit on the beam's surface. Capped at 2 px: a point wedged
   *  between several beams of one frame (a stacked block's corner sits exactly on the
   *  block below's edge) would otherwise take a full shove from each of them in one
   *  pass and tear its own frame apart. The cap keeps resting contact gentle while
   *  still ejecting a fast ball in one step's eight passes. */
  function stickPush(p, s) {
    if (p.pinned || s.a === p || s.b === p) return null;
    if (p.links.has(s.a) || p.links.has(s.b)) return null;
    // A point sitting on one of the beam's joints is part of the joint, not something
    // resting on the beam: stacked blocks share corner positions without sharing the
    // point, so without this the tower's own diagonals shove its corners apart.
    const dax = p.x - s.a.x;
    const day = p.y - s.a.y;
    if (dax * dax + day * day < 144) return null;
    const dbx = p.x - s.b.x;
    const dby = p.y - s.b.y;
    if (dbx * dbx + dby * dby < 144) return null;
    const ax = s.a.x;
    const ay = s.a.y;
    const bx = s.b.x;
    const by = s.b.y;
    const abx = bx - ax;
    const aby = by - ay;
    const len2 = abx * abx + aby * aby;
    if (len2 === 0) return null;
    let t = ((p.x - ax) * abx + (p.y - ay) * aby) / len2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = ax + abx * t;
    const qy = ay + aby * t;
    const dx = p.x - qx;
    const dy = p.y - qy;
    const min = p.r + 3;
    const d2 = dx * dx + dy * dy;
    if (d2 >= min * min || d2 === 0) return null;
    const d = Math.sqrt(d2);
    const mag = Math.min(min - d, 2);
    return { nx: dx / d, ny: dy / d, mag };
  }

  function collideCircles(a, b) {
    const dx = b.p.x - a.p.x;
    const dy = b.p.y - a.p.y;
    const min = a.r + b.r;
    const d2 = dx * dx + dy * dy;
    if (d2 >= min * min || d2 === 0) return;
    const d = Math.sqrt(d2);
    const push = (min - d) / d;
    const wa = a.p.pinned ? 0 : 1 / a.p.m;
    const wb = b.p.pinned ? 0 : 1 / b.p.m;
    const sum = wa + wb;
    if (sum === 0) return;
    a.p.x -= (dx * push * wa) / sum;
    a.p.y -= (dy * push * wa) / sum;
    b.p.x += (dx * push * wb) / sum;
    b.p.y += (dy * push * wb) / sum;
  }

  /**
   * One fixed step. `drive` is -1, 0 or 1: motor wheels roll that way when they touch
   * the ground. Returns EVENT_* flags; broken sticks are listed in `broken` (reused
   * array, cleared by the caller) so the world can count and draw the debris.
   */
  function step(dt, drive, broken) {
    let events = 0;
    const g = GRAVITY * gravitySign * dt * dt;

    // Rebuild the link sets: which points each point is beamed to. The beam
    // collision below needs them, and sticks change whenever something breaks.
    for (let i = 0; i < points.length; i += 1) points[i].links.clear();
    for (let i = 0; i < sticks.length; i += 1) {
      sticks[i].a.links.add(sticks[i].b);
      sticks[i].b.links.add(sticks[i].a);
    }

    for (let i = 0; i < points.length; i += 1) {
      const p = points[i];
      if (p.pinned) {
        p.px = p.x;
        p.py = p.y;
        continue;
      }
      const vx = (p.x - p.px) * DAMPING;
      const vy = (p.y - p.py) * DAMPING;
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + g;
    }

    // Motor drive: a wheel on the ground gets a push in the driven direction.
    if (drive !== 0) {
      for (let i = 0; i < circles.length; i += 1) {
        const c = circles[i];
        if (!c.motor || c.p.pinned) continue;
        const vx = c.p.x - c.p.px;
        if ((drive > 0 && vx < WHEEL.maxDriveSpeed * dt) || (drive < 0 && vx > -WHEEL.maxDriveSpeed * dt)) {
          c.p.px -= drive * WHEEL.driveAccel * dt * dt;
        }
      }
    }

    // Break check, before the solver runs: how far gravity and impacts stretched each
    // stick this step is the load it carries. A stick stretched past its strain snaps.
    // (Checked after solving, strain would read near zero — the solver hides the load.)
    for (let i = 0; i < sticks.length; i += 1) sticks[i].peak = 0;

    for (let iter = 0; iter < ITERATIONS; iter += 1) {
      for (let i = 0; i < sticks.length; i += 1) {
        if (sticks[i].alive) satisfyStick(sticks[i]);
      }
      for (let i = 0; i < points.length; i += 1) collidePoint(points[i]);
      for (let i = 0; i < circles.length; i += 1) {
        if (collideCircle(circles[i], dt)) events |= EVENT_BOUNCE;
      }
      for (let i = 0; i < points.length; i += 1) {
        for (let j = 0; j < circles.length; j += 1) collidePointCircle(points[i], circles[j]);
      }
      // Beams push points out, strongest push only: a point wedged between several
      // beams takes one shove per pass, not one per beam.
      for (let i = 0; i < points.length; i += 1) {
        const p = points[i];
        let best = null;
        for (let j = 0; j < sticks.length; j += 1) {
          const push = stickPush(p, sticks[j]);
          if (push && (!best || push.mag > best.mag)) best = push;
        }
        if (best) {
          p.x += best.nx * best.mag;
          p.y += best.ny * best.mag;
        }
      }
      for (let i = 0; i < circles.length; i += 1) {
        for (let j = i + 1; j < circles.length; j += 1) collideCircles(circles[i], circles[j]);
      }
    }

    // Snap the sticks whose worst stretch this step passed their strain: the solver
    // recorded the load in `peak` while it worked, so a hard impact breaks the frame
    // even though the solver pulls everything back together by the end of the step.
    // The absolute floor (6 px) keeps short braces from snapping on settling jitter:
    // a 4 px brace stretched by 2 px is a 50% strain but no real load.
    for (let i = sticks.length - 1; i >= 0; i -= 1) {
      const s = sticks[i];
      if (!s.alive) continue;
      if (s.peak > s.breakStrain - 1 && s.peak * s.rest > 6) {
        s.alive = false;
        sticks.splice(i, 1);
        broken.push(s);
        burst((s.a.x + s.b.x) / 2, (s.a.y + s.b.y) / 2, s.kind === 'rope' ? '#d8d3c3' : '#c98f4e', 8);
        events |= EVENT_BREAK;
      }
    }

    // Debris particles fall and fade.
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const pt = particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      pt.vy += GRAVITY * dt * 0.6;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.y > FIELD.groundY - pt.size) {
        pt.y = FIELD.groundY - pt.size;
        pt.vy *= -0.3;
        pt.vx *= 0.7;
      }
    }

    // Wheel spokes turn with the distance the wheel rolled.
    for (let i = 0; i < circles.length; i += 1) {
      const c = circles[i];
      if (c.motor || c.bounce < BALL.bounce) {
        c.spin += ((c.p.x - c.p.px) / Math.max(c.r, 1)) * 0.9;
      }
    }

    return events;
  }

  function removePoint(p) {
    const pi = points.indexOf(p);
    if (pi !== -1) points.splice(pi, 1);
    for (let i = sticks.length - 1; i >= 0; i -= 1) {
      if (sticks[i].a === p || sticks[i].b === p) sticks.splice(i, 1);
    }
    for (let i = circles.length - 1; i >= 0; i -= 1) {
      if (circles[i].p === p) circles.splice(i, 1);
    }
  }

  function removeStick(s) {
    const i = sticks.indexOf(s);
    if (i !== -1) sticks.splice(i, 1);
  }

  function clear() {
    points.length = 0;
    sticks.length = 0;
    circles.length = 0;
    particles.length = 0;
    gravitySign = 1;
  }

  return {
    points, sticks, circles, particles,
    get gravitySign() {
      return gravitySign;
    },
    setGravitySign(v) {
      gravitySign = v >= 0 ? 1 : -1;
    },
    addPoint, addStick, addCircle, burst, step, removePoint, removeStick, clear,
  };
}
