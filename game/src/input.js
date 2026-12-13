// Keyboard and mouse, read once a frame: movement keys are held state, the
// rest are edge-triggered actions the loop consumes with takeActions().
import { FIELD } from './config.js';

export const ACTION_CAST = 1 << 0;
export const ACTION_REEL = 1 << 1;
export const ACTION_SHOP = 1 << 2;
export const ACTION_CLOSE = 1 << 3;

export function createInput(canvas) {
  let left = false;
  let right = false;
  let reelHeld = false;
  let aimX = FIELD.width / 2;
  let queuedCast = false;
  let queuedShop = false;
  let queuedClose = false;
  let buyRequest = null;
  let mouseDown = false;

  function toLogical(clientX) {
    const rect = canvas.getBoundingClientRect();
    return ((clientX - rect.left) / rect.width) * FIELD.width;
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') left = true;
    else if (event.code === 'ArrowRight' || event.code === 'KeyD') right = true;
    else if (event.code === 'Space') { reelHeld = true; queuedCast = true; event.preventDefault(); }
    else if (event.code === 'KeyB') queuedShop = true;
    else if (event.code === 'Escape') queuedClose = true;
    else if (event.code === 'Digit1') buyRequest = 'rod';
    else if (event.code === 'Digit2') buyRequest = 'line';
    else if (event.code === 'Digit3') buyRequest = 'bait';
  }

  function onKeyUp(event) {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') left = false;
    else if (event.code === 'ArrowRight' || event.code === 'KeyD') right = false;
    else if (event.code === 'Space') reelHeld = false;
  }

  function onMouseMove(event) {
    aimX = toLogical(event.clientX);
  }

  function onMouseDown(event) {
    mouseDown = true;
    reelHeld = true;
    aimX = toLogical(event.clientX);
    queuedCast = true;
  }

  function onMouseUp() {
    mouseDown = false;
    reelHeld = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    /** The per-frame input the world reads: held keys, aim, and one-shot flags. */
    read() {
      const out = {
        left,
        right,
        reel: reelHeld || mouseDown,
        aimX,
        cast: queuedCast,
        shop: queuedShop,
        closeShop: queuedClose,
        buy: buyRequest,
      };
      queuedCast = false;
      queuedShop = false;
      queuedClose = false;
      buyRequest = null;
      return out;
    },
  };
}
