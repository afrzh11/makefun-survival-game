// Emberfall Vale — the world: terrain, resources, the player, wolves, building,
// day and night, hunger and health. Pure simulation, no drawing here.
import {
  ATTACK_ARC, ATTACK_COOLDOWN, ATTACK_RANGE, AXE_DAMAGE, BERRY_FOOD,
  CAMPFIRE_HEAL, CAMPFIRE_LIGHT, CAMPFIRE_WOLF_RADIUS, COLS, COST_CAMPFIRE,
  COST_FENCE, DAY_LENGTH, DAY_START_FRAC, GATHER_RANGE, GATHER_TIME,
  HUNGER_DRAIN, MEAT_FOOD, NIGHT_START, PLAYER_RADIUS, PLAYER_SPEED, ROWS,
  STARVE_DAMAGE, STEP, TILE, WOLF_BITE, WOLF_BITE_COOLDOWN, WOLF_HP,
  WOLF_SPEED,
} from './config.js';
import { makeRandom, range, rangeInt } from './random.js';

// Terrain kinds.
export const T_GRASS = 0;
export const T_TREE = 1;
export const T_ROCK = 2;
export const T_BUSH = 3;
export const T_WATER = 4;
export const T_FLOWER = 5;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

export const EVENT_OVER = 1;
export const EVENT_WIN = 2;

const WIN_DAY = 3; // survive three dawns and the valley is yours

export function createWorld(seed = 1) {
  const world = {
    seed,
    time: 0, // seconds since the game began
    day: 1,
    dayFrac: DAY_START_FRAC,
    screen: SCREEN_TITLE,
    over: false,
    won: false,
    score: 0,
    gathered: 0,
    wolvesSlain: 0,
    built: 0,
    messages: [],
    particles: [],
    wolves: [],
    campfire: null, // {tx, ty, x, y, lit}
    fences: [], // {tx, ty, x, y}
    player: null,
    tiles: [],
    shade: [],
    bushRegrow: new Map(), // "tx,ty" -> seconds until berries return
    random: makeRandom(seed),
    spawnTimer: 0,
    shake: 0,
    starveWarnedAt: -100,
  };
  resetWorld(world, seed);
  return world;
}

export function resetWorld(world, seed = 1) {
  world.seed = seed;
  world.random = makeRandom(seed);
  world.time = 0;
  world.day = 1;
  world.dayFrac = DAY_START_FRAC;
  world.screen = SCREEN_TITLE;
  world.over = false;
  world.won = false;
  world.score = 0;
  world.gathered = 0;
  world.wolvesSlain = 0;
  world.built = 0;
  world.messages = [];
  world.particles = [];
  world.wolves = [];
  world.campfire = null;
  world.fences = [];
  world.bushRegrow = new Map();
  world.spawnTimer = 0;
  world.shake = 0;
  world.starveWarnedAt = -100;
  world.fenceTarget = null;
  generateTerrain(world);
  world.player = {
    x: (COLS / 2) * TILE + TILE / 2,
    y: (ROWS / 2) * TILE + TILE / 2,
    fx: 1, fy: 0, // facing
    health: 100,
    hunger: 100,
    wood: 0, stone: 0, berry: 0, meat: 0,
    gatherTarget: null, // {tx, ty, kind} being worked on
    gatherProgress: 0,
    attackTimer: 0,
    swing: 0, // 0..1 animation of the axe swing
    hurtTimer: 0,
    moving: false,
  };
  // Clear the player's starting tile so they never spawn inside a tree.
  const ptx = Math.floor(world.player.x / TILE);
  const pty = Math.floor(world.player.y / TILE);
  world.tiles[pty][ptx] = T_GRASS;
  pushMessage(world, 'Day 1 — gather wood and stone before dark.');
  pushMessage(world, 'Wolves hunt at night. Build a campfire (1).');
}

