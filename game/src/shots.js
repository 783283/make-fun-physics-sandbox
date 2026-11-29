// The screenshot scenes behind ?shot=start|play|collapse|result. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, so the frame is what a
// short session really looks like and the same seed always gives the same frame.
//   start    — the title screen over a demo tower with a ball on top
//   play     — a tower and a driving car, parts in motion
//   collapse — a tall tower hit by a heavy ball, mid-collapse
//   result   — a suspension bridge holding a ball: the player's construction, standing
import { FIELD, STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 3;
const PLAY_SECONDS = 7;
const COLLAPSE_SECONDS = 9;
const RESULT_SECONDS = 5;

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * height to show. Any unknown name is the start scene.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    world.buildTower(380);
    world.buildCar(900);
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      world.step(STEP, 1);
    }
    return { screen: SCREEN_PLAY, best: world.state.bestHeight };
  }
  if (name === 'collapse') {
    // The wide tower is the victim: its braced frame snaps under wrecking balls, while
    // a slim tower beside it topples. Two wreckers, then a hard shove down on the top.
    world.buildTower(480);
    world.buildSlimTower(1010);
    world.dropWrecker(450);
    world.dropWrecker(510);
    for (let i = 0; i < 0.5 / STEP; i += 1) world.step(STEP, 0);
    world.shove(480, 420, 300, 1500, 110);
    let snapped = 0;
    for (let i = 0; i < COLLAPSE_SECONDS / STEP; i += 1) {
      world.step(STEP, 0);
      if (world.state.brokenCount > snapped) snapped = world.state.brokenCount;
      // Stop soon after the first snaps, while pieces are still in the air.
      if (snapped >= 4 && i > 1.2 / STEP) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.bestHeight };
  }
  if (name === 'result') {
    world.buildBridge();
    world.buildCar(220);
    for (let i = 0; i < RESULT_SECONDS / STEP; i += 1) {
      world.step(STEP, 0);
    }
    return { screen: SCREEN_PLAY, best: world.state.bestHeight };
  }
  world.buildTower(640);
  for (let i = 0; i < START_SECONDS / STEP; i += 1) {
    world.step(STEP, 0);
  }
  return { screen: SCREEN_TITLE, best: world.state.bestHeight };
}
