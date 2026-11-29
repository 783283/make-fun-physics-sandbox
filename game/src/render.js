// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Flat shapes and canvas text for the toolbar, the HUD and the panels.

import { FIELD, FONT, PALETTE } from './config.js';
import { TOOLS } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';

const TOOL_LABELS = ['Beam', 'Block', 'Ball', 'Wheel', 'Rope', 'Grab', 'Erase'];
const ACTION_LABELS = [
  { name: 'tower', label: 'Tower (T)' },
  { name: 'car', label: 'Car (V)' },
  { name: 'gravity', label: 'Gravity (G)' },
  { name: 'clear', label: 'Clear (C)' },
];
const TOOL_W = 92;
const TOOL_H = 44;
const TOOL_GAP = 8;
const TOOL_X0 = 12;
const TOOL_Y = 10;
const ACTION_W = 100;
const CLOUDS = [
  { x: 150, y: 120, s: 1.0 },
  { x: 480, y: 100, s: 0.7 },
  { x: 820, y: 140, s: 1.2 },
  { x: 1080, y: 105, s: 0.8 },
];

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  /** Window (client) coordinates to field coordinates. */
  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - view.x) / view.scale,
      y: (clientY - rect.top - view.y) / view.scale,
    };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  /** Which toolbar control (if any) sits at field coordinates (x, y). */
  function toolbarHit(x, y) {
    if (y < TOOL_Y || y > TOOL_Y + TOOL_H) return null;
    for (let i = 0; i < TOOLS.length; i += 1) {
      const bx = TOOL_X0 + i * (TOOL_W + TOOL_GAP);
      if (x >= bx && x <= bx + TOOL_W) return { type: 'tool', index: i };
    }
    const ax0 = TOOL_X0 + TOOLS.length * (TOOL_W + TOOL_GAP) + 14;
    for (let i = 0; i < ACTION_LABELS.length; i += 1) {
      const bx = ax0 + i * (ACTION_W + TOOL_GAP);
      if (x >= bx && x <= bx + ACTION_W) return { type: 'action', name: ACTION_LABELS[i].name };
    }
    return null;
  }

  function drawSky() {
    const grad = context.createLinearGradient(0, FIELD.toolbarH, 0, FIELD.groundY);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = grad;
    context.fillRect(0, FIELD.toolbarH, FIELD.width, FIELD.groundY - FIELD.toolbarH);
    // Sun.
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(1120, 130, 34, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(255,215,106,0.5)';
    context.lineWidth = 4;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      context.beginPath();
      context.moveTo(1120 + Math.cos(a) * 44, 130 + Math.sin(a) * 44);
      context.lineTo(1120 + Math.cos(a) * 56, 130 + Math.sin(a) * 56);
      context.stroke();
    }
    // Clouds.
    context.fillStyle = PALETTE.cloud;
    for (const c of CLOUDS) {
      context.beginPath();
      context.arc(c.x, c.y, 22 * c.s, 0, Math.PI * 2);
      context.arc(c.x + 26 * c.s, c.y - 8 * c.s, 18 * c.s, 0, Math.PI * 2);
      context.arc(c.x + 52 * c.s, c.y, 20 * c.s, 0, Math.PI * 2);
      context.fill();
    }
    // Rolling hills.
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    context.quadraticCurveTo(320, 520, 640, FIELD.groundY - 40);
    context.quadraticCurveTo(960, 560, 1280, FIELD.groundY - 20);
    context.lineTo(1280, FIELD.groundY);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.hillNear;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    context.quadraticCurveTo(400, 600, 800, FIELD.groundY - 10);
    context.quadraticCurveTo(1080, 620, 1280, FIELD.groundY);
    context.lineTo(1280, FIELD.groundY);
    context.closePath();
    context.fill();
    // Ground.
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.groundTop;
    context.fillRect(0, FIELD.groundY, FIELD.width, 6);
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, FIELD.groundY, FIELD.width, 4);
  }

  function drawParts(state) {
    const { physics } = state;
    // Blocks as filled quads.
    for (const b of state.blocks) {
      const pts = b.pts;
      let alive = true;
      for (const p of pts) if (!physics.points.includes(p)) { alive = false; break; }
      if (!alive) continue;
      context.fillStyle = b.color;
      context.beginPath();
      context.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < 4; i += 1) context.lineTo(pts[i].x, pts[i].y);
      context.closePath();
      context.fill();
      context.strokeStyle = 'rgba(0,0,0,0.25)';
      context.lineWidth = 2;
      context.stroke();
    }
    // Sticks: beams thick, ropes thin.
    for (const s of physics.sticks) {
      if (s.kind === 'rope') {
        context.strokeStyle = PALETTE.rope;
        context.lineWidth = ROPE_WIDTH;
        context.beginPath();
        context.moveTo(s.a.x, s.a.y);
        context.lineTo(s.b.x, s.b.y);
        context.stroke();
      } else {
        context.strokeStyle = PALETTE.beamDark;
        context.lineWidth = 8;
        context.lineCap = 'round';
        context.beginPath();
        context.moveTo(s.a.x, s.a.y);
        context.lineTo(s.b.x, s.b.y);
        context.stroke();
        context.strokeStyle = PALETTE.beam;
        context.lineWidth = 5;
        context.beginPath();
        context.moveTo(s.a.x, s.a.y);
        context.lineTo(s.b.x, s.b.y);
        context.stroke();
      }
    }
    // Circles: balls and wheels.
    for (const c of physics.circles) {
      const p = c.p;
      if (p.wheel) {
        context.fillStyle = PALETTE.wheel;
        context.beginPath();
        context.arc(p.x, p.y, c.r, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = '#11141b';
        context.lineWidth = 3;
        context.stroke();
        // Spokes turn with the roll.
        context.strokeStyle = '#c8ccd4';
        context.lineWidth = 3;
        for (let i = 0; i < 3; i += 1) {
          const a = c.spin + (i * Math.PI) / 3;
          context.beginPath();
          context.moveTo(p.x, p.y);
          context.lineTo(p.x + Math.cos(a) * (c.r - 3), p.y + Math.sin(a) * (c.r - 3));
          context.stroke();
        }
        context.fillStyle = PALETTE.wheelHub;
        context.beginPath();
        context.arc(p.x, p.y, 5, 0, Math.PI * 2);
        context.fill();
      } else {
        context.fillStyle = p.ballColor || PALETTE.ball;
        context.beginPath();
        context.arc(p.x, p.y, c.r, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = 'rgba(0,0,0,0.3)';
        context.lineWidth = 2;
        context.stroke();
        // Shine.
        context.fillStyle = 'rgba(255,255,255,0.35)';
        context.beginPath();
        context.arc(p.x - c.r * 0.3, p.y - c.r * 0.35, c.r * 0.28, 0, Math.PI * 2);
        context.fill();
      }
    }
    // Joints: pinned anchors as bolts, free joints as dots.
    for (const p of physics.points) {
      if (p.pinned) {
        context.fillStyle = PALETTE.anchor;
        context.fillRect(p.x - 5, p.y - 5, 10, 10);
        context.fillStyle = '#5a6272';
        context.beginPath();
        context.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
        context.fill();
      } else if (!p.wheel && !p.ballColor) {
        context.fillStyle = 'rgba(238,241,245,0.85)';
        context.beginPath();
        context.arc(p.x, p.y, 3, 0, Math.PI * 2);
        context.fill();
      }
    }
    // Debris particles.
    for (const pt of physics.particles) {
      context.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      context.fillStyle = pt.color;
      context.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    context.globalAlpha = 1;
    // Beam/rope preview while dragging.
    if (state.preview && state.drag) {
      context.setLineDash([8, 6]);
      context.strokeStyle = state.drag.kind === 'rope' ? PALETTE.rope : PALETTE.toolbarActive;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(state.drag.startX, state.drag.startY);
      context.lineTo(state.preview.x1, state.preview.y1);
      context.stroke();
      context.setLineDash([]);
      context.fillStyle = PALETTE.toolbarActive;
      context.beginPath();
      context.arc(state.preview.x1, state.preview.y1, 5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawToolbar(state) {
    context.fillStyle = PALETTE.toolbar;
    context.fillRect(0, 0, FIELD.width, FIELD.toolbarH);
    context.fillStyle = PALETTE.toolbarEdge;
    context.fillRect(0, FIELD.toolbarH - 2, FIELD.width, 2);
    for (let i = 0; i < TOOLS.length; i += 1) {
      const bx = TOOL_X0 + i * (TOOL_W + TOOL_GAP);
      const active = state.tool === TOOLS[i];
      context.fillStyle = active ? PALETTE.toolbarActive : '#2a3348';
      roundRect(bx, TOOL_Y, TOOL_W, TOOL_H, 8);
      context.fill();
      text(`${i + 1} ${TOOL_LABELS[i]}`, bx + TOOL_W / 2, TOOL_Y + 29, 17, active ? '#1c2436' : PALETTE.toolbarText, 'center');
    }
    const ax0 = TOOL_X0 + TOOLS.length * (TOOL_W + TOOL_GAP) + 14;
    for (let i = 0; i < ACTION_LABELS.length; i += 1) {
      const bx = ax0 + i * (ACTION_W + TOOL_GAP);
      context.fillStyle = '#2a3348';
      roundRect(bx, TOOL_Y, ACTION_W, TOOL_H, 8);
      context.fill();
      text(ACTION_LABELS[i].label, bx + ACTION_W / 2, TOOL_Y + 29, 15, PALETTE.toolbarText, 'center');
    }
    // Stats live on the hint line at the bottom, where there is room for them.
  }

  function drawHint(state) {
    const hints = {
      beam: 'Beam: drag from one point to another — snap to joints, or start on the ground for a bolted anchor.',
      block: 'Block: click to drop a block. Stack them, then brace with beams.',
      ball: 'Ball: click to drop a bouncy ball. Drop one on your tower and watch it fall.',
      wheel: 'Wheel: click to drop a motor wheel. Drive it with ← → or A D.',
      rope: 'Rope: drag between two points — ropes only pull, never push. Hang a bridge from them.',
      grab: 'Grab: drag any part to move it while the world runs.',
      erase: 'Erase: click or drag over parts to remove them.',
    };
    text(hints[state.tool] || '', 16, FIELD.height - 12, 15, 'rgba(238,241,245,0.85)', 'left');
    const stats = `Parts ${state.physics.points.length + state.physics.circles.length} · Snapped ${state.brokenCount} · Height ${Math.round(state.bestHeight)}px${state.physics.gravitySign < 0 ? ' · Gravity ↑' : ''}`;
    text(stats, FIELD.width - 16, FIELD.height - 12, 15, PALETTE.toolbarMuted, 'right');
  }

  function drawPanel(title, lines, prompt) {
    const width = 640;
    const lineH = 32;
    const height = 150 + lines.length * lineH + 64;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(16,22,35,0.82)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 14);
    context.fill();
    context.strokeStyle = PALETTE.toolbarEdge;
    context.lineWidth = 2;
    context.stroke();
    text(title, FIELD.width / 2, y + 66, 44, PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 118 + i * lineH, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 30, 22, PALETTE.accent, 'center');
  }

  const TITLE_LINES = [
    'Build with beams, blocks, balls and motor wheels.',
    'Towers tumble, bridges sag, cars drive — gravity does the rest.',
    'Drag to build · keys 1–7 pick a tool · ← → drive wheels',
    'G flip gravity · Space pause · T tower · V car',
    '',
  ];
  const PAUSED_LINES = ['The world is holding its breath.'];

  /** Paint one frame: the field, then the toolbar and the panel for the screen. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky();
    drawParts(state);
    drawToolbar(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = best > 0 ? `Best tower height so far: ${Math.round(best)}px` : 'Press T for a demo tower, V for a demo car.';
      drawPanel('Tumbleworks', TITLE_LINES, 'Click or press Space to start building');
      return;
    }
    drawHint(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P or Space to resume');
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField, toolbarHit, view };
}

const ROPE_WIDTH = 2;
