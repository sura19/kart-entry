// input.js — keyboard + mouse controls.
// One job: turn keys and clicks into a clean control snapshot.

export const keys = new Set();
export const pressed = new Set(); // edge-triggered, cleared each frame

export function installInput(canvas, hooks) {
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
    if (k === 'enter') hooks.onStart();
    if (k === 'p' || k === 'escape') hooks.onPause();
    if (k === 'r') hooks.onRestart();
    if (k === 'm') hooks.onMute();
    if (k === 'e' || k === 'f') hooks.onItem();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousedown', () => hooks.onCanvasClick());
}

const down = (...names) => names.some((n) => keys.has(n));

// Player control snapshot for this frame.
export function playerControl() {
  return {
    steer: (down('arrowleft', 'a') ? -1 : 0) + (down('arrowright', 'd') ? 1 : 0),
    throttle: down('arrowup', 'w') ? 1 : 0,
    brake: down('arrowdown', 's') ? 1 : 0,
    drift: down(' ', 'shift'),
  };
}

export function clearPressed() { pressed.clear(); }
