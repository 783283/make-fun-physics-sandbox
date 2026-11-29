// Tumbleworks — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. A 64 px toolbar strip sits at the top; the ground is at the bottom.

export const FIELD = { width: 1280, height: 720, toolbarH: 64, groundY: 664 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Verlet gravity, px per second squared. */
export const GRAVITY = 1500;

/** How many relaxation passes each step runs over the constraints. */
export const ITERATIONS = 8;

/** Air drag kept per step (1 = none). */
export const DAMPING = 0.999;

/** Caps: the sandbox never holds more than this many of each thing. */
export const CAPS = { points: 700, sticks: 1000, circles: 140, particles: 320 };

export const BEAM = {
  snapRadius: 26,
  /** A beam snaps when stretched past this multiple of its rest length. */
  breakStrain: 1.3,
  width: 6,
};

export const ROPE = {
  snapRadius: 26,
  breakStrain: 1.9,
  width: 2,
};

export const BLOCK = { size: 46, pointRadius: 4 };

export const BALL = { minRadius: 13, maxRadius: 26, bounce: 0.55, pointRadius: 4 };

export const WHEEL = { radius: 21, pointRadius: 5, driveAccel: 2600, maxDriveSpeed: 320, bounce: 0.25 };

export const ERASE_RADIUS = 34;
export const GRAB_RADIUS = 26;

export const PALETTE = {
  backdrop: '#101623',
  skyTop: '#2b4a6f',
  skyBottom: '#8fb8d8',
  sun: '#ffd76a',
  cloud: 'rgba(255,255,255,0.75)',
  hillFar: '#5d7d5a',
  hillNear: '#47663f',
  ground: '#6b4a2f',
  groundTop: '#8a6a45',
  grass: '#5da24a',
  toolbar: '#1c2436',
  toolbarEdge: '#33405c',
  toolbarActive: '#f2c94c',
  toolbarText: '#eef1f5',
  toolbarMuted: '#8b93a3',
  beam: '#c98f4e',
  beamDark: '#a06f36',
  rope: '#d8d3c3',
  blockColors: ['#e5534b', '#4fc3f7', '#f2c94c', '#7ed957', '#b388ff', '#ff8fb3'],
  ball: '#ff6b5e',
  wheel: '#2b2f38',
  wheelHub: '#f2c94c',
  particleColors: ['#c98f4e', '#e5534b', '#f2c94c', '#d8d3c3'],
  anchor: '#eef1f5',
  text: '#eef1f5',
  muted: '#8b93a3',
  panel: '#1c2436',
  accent: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best tower height is kept between visits (this browser only). */
export const BEST_KEY = 'tumbleworks.bestHeight';
