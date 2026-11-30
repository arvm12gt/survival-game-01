// Emberkeep — keyboard and mouse. One module owns every listener, so the loop
// only ever asks "is this down?" and "was this clicked?" — never the DOM.
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set(); // keys pressed since the last poll, for one-shot actions
  let mouseX = 0;
  let mouseY = 0;
  let mouseDown = false;
  let clicked = false; // a click waiting to be consumed
  let clickedX = 0;
  let clickedY = 0;

  const keyName = (e) => e.key.length === 1 ? e.key.toLowerCase() : e.key;

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    const k = keyName(e);
    if (!e.repeat) pressed.add(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(keyName(e)));
  window.addEventListener('blur', () => {
    keys.clear();
    mouseDown = false;
  });

  const toGame = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) * (canvas.width / rect.width),
      y: (clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  canvas.addEventListener('mousemove', (e) => {
    const p = toGame(e.clientX, e.clientY);
    mouseX = p.x;
    mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toGame(e.clientX, e.clientY);
    mouseX = p.x;
    mouseY = p.y;
    mouseDown = true;
    clicked = true;
    clickedX = p.x;
    clickedY = p.y;
  });
  window.addEventListener('mouseup', () => {
    mouseDown = false;
  });

  return {
    // Held keys: movement reads these every frame.
    get up() { return keys.has('w') || keys.has('ArrowUp'); },
    get down() { return keys.has('s') || keys.has('ArrowDown'); },
    get left() { return keys.has('a') || keys.has('ArrowLeft'); },
    get right() { return keys.has('d') || keys.has('ArrowRight'); },
    get sprint() { return keys.has('Shift'); },
    get gatherHeld() { return keys.has('e') || mouseDown; },
    get mouse() { return { x: mouseX, y: mouseY }; },

    // One-shot keys: true once per press, then cleared by the loop's poll.
    wasPressed(k) {
      return pressed.has(k.toLowerCase());
    },
    poll() {
      pressed.clear();
      clicked = false;
    },

    // A click waiting to be consumed, in game coordinates.
    takeClick() {
      if (!clicked) return null;
      clicked = false;
      return { x: clickedX, y: clickedY };
    },
  };
}