function generateTerrain(world) {
  const random = world.random;
  const tiles = [];
  const shade = [];
  for (let y = 0; y < ROWS; y += 1) {
    const row = [];
    const srow = [];
    for (let x = 0; x < COLS; x += 1) {
      row.push(T_GRASS);
      srow.push(random());
    }
    tiles.push(row);
    shade.push(srow);
  }
  world.tiles = tiles;
  world.shade = shade;

  // A pond, bottom-left of the valley.
  const pcx = rangeInt(random, 5, 9);
  const pcy = rangeInt(random, 15, 18);
  const pr = range(random, 2.6, 3.6);
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const dx = x - pcx;
      const dy = y - pcy;
      if (dx * dx + dy * dy < pr * pr) tiles[y][x] = T_WATER;
    }
  }

  const scatter = (kind, clusters, perCluster, spread) => {
    for (let c = 0; c < clusters; c += 1) {
      const cx = rangeInt(random, 2, COLS - 3);
      const cy = rangeInt(random, 2, ROWS - 3);
      for (let i = 0; i < perCluster; i += 1) {
        const x = Math.max(1, Math.min(COLS - 2, cx + rangeInt(random, -spread, spread)));
        const y = Math.max(1, Math.min(ROWS - 2, cy + rangeInt(random, -spread, spread)));
        if (tiles[y][x] === T_GRASS) tiles[y][x] = kind;
      }
    }
  };
  scatter(T_TREE, 15, 6, 2);
  scatter(T_ROCK, 9, 3, 2);
  scatter(T_BUSH, 11, 3, 2);
  // Flowers are decoration, scattered thinly.
  for (let i = 0; i < 42; i += 1) {
    const x = rangeInt(random, 1, COLS - 2);
    const y = rangeInt(random, 1, ROWS - 2);
    if (tiles[y][x] === T_GRASS) tiles[y][x] = T_FLOWER;
  }
}

export function isNight(world) {
  return world.dayFrac >= NIGHT_START;
}

export function daylight(world) {
  // 1 at noon, 0 in the deep night, with dawn/dusk ramps.
  const f = world.dayFrac;
  if (f < 0.08) return 0.45 + (f / 0.08) * 0.55;
  if (f < 0.5) return 1;
  if (f < NIGHT_START) return 1 - ((f - 0.5) / (NIGHT_START - 0.5)) * 0.85;
  if (f < 0.94) return 0.15;
  return 0.15 + ((f - 0.94) / 0.06) * 0.3;
}

export function clockText(world) {
  // The valley clock runs 06:00 to 06:00 across one cycle.
  const minutes = Math.floor(world.dayFrac * 24 * 60) + 6 * 60;
  const hh = Math.floor(minutes / 60) % 24;
  const mm = minutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function tileAt(world, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return T_ROCK; // the valley edge is solid
  return world.tiles[ty][tx];
}

function tileCenter(tx, ty) {
  return { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 };
}

export function tileBlocked(world, tx, ty) {
  const kind = tileAt(world, tx, ty);
  if (kind === T_TREE || kind === T_ROCK || kind === T_WATER) return true;
  if (world.campfire && world.campfire.tx === tx && world.campfire.ty === ty) return true;
  for (const fence of world.fences) {
    if (fence.tx === tx && fence.ty === ty) return true;
  }
  return false;
}

function circleHitsBlocked(world, x, y, radius) {
  // Check the tiles the circle overlaps.
  const x0 = Math.floor((x - radius) / TILE);
  const x1 = Math.floor((x + radius) / TILE);
  const y0 = Math.floor((y - radius) / TILE);
  const y1 = Math.floor((y + radius) / TILE);
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      if (!tileBlocked(world, tx, ty)) continue;
      const cx = Math.max(tx * TILE, Math.min(x, tx * TILE + TILE));
      const cy = Math.max(ty * TILE, Math.min(y, ty * TILE + TILE));
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy < radius * radius) return true;
    }
  }
  return false;
}

export function pushMessage(world, text) {
  world.messages.push({ text, at: world.time });
  if (world.messages.length > 4) world.messages.shift();
}

export function addScore(world, points) {
  world.score += points;
}

function burst(world, x, y, color, count, speed = 60) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.random() * Math.PI * 2;
    const v = speed * (0.4 + world.random() * 0.8);
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 20,
      life: 0.5 + world.random() * 0.4,
      max: 0.9,
      color,
      size: 2 + world.random() * 3,
    });
  }
}

function nearestResource(world, kinds, maxDist = Infinity) {
  const p = world.player;
  let best = null;
  let bestD = maxDist;
  for (let ty = 0; ty < ROWS; ty += 1) {
    for (let tx = 0; tx < COLS; tx += 1) {
      const kind = world.tiles[ty][tx];
      if (!kinds.includes(kind)) continue;
      if (kind === T_BUSH && world.bushRegrow.has(`${tx},${ty}`)) continue;
      const c = tileCenter(tx, ty);
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < bestD) {
        bestD = d;
        best = { tx, ty, kind, dist: d };
      }
    }
  }
  return best;
}

