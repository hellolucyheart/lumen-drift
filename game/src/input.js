// Keyboard and mouse, edge-triggered: the game reads held directions every step and
// consumes single presses (start, restart, pause, mute) once, so a held key never
// fires twice. The mouse steers the moth toward the cursor when it moves.

/** The keys the game listens to, by what they do. */
const KEYS = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  Enter: 'confirm',
  Space: 'confirm',
  KeyR: 'restart',
  KeyP: 'pause',
  Escape: 'pause',
  KeyM: 'mute',
};

/** Fresh input state; call attach() once with the canvas. */
export function createInput() {
  return {
    held: { left: false, right: false, up: false, down: false },
    pressed: { confirm: false, restart: false, pause: false, mute: false },
    mouse: { x: null, y: null, active: false, clicked: false },
    attached: false,
  };
}

/** Wire the listeners; safe to call once per page load. */
export function attachInput(input, element) {
  if (input.attached) return;
  input.attached = true;
  window.addEventListener('keydown', (event) => {
    const action = KEYS[event.code];
    if (action === undefined) return;
    event.preventDefault();
    if (action in input.held) input.held[action] = true;
    else if (action in input.pressed && !event.repeat) input.pressed[action] = true;
  });
  window.addEventListener('keyup', (event) => {
    const action = KEYS[event.code];
    if (action !== undefined && action in input.held) input.held[action] = false;
  });
  window.addEventListener('blur', () => {
    input.held.left = input.held.right = input.held.up = input.held.down = false;
  });
  element.addEventListener('pointermove', (event) => {
    const rect = element.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
    input.mouse.active = true;
  });
  element.addEventListener('pointerdown', (event) => {
    const rect = element.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
    input.mouse.active = true;
    input.mouse.clicked = true;
  });
  element.addEventListener('pointerleave', () => {
    input.mouse.active = false;
  });
}

/** Consume a single press; true only on the step that first sees it. */
export function takePress(input, name) {
  if (!input.pressed[name]) return false;
  input.pressed[name] = false;
  return true;
}

/** The steering direction this step: keys win, the mouse steers when no key is held. */
export function steer(input, scaleX, scaleY) {
  const held = input.held;
  let x = (held.right ? 1 : 0) - (held.left ? 1 : 0);
  let y = (held.down ? 1 : 0) - (held.up ? 1 : 0);
  if (x === 0 && y === 0 && input.mouse.active && input.mouse.x !== null) {
    return { mouse: true, x: input.mouse.x * scaleX, y: input.mouse.y * scaleY };
  }
  const length = Math.hypot(x, y) || 1;
  return { mouse: false, x: x / length, y: y / length };
}
