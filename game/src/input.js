// Emberfall Vale — input. One clear job: turn keys, clicks and taps into game actions and
// expose the held movement vector. The game logic never reads the keyboard directly.
import { VIEW_H, VIEW_W } from './config.js';

export function createInput(canvas, handlers) {
  const keys = new Set();
  const input = {
    keys,
    mouse: { x: 0, y: 0, down: false },
    /** Held movement vector, normalised, from WASD or the arrow keys. */
    moveVector() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      const len = Math.hypot(x, y);
      if (len > 1) {
        x /= len;
        y /= len;
      }
      return { x, y };
    },
  };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
      y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    handlers.onKey(event.code);
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    keys.clear();
  });
  canvas.addEventListener('pointerdown', (event) => {
    input.mouse.down = true;
    const point = canvasPoint(event);
    input.mouse.x = point.x;
    input.mouse.y = point.y;
    handlers.onClick(point.x, point.y);
  });
  canvas.addEventListener('pointermove', (event) => {
    const point = canvasPoint(event);
    input.mouse.x = point.x;
    input.mouse.y = point.y;
  });
  canvas.addEventListener('pointerup', () => {
    input.mouse.down = false;
  });
  return input;
}