function gatherYield(world, kind) {
  const p = world.player;
  if (kind === T_TREE) {
    p.wood += 2;
    world.gathered += 2;
    addScore(world, 4);
    pushMessage(world, '+2 Wood');
    burst(world, p.x, p.y - 6, '#8a5a2b', 8);
  } else if (kind === T_ROCK) {
    p.stone += 2;
    world.gathered += 2;
    addScore(world, 4);
    pushMessage(world, '+2 Stone');
    burst(world, p.x, p.y - 6, '#9aa0a8', 8);
  } else if (kind === T_BUSH) {
    p.berry += 3;
    world.gathered += 3;
    addScore(world, 6);
    pushMessage(world, '+3 Berries');
    burst(world, p.x, p.y - 6, '#d94f6a', 8);
  }
}

function tryGather(world, dt) {
  const p = world.player;
  // Find the closest gatherable in range and work on it.
  const target = nearestResource(world, [T_TREE, T_ROCK, T_BUSH], GATHER_RANGE + TILE);
  if (!target) {
    p.gatherTarget = null;
    p.gatherProgress = 0;
    return;
  }
  if (!p.gatherTarget || p.gatherTarget.tx !== target.tx || p.gatherTarget.ty !== target.ty) {
    p.gatherTarget = { tx: target.tx, ty: target.ty, kind: target.kind };
    p.gatherProgress = 0;
  }
  p.gatherProgress += dt;
  p.swing = Math.min(1, p.gatherProgress / GATHER_TIME);
  const c = tileCenter(target.tx, target.ty);
  p.fx = c.x - p.x;
  p.fy = c.y - p.y;
  const len = Math.hypot(p.fx, p.fy) || 1;
  p.fx /= len;
  p.fy /= len;
  if (p.gatherProgress >= GATHER_TIME) {
    gatherYield(world, target.kind);
    if (target.kind === T_TREE || target.kind === T_ROCK) {
      world.tiles[target.ty][target.tx] = T_GRASS;
    } else {
      world.bushRegrow.set(`${target.tx},${target.ty}`, 45);
    }
    p.gatherTarget = null;
    p.gatherProgress = 0;
    p.swing = 0;
  }
}

function freeTileNear(world, x, y) {
  // The nearest walkable tile centre to a point, for building.
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  for (let r = 0; r <= 2; r += 1) {
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const nx = tx + dx;
        const ny = ty + dy;
        if (nx < 1 || ny < 1 || nx >= COLS - 1 || ny >= ROWS - 1) continue;
        if (world.tiles[ny][nx] === T_GRASS && !tileBlocked(world, nx, ny)) {
          return { tx: nx, ty: ny };
        }
      }
    }
  }
  return null;
}

function canAfford(player, cost) {
  return Object.entries(cost).every(([key, amount]) => player[key] >= amount);
}

function pay(player, cost) {
  for (const [key, amount] of Object.entries(cost)) player[key] -= amount;
}

/**
 * After a structure is raised, the player may be standing on its tile (the
 * autopilot walks close to build). Nudge them out until their circle clears
 * every blocked tile, so they can never be wedged inside a new campfire or
 * fence.
 */
function pushPlayerOutOf(world, tx, ty) {
  const p = world.player;
  const c = tileCenter(tx, ty);
  let dx = p.x - c.x;
  let dy = p.y - c.y;
  let d = Math.hypot(dx, dy);
  if (d < 0.01) {
    dx = 1;
    dy = 0;
    d = 1;
  }
  for (let step = 0; step < 30; step += 1) {
    if (!circleHitsBlocked(world, p.x, p.y, PLAYER_RADIUS)) return;
    p.x += (dx / d) * 2;
    p.y += (dy / d) * 2;
  }
}

