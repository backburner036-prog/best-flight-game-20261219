// input.js — keyboard and mouse flight controls. Arrow keys / WASD bank and
// pitch, Shift/Ctrl work the throttle, the mouse steers when held down.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    bank: 0, pitch: 0, throttleDelta: 0,
    dropPressed: false, pausePressed: false, mutePressed: false,
    anyPressed: false, mouseSteer: null,
  };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (!keys.has(event.code)) {
      if (event.code === 'Space' || event.code === 'KeyB') input.dropPressed = true;
      if (event.code === 'KeyP' || event.code === 'Escape') input.pausePressed = true;
      if (event.code === 'KeyM') input.mutePressed = true;
      input.anyPressed = true;
    }
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  let mouseDown = false;
  canvas.addEventListener('pointerdown', (event) => {
    mouseDown = true;
    input.anyPressed = true;
    input.mouseSteer = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener('pointermove', (event) => {
    if (mouseDown) input.mouseSteer = { x: event.clientX, y: event.clientY };
  });
  window.addEventListener('pointerup', () => { mouseDown = false; input.mouseSteer = null; });

  input.poll = (width, height) => {
    let bank = 0;
    let pitch = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) bank -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) bank += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) pitch += 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) pitch -= 1;
    let throttleDelta = 0;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyR')) throttleDelta += 1;
    if (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('KeyF')) throttleDelta -= 1;
    if (input.mouseSteer) {
      bank = clampUnit((input.mouseSteer.x / width - 0.5) * 2.4);
      pitch = clampUnit((0.5 - input.mouseSteer.y / height) * 2.2);
    }
    input.bank = bank;
    input.pitch = pitch;
    input.throttleDelta = throttleDelta;
    return input;
  };

  input.consumePresses = () => {
    const pressed = {
      drop: input.dropPressed, pause: input.pausePressed,
      mute: input.mutePressed, any: input.anyPressed,
    };
    input.dropPressed = false;
    input.pausePressed = false;
    input.mutePressed = false;
    input.anyPressed = false;
    return pressed;
  };

  return input;
}

function clampUnit(value) {
  return Math.max(-1, Math.min(1, value));
}
