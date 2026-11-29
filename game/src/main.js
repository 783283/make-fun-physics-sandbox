// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between three screens: title, play and paused. Toolbar clicks
// pick tools or run actions; clicks on the field use the current tool.
//
// ?seed=N fixes the demo randomness. ?shot=start|play|collapse|result (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, TOOLS } from './world.js';
import { EVENT_BREAK } from './physics.js';
import {
  ACTION_CAR, ACTION_CLEAR, ACTION_GRAVITY, ACTION_MUTE, ACTION_PAUSE, ACTION_RESET, ACTION_TOWER,
  createInput,
} from './input.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
// Debug handles for the play-test driver: the world, renderer and state, read-only use.
window.__world = world;
window.__renderer = renderer;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best height then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toField(x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Building. Pick a tool, drag on the field, press T for a demo tower.');
  }

  function endPause() {
    screen = SCREEN_PLAY;
    announce('Playing.');
  }

  function runAction(name) {
    if (name === 'tower') {
      world.buildTower(400 + Math.random() * 480);
      announce('Demo tower built.');
    } else if (name === 'car') {
      world.buildCar(300 + Math.random() * 600);
      announce('Demo car built. Drive it with the arrow keys.');
    } else if (name === 'gravity') {
      world.toggleGravity();
      announce(world.state.physics.gravitySign < 0 ? 'Gravity flipped: up is down.' : 'Gravity back to normal.');
    } else if (name === 'clear') {
      world.reset();
      announce('Cleared. A fresh empty yard.');
    }
  }

  input.handlers.onPress = (x, y) => {
    audio.unlock();
    if (screen === SCREEN_TITLE) {
      startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      endPause();
      return;
    }
    const hit = renderer.toolbarHit(x, y);
    if (hit) {
      if (hit.type === 'tool') {
        world.state.tool = TOOLS[hit.index];
        audio.click();
      } else {
        runAction(hit.name);
        audio.click();
      }
      return;
    }
    if (y < 64) return; // the toolbar strip itself is not buildable ground
    if (world.press(x, y)) audio.thock();
  };
  input.handlers.onMove = (x, y) => {
    if (screen === SCREEN_PLAY) world.move(x, y);
  };
  input.handlers.onRelease = (x, y) => {
    if (screen === SCREEN_PLAY && world.release(x, y)) audio.thock();
  };

  function handleActions() {
    const actions = input.takeActions();
    const toolKey = input.takeToolKey();
    if (toolKey >= 0 && toolKey < TOOLS.length) {
      world.state.tool = TOOLS[toolKey];
      audio.click();
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_TITLE) startGame();
      else if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) endPause();
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_GRAVITY) runAction('gravity');
    if (actions & ACTION_CLEAR) runAction('clear');
    if (actions & ACTION_TOWER) runAction('tower');
    if (actions & ACTION_CAR) runAction('car');
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESET) {
      world.reset();
      announce('Cleared. A fresh empty yard.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The title screen's backdrop: a demo tower swaying under its own weight.
      world.step(STEP, 0);
      return;
    }
    const events = world.step(STEP, input.direction());
    if (events & EVENT_BREAK) audio.snap();
    if (world.state.bestHeight > best) {
      best = world.state.bestHeight;
      saveBest(best);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting towers fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // The title screen needs something to look at: build the demo tower once.
  world.buildTower(640);
  announce('Tumbleworks. Click or press Space to start building.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