export function tryBuildAt(world, what, tx, ty) {
  // Build on one exact tile (used by the screenshot autopilot): the tile must be
  // open grass and the player must be able to afford it.
  const p = world.player;
  if (tx < 1 || ty < 1 || tx >= COLS - 1 || ty >= ROWS - 1) return false;
  if (world.tiles[ty][tx] !== T_GRASS || tileBlocked(world, tx, ty)) return false;
  if (what === 'campfire') {
    if (world.campfire || !canAfford(p, COST_CAMPFIRE)) return false;
    pay(p, COST_CAMPFIRE);
    const c = tileCenter(tx, ty);
    world.campfire = { tx, ty, x: c.x, y: c.y, lit: true };
    world.built += 1;
    addScore(world, 25);
    pushMessage(world, 'Campfire built! Its light keeps wolves away.');
    burst(world, c.x, c.y, '#ffb347', 14, 80);
    pushPlayerOutOf(world, tx, ty);
    return true;
  }
  if (what === 'fence') {
    if (!canAfford(p, COST_FENCE)) return false;
    pay(p, COST_FENCE);
    const c = tileCenter(tx, ty);
    world.fences.push({ tx, ty, x: c.x, y: c.y });
    world.built += 1;
    addScore(world, 10);
    pushMessage(world, 'Fence raised. Wolves cannot pass it.');
    burst(world, c.x, c.y, '#b08954', 8, 60);
    pushPlayerOutOf(world, tx, ty);
    return true;
  }
  return false;
}

export function tryBuild(world, what) {
  const p = world.player;
  if (what === 'campfire') {
    if (world.campfire) {
      pushMessage(world, 'The campfire is already burning.');
      return false;
    }
    if (!canAfford(p, COST_CAMPFIRE)) {
      pushMessage(world, 'Campfire needs 5 wood and 3 stone.');
      return false;
    }
    const spot = freeTileNear(world, p.x + p.fx * TILE, p.y + p.fy * TILE);
    if (!spot) {
      pushMessage(world, 'No clear ground to build on here.');
      return false;
    }
    pay(p, COST_CAMPFIRE);
    const c = tileCenter(spot.tx, spot.ty);
    world.campfire = { tx: spot.tx, ty: spot.ty, x: c.x, y: c.y, lit: true };
    world.built += 1;
    addScore(world, 25);
    pushMessage(world, 'Campfire built! Its light keeps wolves away.');
    burst(world, c.x, c.y, '#ffb347', 14, 80);
    pushPlayerOutOf(world, spot.tx, spot.ty);
    return true;
  }
  if (what === 'fence') {
    if (!canAfford(p, COST_FENCE)) {
      pushMessage(world, 'A fence needs 4 wood.');
      return false;
    }
    const spot = freeTileNear(world, p.x + p.fx * TILE, p.y + p.fy * TILE);
    if (!spot) {
      pushMessage(world, 'No clear ground to build on here.');
      return false;
    }
    pay(p, COST_FENCE);
    const c = tileCenter(spot.tx, spot.ty);
    world.fences.push({ tx: spot.tx, ty: spot.ty, x: c.x, y: c.y });
    world.built += 1;
    addScore(world, 10);
    pushMessage(world, 'Fence raised. Wolves cannot pass it.');
    burst(world, c.x, c.y, '#b08954', 8, 60);
    pushPlayerOutOf(world, spot.tx, spot.ty);
    return true;
  }
  return false;
}

function eat(world, food) {
  const p = world.player;
  if (food === 'berry' && p.berry > 0) {
    p.berry -= 1;
    p.hunger = Math.min(100, p.hunger + BERRY_FOOD);
    pushMessage(world, 'Ate a berry. (+12 hunger)');
    return true;
  }
  if (food === 'meat' && p.meat > 0) {
    p.meat -= 1;
    p.hunger = Math.min(100, p.hunger + MEAT_FOOD);
    pushMessage(world, 'Ate smoked meat. (+22 hunger)');
    return true;
  }
  return false;
}

function spawnWolf(world) {
  // Wolves slip in from the valley edge, away from the campfire.
  const edge = rangeInt(world.random, 0, 3);
  let x;
  let y;
  if (edge === 0) { x = range(world.random, 40, COLS * TILE - 40); y = 20; }
  else if (edge === 1) { x = range(world.random, 40, COLS * TILE - 40); y = ROWS * TILE - 20; }
  else if (edge === 2) { x = 20; y = range(world.random, 40, ROWS * TILE - 40); }
  else { x = COLS * TILE - 20; y = range(world.random, 40, ROWS * TILE - 40); }
  if (world.campfire && Math.hypot(x - world.campfire.x, y - world.campfire.y) < 220) return;
  world.wolves.push({
    x, y,
    hp: WOLF_HP,
    biteTimer: 0,
    howl: 0,
    seed: world.random(),
  });
  pushMessage(world, 'A wolf slips out of the dark…');
}

