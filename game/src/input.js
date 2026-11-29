// Keyboard and pointer input. Held keys give a steering direction for motor wheels;
// one-shot presses (tool keys, pause, gravity, clear, demos) are queued as bit flags and
// taken once by the loop, so a press between two frames is never lost and never counted
// twice. Pointer events arrive already translated into field coordinates by the caller.

export const ACTION_PAUSE = 1;
export const ACTION_GRAVITY = 2;
export const ACTION_CLEAR = 4;
export const ACTION_TOWER = 8;
export const ACTION_CAR = 16;
export const ACTION_MUTE = 32;
export const ACTION_RESET = 64;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const TOOL_KEYS = new Map([
  ['Digit1', 0], ['Digit2', 1], ['Digit3', 2], ['Digit4', 3],
  ['Digit5', 4], ['Digit6', 5], ['Digit7', 6],
]);

export function createInput(target, toField) {
  let left = false;
  let right = false;
  let actions = 0;
  let toolKey = -1;
  let pointerDown = false;

  const handlers = {
    onTool: null,
    onPress: null,
    onMove: null,
    onRelease: null,
  };

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (TOOL_KEYS.has(event.code)) {
      if (!event.repeat) toolKey = TOOL_KEYS.get(event.code);
    } else if (event.code === 'Space' || event.code === 'Enter') {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyG') {
      if (!event.repeat) actions |= ACTION_GRAVITY;
    } else if (event.code === 'KeyC') {
      if (!event.repeat) actions |= ACTION_CLEAR;
    } else if (event.code === 'KeyT') {
      if (!event.repeat) actions |= ACTION_TOWER;
    } else if (event.code === 'KeyV') {
      if (!event.repeat) actions |= ACTION_CAR;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (event.code === 'KeyR') {
      if (!event.repeat) actions |= ACTION_RESET;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
  });

  function fieldOf(event) {
    return toField(event.clientX, event.clientY);
  }

  target.addEventListener('pointerdown', (event) => {
    pointerDown = true;
    target.setPointerCapture(event.pointerId);
    const p = fieldOf(event);
    if (handlers.onPress) handlers.onPress(p.x, p.y);
    event.preventDefault();
  });
  target.addEventListener('pointermove', (event) => {
    if (!pointerDown) return;
    const p = fieldOf(event);
    if (handlers.onMove) handlers.onMove(p.x, p.y);
  });
  function endPointer(event) {
    if (!pointerDown) return;
    pointerDown = false;
    const p = fieldOf(event);
    if (handlers.onRelease) handlers.onRelease(p.x, p.y);
  }
  target.addEventListener('pointerup', endPointer);
  target.addEventListener('pointercancel', endPointer);

  return {
    handlers,
    /** -1 for left, 1 for right, 0 for neither or both: the wheel drive direction. */
    direction() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The tool key pressed since the last call (tool index), or -1. */
    takeToolKey() {
      const taken = toolKey;
      toolKey = -1;
      return taken;
    },
  };
}
