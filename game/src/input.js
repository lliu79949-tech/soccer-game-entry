// input.js — keyboard and mouse, translated into football intentions:
// a move direction, sprint, pass, through ball, a charged shot, a tackle,
// switching man, pause. The rest of the game never sees a raw key code.

export function createInput(canvas) {
  const input = {
    keysDown: new Set(),
    pressedThisFrame: new Set(),
    mouseX: 640,
    mouseY: 360,
    mouseDownAt: 0,
    mouseHeld: false,
    mouseReleasedAfterHold: false,
    mouseHoldSeconds: 0,
    rightClicked: false,
    anyGesture: false,
  };

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) {
      event.preventDefault();
    }
    if (!event.repeat) input.pressedThisFrame.add(code);
    input.keysDown.add(code);
    input.anyGesture = true;
  });
  window.addEventListener('keyup', (event) => {
    input.keysDown.delete(event.code);
  });
  window.addEventListener('blur', () => input.keysDown.clear());

  function updateMouse(event) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }
  canvas.addEventListener('mousemove', updateMouse);
  canvas.addEventListener('mousedown', (event) => {
    updateMouse(event);
    input.anyGesture = true;
    if (event.button === 0) {
      input.mouseHeld = true;
      input.mouseDownAt = performance.now();
      input.mouseHoldSeconds = 0;
    }
    if (event.button === 2) input.rightClicked = true;
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0 && input.mouseHeld) {
      input.mouseHeld = false;
      input.mouseHoldSeconds = (performance.now() - input.mouseDownAt) / 1000;
      input.mouseReleasedAfterHold = true;
    }
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return input;
}

// Called once at the end of each frame so edge-triggered presses last
// exactly one update.
export function clearFrameInput(input) {
  input.pressedThisFrame.clear();
  input.mouseReleasedAfterHold = false;
  input.rightClicked = false;
}

export function moveVector(input) {
  let x = 0;
  let y = 0;
  if (input.keysDown.has('KeyA') || input.keysDown.has('ArrowLeft')) x -= 1;
  if (input.keysDown.has('KeyD') || input.keysDown.has('ArrowRight')) x += 1;
  if (input.keysDown.has('KeyW') || input.keysDown.has('ArrowUp')) y -= 1;
  if (input.keysDown.has('KeyS') || input.keysDown.has('ArrowDown')) y += 1;
  const length = Math.hypot(x, y);
  if (length > 0) {
    x /= length;
    y /= length;
  }
  return { x, y, moving: length > 0 };
}

export function sprintHeld(input) {
  return input.keysDown.has('ShiftLeft') || input.keysDown.has('ShiftRight');
}

export function passPressed(input) {
  return input.pressedThisFrame.has('KeyJ') || input.pressedThisFrame.has('KeyZ');
}

export function throughPressed(input) {
  return input.pressedThisFrame.has('KeyK') || input.pressedThisFrame.has('KeyX') || input.rightClicked;
}

export function shootHeld(input) {
  return input.keysDown.has('KeyL') || input.keysDown.has('KeyC');
}

export function shootReleased(input) {
  // Edge detection for the shot key is tracked by the charge state itself;
  // this reports the raw key so the caller can spot the release.
  return !shootHeld(input);
}

export function switchPressed(input) {
  return input.pressedThisFrame.has('KeyQ') || input.pressedThisFrame.has('Tab');
}

export function pausePressed(input) {
  return input.pressedThisFrame.has('KeyP') || input.pressedThisFrame.has('Escape');
}

export function confirmPressed(input) {
  return input.pressedThisFrame.has('Enter') || input.pressedThisFrame.has('Space');
}

export function mutePressed(input) {
  return input.pressedThisFrame.has('KeyM');
}
