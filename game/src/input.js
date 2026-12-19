// Keyboard and mouse controls. Held keys feed the flight model each frame;
// single presses (gear, flaps, camera…) are queued as actions for main.js.

export function createInput(canvas) {
  const held = new Set();
  const queue = [];
  const mouse = { dragging: false, dx: 0, dy: 0, x: 0, y: 0 };

  const pressMap = {
    KeyF: 'flaps', KeyG: 'gear', KeyC: 'camera', KeyP: 'pause',
    KeyR: 'restart', KeyM: 'mute', KeyH: 'help', Space: 'drop',
    Enter: 'confirm', Escape: 'pause',
  };

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (!e.repeat && pressMap[e.code]) queue.push(pressMap[e.code]);
    held.add(e.code);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));

  canvas.addEventListener('pointerdown', (e) => {
    mouse.dragging = true; mouse.x = e.clientX; mouse.y = e.clientY;
    queue.push('confirm');
  });
  window.addEventListener('pointerup', () => { mouse.dragging = false; });
  window.addEventListener('pointermove', (e) => {
    if (!mouse.dragging) return;
    mouse.dx += e.clientX - mouse.x;
    mouse.dy += e.clientY - mouse.y;
    mouse.x = e.clientX; mouse.y = e.clientY;
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    queue.push(e.deltaY < 0 ? 'throttle-up' : 'throttle-down');
  }, { passive: false });

  return {
    // Stick/throttle demand for this frame, mouse drag folded in.
    controls() {
      let pitch = 0, roll = 0, rudder = 0, throttleDelta = 0;
      if (held.has('ArrowUp')) pitch += 1;
      if (held.has('ArrowDown')) pitch -= 1;
      if (held.has('ArrowLeft')) roll -= 1;
      if (held.has('ArrowRight')) roll += 1;
      if (held.has('KeyA')) rudder -= 1;
      if (held.has('KeyD')) rudder += 1;
      if (held.has('KeyW') || held.has('ShiftLeft') || held.has('ShiftRight')) throttleDelta += 1;
      if (held.has('KeyS') || held.has('ControlLeft') || held.has('ControlRight')) throttleDelta -= 1;
      if (mouse.dragging) {
        roll += Math.max(-1, Math.min(1, mouse.dx / 90));
        pitch += Math.max(-1, Math.min(1, -mouse.dy / 90));
      }
      mouse.dx *= 0.55; mouse.dy *= 0.55;
      const c = (v) => Math.max(-1, Math.min(1, v));
      return { pitch: c(pitch), roll: c(roll), rudder, throttleDelta };
    },
    takeActions() { return queue.splice(0, queue.length); },
  };
}