function updateWolves(world, dt) {
  const p = world.player;
  const night = isNight(world);
  if (night) {
    const maxWolves = Math.min(2 + world.day, 6);
    world.spawnTimer -= dt;
    if (world.wolves.length < maxWolves && world.spawnTimer <= 0) {
      spawnWolf(world);
      world.spawnTimer = 14;
    }
  }
  for (const wolf of world.wolves) {
    wolf.biteTimer -= dt;
    const dx = p.x - wolf.x;
    const dy = p.y - wolf.y;
    const dist = Math.hypot(dx, dy) || 1;
    // A lit campfire drives wolves back.
    const fire = world.campfire;
    const fireDist = fire ? Math.hypot(wolf.x - fire.x, wolf.y - fire.y) : Infinity;
    let vx = (dx / dist) * WOLF_SPEED;
    let vy = (dy / dist) * WOLF_SPEED;
    if (fire && fireDist < CAMPFIRE_WOLF_RADIUS) {
      vx = -vx * 1.2;
      vy = -vy * 1.2;
    }
    // Wolves cannot cross fences or water or trees.
    const nx = wolf.x + vx * dt;
    const ny = wolf.y + vy * dt;
    if (!circleHitsBlocked(world, nx, wolf.y, 10)) wolf.x = nx;
    if (!circleHitsBlocked(world, wolf.x, ny, 10)) wolf.y = ny;
    if (dist < PLAYER_RADIUS + 14 && wolf.biteTimer <= 0) {
      p.health -= WOLF_BITE;
      p.hurtTimer = 0.5;
      world.shake = 0.35;
      wolf.biteTimer = WOLF_BITE_COOLDOWN;
      pushMessage(world, 'A wolf bites you! (-10 health)');
      burst(world, p.x, p.y, '#c0392b', 10);
      if (p.health <= 0) {
        p.health = 0;
        endGame(world);
        return;
      }
    }
  }
  // At dawn the pack melts back into the trees.
  if (!night && world.wolves.length > 0 && world.dayFrac < 0.1) {
    world.wolves = [];
    pushMessage(world, 'Dawn breaks. The wolves are gone.');
  }
}

function attack(world) {
  const p = world.player;
  if (p.attackTimer > 0) return;
  p.attackTimer = ATTACK_COOLDOWN;
  p.swing = 1;
  const px = p.x + p.fx * ATTACK_RANGE * 0.6;
  const py = p.y + p.fy * ATTACK_RANGE * 0.6;
  let hit = false;
  for (const wolf of world.wolves) {
    const dx = wolf.x - p.x;
    const dy = wolf.y - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist > ATTACK_RANGE + 14) continue;
    const angle = Math.atan2(dy, dx);
    const facing = Math.atan2(p.fy, p.fx);
    let diff = angle - facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > ATTACK_ARC) continue;
    wolf.hp -= AXE_DAMAGE;
    hit = true;
    burst(world, wolf.x, wolf.y, '#e74c3c', 8);
    if (wolf.hp <= 0) {
      world.wolves = world.wolves.filter((w) => w !== wolf);
      world.wolvesSlain += 1;
      p.meat += 2;
      addScore(world, 25);
      pushMessage(world, 'Wolf driven off! +2 meat.');
      burst(world, wolf.x, wolf.y, '#7f8c8d', 14, 90);
    }
  }
  if (!hit) {
    // A swing at nothing still stirs the air; a swing at a tree gathers.
    const target = nearestResource(world, [T_TREE, T_ROCK, T_BUSH], ATTACK_RANGE + TILE);
    if (target) {
      p.gatherTarget = { tx: target.tx, ty: target.ty, kind: target.kind };
      p.gatherProgress = GATHER_TIME;
      tryGather(world, 0);
    }
  }
  void px;
  void py;
}

function endGame(world) {
  world.over = true;
  world.screen = SCREEN_OVER;
  pushMessage(world, `You fell on day ${world.day}. The valley keeps your story.`);
}

function winGame(world) {
  world.won = true;
  world.screen = SCREEN_WIN;
  addScore(world, 200);
  pushMessage(world, 'Three dawns survived — Emberfall Vale is yours!');
}

