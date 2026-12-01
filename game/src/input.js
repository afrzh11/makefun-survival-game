// Emberfall Vale — keyboard and mouse input, gathered into one frame of intent.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    mx: 0,
    my: 0,
    gather: false,
    attack: false,
    build: null, // 'campfire' | 'fence' | null, consumed each frame
    eat: null, // 'berry' | 'meat' | null, consumed each frame
    start: false, // Enter pressed, consumed each frame
    restart: false, // R pressed, consumed each frame
    mouse: { x: 0, y: 0, down: false },
  };

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    KeyE: 'gather',
    Space: 'attack',
  };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Enter') input.start = true;
    if (event.code === 'KeyR') input.restart = true;
    if (event.code === 'Digit1') input.build = 'campfire';
    if (event.code === 'Digit2') input.build = 'fence';
    if (event.code === 'KeyQ') input.eat = 'berry';
    if (event.code === 'KeyF') input.eat = 'meat';
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    input.mouse.down = true;
    input.attack = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });

  function poll() {
    const up = keys.has('KeyW') || keys.has('ArrowUp');
    const down = keys.has('KeyS') || keys.has('ArrowDown');
    const left = keys.has('KeyA') || keys.has('ArrowLeft');
    const right = keys.has('KeyD') || keys.has('ArrowRight');
    input.mx = (right ? 1 : 0) - (left ? 1 : 0);
    input.my = (down ? 1 : 0) - (up ? 1 : 0);
    input.gather = keys.has('KeyE') || input.mouse.down;
    if (input.mouse.down) {
      // Aim the swing at the mouse.
      input.aimX = input.mouse.x;
      input.aimY = input.mouse.y;
    }
    return input;
  }

  function consume() {
    input.build = null;
    input.eat = null;
    input.start = false;
    input.restart = false;
    input.attack = false;
  }

  return { input, poll, consume };
}
