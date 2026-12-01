// Emberfall Vale — drawing. All art is vector shapes on one canvas: the valley,
// its trees and pond, the player, the wolves, the campfire, the night and the HUD.
import {
  CAMPFIRE_LIGHT, CANVAS_H, CANVAS_W, COLS, PLAYER_LIGHT, ROWS, TILE,
} from './config.js';
import {
  T_BUSH, T_FLOWER, T_GRASS, T_ROCK, T_TREE, T_WATER, clockText, daylight,
  isNight,
} from './world.js';

const lightCanvas = document.createElement('canvas');
lightCanvas.width = CANVAS_W;
lightCanvas.height = CANVAS_H;

function grassColor(shade) {
  // A few close greens so the meadow is not flat.
  if (shade < 0.25) return '#5d9b4a';
  if (shade < 0.55) return '#66a854';
  if (shade < 0.8) return '#5a9448';
  return '#6fb05c';
}

function drawTree(ctx, x, y, time, seed) {
  const sway = Math.sin(time * 0.9 + seed * 6.28) * 1.5;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 12, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(x - 3, y - 2, 6, 14);
  ctx.fillStyle = '#2f6b2a';
  ctx.beginPath();
  ctx.arc(x + sway, y - 8, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3c8a35';
  ctx.beginPath();
  ctx.arc(x - 4 + sway, y - 12, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4da344';
  ctx.beginPath();
  ctx.arc(x + 3 + sway, y - 16, 8, 0, Math.PI * 2);
  ctx.fill();
}

function drawRock(ctx, x, y) {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x + 2, y + 9, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8d9299';
  ctx.beginPath();
  ctx.moveTo(x - 11, y + 8);
  ctx.lineTo(x - 7, y - 8);
  ctx.lineTo(x + 4, y - 11);
  ctx.lineTo(x + 12, y + 2);
  ctx.lineTo(x + 8, y + 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9adb3';
  ctx.beginPath();
  ctx.moveTo(x - 7, y - 8);
  ctx.lineTo(x + 4, y - 11);
  ctx.lineTo(x + 8, y - 2);
  ctx.lineTo(x - 2, y + 1);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx, x, y, hasBerries, time) {
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.ellipse(x + 2, y + 9, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2e6b2f';
  ctx.beginPath();
  ctx.arc(x - 5, y + 1, 8, 0, Math.PI * 2);
  ctx.arc(x + 5, y + 1, 8, 0, Math.PI * 2);
  ctx.arc(x, y - 5, 9, 0, Math.PI * 2);
  ctx.fill();
  if (hasBerries) {
    const twinkle = 0.7 + Math.sin(time * 2 + x) * 0.3;
    ctx.fillStyle = `rgba(217,79,106,${twinkle.toFixed(2)})`;
    for (const [bx, by] of [[-6, -2], [3, -6], [7, 0], [-1, 3]]) {
      ctx.beginPath();
      ctx.arc(x + bx, y + by, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawWater(ctx, x, y, time) {
  ctx.fillStyle = '#3f7fb8';
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  const wobble = Math.sin(time * 1.4 + (x + y) * 0.15) * 3;
  ctx.fillRect(x + 5 + wobble, y + 8, 12, 2);
  ctx.fillRect(x + 12 - wobble, y + 20, 10, 2);
  ctx.fillStyle = 'rgba(20,60,110,0.35)';
  ctx.fillRect(x, y + TILE - 3, TILE, 3);
}

function drawFlower(ctx, x, y, shade) {
  const colors = ['#e86a92', '#f2c14e', '#ffffff', '#c77dff'];
  ctx.fillStyle = colors[Math.floor(shade * colors.length) % colors.length];
  ctx.beginPath();
  ctx.arc(x, y, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2e6b2f';
  ctx.fillRect(x - 0.75, y + 2, 1.5, 4);
}

function drawCampfire(ctx, fire, time) {
  const { x, y } = fire;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Stone ring.
  ctx.fillStyle = '#8d9299';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 13, y + Math.sin(a) * 9, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Logs.
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 8, y + 4);
  ctx.lineTo(x + 8, y - 2);
  ctx.moveTo(x + 8, y + 4);
  ctx.lineTo(x - 8, y - 2);
  ctx.stroke();
  // Flame, flickering with time.
  const flick = Math.sin(time * 9) * 1.5 + Math.sin(time * 23) * 1;
  const h = 16 + flick;
  ctx.fillStyle = '#ff7b24';
  ctx.beginPath();
  ctx.moveTo(x, y - 4 - h);
  ctx.quadraticCurveTo(x + 8, y - 6, x + 5, y + 2);
  ctx.quadraticCurveTo(x - 5, y + 2, x - 6, y - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.moveTo(x, y - 2 - h * 0.55);
  ctx.quadraticCurveTo(x + 5, y - 4, x + 3, y + 2);
  ctx.quadraticCurveTo(x - 3, y + 2, x - 4, y - 3);
  ctx.closePath();
  ctx.fill();
}

function drawFence(ctx, fence) {
  const { x, y } = fence;
  ctx.fillStyle = '#8a6a3b';
  ctx.fillRect(x - 3, y - 12, 5, 22);
  ctx.fillRect(x + 8, y - 12, 5, 22);
  ctx.fillStyle = '#a97f45';
  ctx.fillRect(x - 6, y - 8, 24, 4);
  ctx.fillRect(x - 6, y + 1, 24, 4);
}

function drawWolf(ctx, wolf, time, night) {
  const { x, y } = wolf;
  const bob = Math.sin(time * 6 + wolf.seed * 10) * 1.5;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x + 2, y + 10, 13, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a3f4a';
  ctx.beginPath();
  ctx.ellipse(x, y + bob, 15, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head, turned toward the player.
  ctx.beginPath();
  ctx.arc(x + 13, y - 3 + bob, 8, 0, Math.PI * 2);
  ctx.fill();
  // Ears.
  ctx.beginPath();
  ctx.moveTo(x + 8, y - 9 + bob);
  ctx.lineTo(x + 11, y - 16 + bob);
  ctx.lineTo(x + 15, y - 9 + bob);
  ctx.closePath();
  ctx.fill();
  // Tail.
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 14, y + bob);
  ctx.quadraticCurveTo(x - 22, y - 4 + bob, x - 19, y - 10 + bob);
  ctx.stroke();
  // Eyes glow after dark.
  ctx.fillStyle = night ? '#ff2d2d' : '#ffd23f';
  ctx.beginPath();
  ctx.arc(x + 15, y - 5 + bob, 1.8, 0, Math.PI * 2);
  ctx.arc(x + 17, y - 2 + bob, 1.8, 0, Math.PI * 2);
  ctx.fill();
  if (night) {
    ctx.fillStyle = 'rgba(255,45,45,0.35)';
    ctx.beginPath();
    ctx.arc(x + 15, y - 5 + bob, 4, 0, Math.PI * 2);
    ctx.arc(x + 17, y - 2 + bob, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Health pips when hurt.
  if (wolf.hp < 40) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 12, y - 24 + bob, 24, 4);
    ctx.fillStyle = '#e74c3c';
    ctx.fillRect(x - 12, y - 24 + bob, 24 * (wolf.hp / 40), 4);
  }
}

function drawPlayer(ctx, world) {
  const p = world.player;
  const { x, y } = p;
  const walking = p.moving ? Math.sin(world.time * 14) * 2 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x + 2, y + 11, 11, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = p.hurtTimer > 0 && Math.floor(world.time * 12) % 2 === 0 ? '#c0392b' : '#3b6ea5';
  ctx.beginPath();
  ctx.moveTo(x, y - 14);
  ctx.quadraticCurveTo(x + 11, y - 6, x + 9, y + 10);
  ctx.lineTo(x - 9, y + 10);
  ctx.quadraticCurveTo(x - 11, y - 6, x, y - 14);
  ctx.closePath();
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#2c537d';
  ctx.beginPath();
  ctx.arc(x, y - 10, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(x + p.fx * 2, y - 9, 4.4, 0, Math.PI * 2);
  ctx.fill();
  // Feet.
  ctx.fillStyle = '#5b3a1e';
  ctx.fillRect(x - 7, y + 8 + walking, 5, 3);
  ctx.fillRect(x + 2, y + 8 - walking, 5, 3);
  // Axe, swinging when gathering or attacking.
  const swingAngle = Math.atan2(p.fy, p.fx) + (p.swing > 0 ? (1 - p.swing) * 1.6 : 0.3);
  const ax = x + Math.cos(swingAngle) * 14;
  const ay = y - 2 + Math.sin(swingAngle) * 14;
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y - 2);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  ctx.fillStyle = '#b9bec6';
  ctx.beginPath();
  ctx.arc(ax, ay, 4.5, 0, Math.PI * 2);
  ctx.fill();
  // Gather progress ring.
  if (p.gatherTarget && p.gatherProgress > 0) {
    const c = { x: p.gatherTarget.tx * TILE + TILE / 2, y: p.gatherTarget.ty * TILE + TILE / 2 };
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(c.x, c.y - 14, 9, -Math.PI / 2, -Math.PI / 2 + (p.gatherProgress / 0.55) * Math.PI * 2);
    ctx.stroke();
  }
}

function drawParticles(ctx, world) {
  for (const part of world.particles) {
    const alpha = Math.max(0, part.life / part.max);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = part.color;
    ctx.beginPath();
    ctx.arc(part.x, part.y, part.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawNight(ctx, world) {
  const light = 1 - daylight(world);
  if (light <= 0.02) return;
  const lctx = lightCanvas.getContext('2d');
  lctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  lctx.fillStyle = `rgba(8, 12, 38, ${(light * 0.82).toFixed(3)})`;
  lctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  lctx.globalCompositeOperation = 'destination-out';
  const cut = (x, y, radius) => {
    const g = lctx.createRadialGradient(x, y, radius * 0.15, x, y, radius);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.75)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(x, y, radius, 0, Math.PI * 2);
    lctx.fill();
  };
  cut(world.player.x, world.player.y, PLAYER_LIGHT);
  if (world.campfire) cut(world.campfire.x, world.campfire.y, CAMPFIRE_LIGHT);
  lctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(lightCanvas, 0, 0);
  // Stars, faint through the dark.
  if (isNight(world)) {
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 40; i += 1) {
      const sx = (i * 173.3 + 40) % CANVAS_W;
      const sy = (i * 97.7 + 20) % 300;
      const tw = 0.4 + Math.abs(Math.sin(world.time * 0.7 + i)) * 0.6;
      ctx.globalAlpha = tw * 0.8;
      ctx.fillRect(sx, sy, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
  }
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = '#222';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, w * Math.min(1, frac)), h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

function drawHud(ctx, world) {
  const p = world.player;
  // Top bar.
  ctx.fillStyle = 'rgba(10,14,10,0.62)';
  ctx.fillRect(0, 0, CANVAS_W, 46);
  bar(ctx, 14, 10, 210, 15, p.health / 100, '#d94f4f', `HP ${Math.ceil(p.health)}`);
  bar(ctx, 14, 27, 210, 10, p.hunger / 100, '#e8a33d', `Hunger ${Math.ceil(p.hunger)}`);
  // Day and clock, centre.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const dayText = `Day ${world.day}  ·  ${clockText(world)}  ·  ${isNight(world) ? 'Night — wolves hunt' : 'Daylight'}`;
  ctx.fillText(dayText, CANVAS_W / 2, 18);
  // Day progress.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(CANVAS_W / 2 - 90, 32, 180, 5);
  const dayFrac = world.dayFrac;
  const dayPortion = Math.min(1, dayFrac / 0.62);
  ctx.fillStyle = isNight(world) ? '#7d8fd4' : '#ffd23f';
  ctx.fillRect(CANVAS_W / 2 - 90, 32, 180 * dayPortion, 5);
  // Score, right.
  ctx.textAlign = 'right';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`Score ${world.score}`, CANVAS_W - 16, 16);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#cfd6cf';
  ctx.fillText(`Wolves driven off: ${world.wolvesSlain}   Built: ${world.built}`, CANVAS_W - 16, 33);
  ctx.textAlign = 'left';

  // Inventory, bottom-left.
  const slots = [
    { key: 'Wood', value: p.wood, color: '#8a5a2b' },
    { key: 'Stone', value: p.stone, color: '#9aa0a8' },
    { key: 'Berry', value: p.berry, color: '#d94f6a' },
    { key: 'Meat', value: p.meat, color: '#b06a4a' },
  ];
  ctx.fillStyle = 'rgba(10,14,10,0.62)';
  ctx.fillRect(10, CANVAS_H - 58, 262, 48);
  slots.forEach((slot, i) => {
    const x = 20 + i * 64;
    const y = CANVAS_H - 48;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x, y, 54, 28);
    ctx.fillStyle = slot.color;
    ctx.beginPath();
    ctx.arc(x + 11, y + 14, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`${slot.value}`, x + 22, y + 14);
    ctx.fillStyle = '#cfd6cf';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText(slot.key, x + 2, y + 38);
  });

  // Messages, bottom-right.
  ctx.textAlign = 'right';
  ctx.font = '12px system-ui, sans-serif';
  const recent = world.messages.slice(-3);
  recent.forEach((msg, i) => {
    const age = world.time - msg.at;
    if (age > 6) return;
    ctx.globalAlpha = Math.max(0.25, 1 - age / 6);
    ctx.fillStyle = '#fff';
    ctx.fillText(msg.text, CANVAS_W - 16, CANVAS_H - 66 + i * 16);
  });
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';

  // Context hint, bottom-centre.
  ctx.fillStyle = 'rgba(10,14,10,0.55)';
  const hint = hintText(world);
  ctx.font = '12px system-ui, sans-serif';
  const w = ctx.measureText(hint).width + 18;
  ctx.fillRect((CANVAS_W - w) / 2, CANVAS_H - 30, w, 20);
  ctx.fillStyle = '#e8ecdf';
  ctx.textAlign = 'center';
  ctx.fillText(hint, CANVAS_W / 2, CANVAS_H - 20);
  ctx.textAlign = 'left';
}

function hintText(world) {
  const p = world.player;
  if (world.campfire) return 'WASD move · E gather · Space swing axe · 2 fence (4 wood) · Q eat berry · F eat meat';
  if (p.wood >= 5 && p.stone >= 3) return 'You have enough — press 1 to build a campfire (5 wood, 3 stone)';
  return 'WASD move · E gather wood, stone, berries · 1 campfire (5 wood, 3 stone) · Q eat berry';
}

function panel(ctx, title, lines, accent) {
  const w = 460;
  const h = 120 + lines.length * 24;
  const x = (CANVAS_W - w) / 2;
  const y = (CANVAS_H - h) / 2;
  ctx.fillStyle = 'rgba(8,12,8,0.78)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#16241a';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = accent;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, CANVAS_W / 2, y + 44);
  ctx.fillStyle = '#e8ecdf';
  ctx.font = '15px system-ui, sans-serif';
  lines.forEach((line, i) => {
    ctx.fillText(line, CANVAS_W / 2, y + 82 + i * 24);
  });
  ctx.textAlign = 'left';
}

export function render(ctx, world) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  const shakeX = world.shake > 0 ? (world.random() - 0.5) * 6 * world.shake : 0;
  const shakeY = world.shake > 0 ? (world.random() - 0.5) * 6 * world.shake : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);

  // Ground.
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const px = x * TILE;
      const py = y * TILE;
      const kind = world.tiles[y][x];
      if (kind === T_WATER) {
        drawWater(ctx, px, py, world.time);
        continue;
      }
      ctx.fillStyle = grassColor(world.shade[y][x]);
      ctx.fillRect(px, py, TILE, TILE);
      if (kind === T_FLOWER) drawFlower(ctx, px + 16, py + 16, world.shade[y][x]);
    }
  }
  // Dusk tint over the ground.
  const light = daylight(world);
  if (light < 1) {
    ctx.fillStyle = `rgba(255,140,60,${((1 - light) * 0.08).toFixed(3)})`;
    ctx.fillRect(0, 0, CANVAS_W, ROWS * TILE);
  }

  // Trees, rocks and bushes, back to front by row.
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const kind = world.tiles[y][x];
      const cx = x * TILE + TILE / 2;
      const cy = y * TILE + TILE / 2;
      if (kind === T_TREE) drawTree(ctx, cx, cy, world.time, world.shade[y][x]);
      else if (kind === T_ROCK) drawRock(ctx, cx, cy);
      else if (kind === T_BUSH) {
        drawBush(ctx, cx, cy, !world.bushRegrow.has(`${x},${y}`), world.time);
      }
    }
  }
  for (const fence of world.fences) drawFence(ctx, fence);
  if (world.campfire) drawCampfire(ctx, world.campfire, world.time);
  for (const wolf of world.wolves) drawWolf(ctx, wolf, world.time, isNight(world));
  drawPlayer(ctx, world);
  drawParticles(ctx, world);
  drawNight(ctx, world);
  ctx.restore();

  // Screens.
  if (world.screen === 'title') {
    ctx.fillStyle = 'rgba(8,12,20,0.45)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    panel(ctx, 'EMBERFALL VALE', [
      'A survival game in one valley. Gather by day,',
      'build a campfire, and live through three dawns.',
      '',
      'WASD / arrows — move      E — gather      Space — swing axe',
      '1 — campfire (5 wood, 3 stone)      2 — fence (4 wood)',
      'Q — eat a berry      F — eat meat',
      'Click — swing toward the mouse',
      '',
      'Press Enter to begin.',
    ], '#ffb347');
  } else if (world.screen === 'over') {
    panel(ctx, 'THE VALLEY KEEPS YOU', [
      `You fell on day ${world.day}.`,
      `Score ${world.score}  ·  gathered ${world.gathered}  ·  wolves driven off ${world.wolvesSlain}  ·  built ${world.built}`,
      '',
      'Press R to try the valley again.',
    ], '#d94f4f');
  } else if (world.screen === 'win') {
    panel(ctx, 'THREE DAWNS SURVIVED', [
      'Emberfall Vale is yours, forager.',
      `Score ${world.score}  ·  gathered ${world.gathered}  ·  wolves driven off ${world.wolvesSlain}  ·  built ${world.built}`,
      '',
      'Press R to play on, or Enter to keep surviving.',
    ], '#ffd23f');
  }

  drawHud(ctx, world);
}
