// 4-input.js — NEON VOID input: keyboard (arrows/WASD, Space fire, Enter
// start/restart, P pause, M mute) plus mouse (move to steer, hold to fire).
// Returns a plain input object the model reads each frame; the main loop owns
// the state transitions, this module only reports keys and pointer position.

export function createInput() {
  return {
    left: false, right: false, up: false, down: false,
    fire: false,
    mouseX: 640, mouseY: 560,
    mouseActive: false,
    _mouseSeenAt: 0,
  };
}

export function bindInput(canvas, input, hooks) {
  const keyMap = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    Space: 'fire', KeyZ: 'fire',
  };

  window.addEventListener('keydown', (ev) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(ev.code)) {
      ev.preventDefault();
    }
    const field = keyMap[ev.code];
    if (field) input[field] = true;
    if (ev.repeat) return;
    if (ev.code === 'Enter') hooks.onConfirm();
    if (ev.code === 'KeyP') hooks.onPause();
    if (ev.code === 'KeyM') hooks.onMute();
    if (ev.code === 'KeyR') hooks.onRestart();
  });

  window.addEventListener('keyup', (ev) => {
    const field = keyMap[ev.code];
    if (field) input[field] = false;
  });

  window.addEventListener('blur', () => {
    input.left = input.right = input.up = input.down = input.fire = false;
  });

  canvas.addEventListener('pointermove', (ev) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((ev.clientX - rect.left) / rect.width) * 1280;
    input.mouseY = ((ev.clientY - rect.top) / rect.height) * 720;
    input.mouseActive = true;
    input._mouseSeenAt = performance.now();
  });

  canvas.addEventListener('pointerdown', (ev) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((ev.clientX - rect.left) / rect.width) * 1280;
    input.mouseY = ((ev.clientY - rect.top) / rect.height) * 720;
    input.mouseActive = true;
    input.fire = true;
    hooks.onConfirm();
  });

  canvas.addEventListener('pointerup', () => { input.fire = false; });
  canvas.addEventListener('pointerleave', () => { input.fire = false; });
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
}