/**
 * One fixed step of the simulation. `input` is {mx, my, gather, attack, build,
 * eat} where mx/my are -1..1 movement, build is 'campfire' | 'fence' | null and
 * eat is 'berry' | 'meat' | null. Returns EVENT_OVER | EVENT_WIN, or 0.
 */
export function stepWorld(world, input, dt = STEP) {
  if (world.screen === SCREEN_TITLE || world.over || world.won) return 0;
  const p = world.player;
  world.time += dt;
  const prevFrac = world.dayFrac;
  world.dayFrac += dt / DAY_LENGTH;
  if (world.dayFrac >= 1) {
    world.dayFrac -= 1;
    world.day += 1;
    pushMessage(world, `Day ${world.day} dawns.`);
    addScore(world, 100);
    if (world.day > WIN_DAY && !world.won) {
      winGame(world);
      return EVENT_WIN;
    }
  }
  void prevFrac;

  // Movement, blocked by trees, rocks, water, fences and the campfire.
  const mx = input.mx || 0;
  const my = input.my || 0;
  const len = Math.hypot(mx, my);
  p.moving = len > 0.01;
  if (p.moving) {
    const nx = p.x + (mx / len) * PLAYER_SPEED * dt;
    const ny = p.y + (my / len) * PLAYER_SPEED * dt;
    p.fx = mx / len;
    p.fy = my / len;
    if (!circleHitsBlocked(world, nx, p.y, PLAYER_RADIUS)) p.x = nx;
    if (!circleHitsBlocked(world, p.x, ny, PLAYER_RADIUS)) p.y = ny;
    p.x = Math.max(PLAYER_RADIUS, Math.min(COLS * TILE - PLAYER_RADIUS, p.x));
    p.y = Math.max(PLAYER_RADIUS, Math.min(ROWS * TILE - PLAYER_RADIUS, p.y));
  }

  if (input.gather) tryGather(world, dt);
  else {
    p.gatherTarget = null;
    p.gatherProgress = 0;
    if (p.swing > 0) p.swing = Math.max(0, p.swing - dt * 3);
  }
  if (input.attack) attack(world);
  if (input.build) tryBuild(world, input.build);
  if (input.eat) eat(world, input.eat);

  p.attackTimer = Math.max(0, p.attackTimer - dt);
  p.hurtTimer = Math.max(0, p.hurtTimer - dt);
  world.shake = Math.max(0, world.shake - dt);

  // Hunger and health.
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN * dt);
  if (p.hunger <= 0) {
    p.health -= STARVE_DAMAGE * dt;
    if (world.time - world.starveWarnedAt > 20) {
      world.starveWarnedAt = world.time;
      pushMessage(world, 'You are starving! Eat berries (Q) or meat (F).');
    }
  }
  const fire = world.campfire;
  if (fire && Math.hypot(p.x - fire.x, p.y - fire.y) < 110) {
    p.health = Math.min(100, p.health + CAMPFIRE_HEAL * dt);
  }
  if (p.health <= 0) {
    p.health = 0;
    endGame(world);
    return EVENT_OVER;
  }

  // Berry bushes regrow.
  for (const [key, timer] of [...world.bushRegrow.entries()]) {
    const left = timer - dt;
    if (left <= 0) world.bushRegrow.delete(key);
    else world.bushRegrow.set(key, left);
  }

  // Particles.
  for (const part of world.particles) {
    part.life -= dt;
    part.x += part.vx * dt;
    part.y += part.vy * dt;
    part.vy += 40 * dt;
  }
  world.particles = world.particles.filter((part) => part.life > 0);
  // Campfire smoke, a couple of wisps a second.
  if (fire && world.random() < dt * 2) {
    world.particles.push({
      x: fire.x + (world.random() - 0.5) * 8,
      y: fire.y - 10,
      vx: (world.random() - 0.5) * 6,
      vy: -22 - world.random() * 10,
      life: 1.6,
      max: 1.6,
      color: 'rgba(200,200,200,0.35)',
      size: 5 + world.random() * 4,
    });
  }

  updateWolves(world, dt);
  if (world.over) return EVENT_OVER;
  if (world.won) return EVENT_WIN;
  return 0;
}

export function startGame(world) {
  world.screen = SCREEN_PLAY;
  pushMessage(world, 'The valley is yours. Survive three dawns!');
}

// Exposed for the screenshot autopilot and for tests.
export const debug = { nearestResource, freeTileNear, tileCenter };
