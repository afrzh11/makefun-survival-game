// The screenshot scenes behind ?shot=start|gather|night|shelter. Each one plays
// the real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (walk to the nearest tree, rock or bush and gather it,
// build the campfire when it can afford one, swing at any wolf in reach), so the
// frame is what a short game really looks like and the same seed always gives
// the same frame.
import { STEP, TILE } from './config.js';
import {
  SCREEN_PLAY, createWorld, isNight, resetWorld, startGame, stepWorld,
  tryBuildAt,
} from './world.js';
import { debug } from './world.js';

const SAMPLE = STEP;

// Where the autopilot wants to be, and what it does when it gets there.
function autopilot(world, mode) {
  const p = world.player;
  const input = { mx: 0, my: 0, gather: false, attack: false, build: null, eat: null };
  const moveToward = (x, y, stopAt = 6) => {
    const dx = x - p.x;
    const dy = y - p.y;
    const d = Math.hypot(dx, dy);
    if (d <= stopAt) return true;
    input.mx = dx / d;
    input.my = dy / d;
    return false;
  };

  // A wolf in axe range always comes first — but never chase one far from the
  // fire: wolves flee firelight, and a chase across the valley wastes the day.
  let nearWolf = null;
  let nearD = 70;
  for (const wolf of world.wolves) {
    const d = Math.hypot(wolf.x - p.x, wolf.y - p.y);
    if (d < nearD) {
      if (world.campfire && Math.hypot(wolf.x - world.campfire.x, wolf.y - world.campfire.y) > 220) continue;
      nearD = d;
      nearWolf = wolf;
    }
  }
  if (nearWolf) {
    const dx = nearWolf.x - p.x;
    const dy = nearWolf.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    p.fx = dx / d;
    p.fy = dy / d;
    if (d > 40) moveToward(nearWolf.x, nearWolf.y, 30);
    input.attack = true;
    return input;
  }

  // Eat before hunger bites, so a long session does not starve.
  if (p.hunger < 45) {
    if (p.berry > 0) input.eat = 'berry';
    else if (p.meat > 0) input.eat = 'meat';
  }

  // Build the campfire first, on open ground near the middle of the valley.
  if (!world.campfire && p.wood >= 5 && p.stone >= 3) {
    const spot = debug.freeTileNear(world, (20 * TILE), (11 * TILE));
    if (spot) {
      const c = debug.tileCenter(spot.tx, spot.ty);
      const arrived = moveToward(c.x, c.y, 26);
      if (arrived) tryBuildAt(world, 'campfire', spot.tx, spot.ty);
      return input;
    }
  }

  // In shelter mode, raise a fence wall around the fire: any open grass tile
  // within two tiles of it, nearest first, until the wall stands. The target
  // sticks once picked: re-picking every step makes the player ping-pong
  // between two equally near tiles and never arrive.
  if (mode === 'shelter' && world.campfire && world.fences.length < 6 && p.wood >= 4) {
    const fire = world.campfire;
    const targetValid = (t) => t
      && Math.abs(t.tx - fire.tx) <= 2 && Math.abs(t.ty - fire.ty) <= 2
      && world.tiles[t.ty] !== undefined && world.tiles[t.ty][t.tx] === 0
      && !world.fences.some((f) => f.tx === t.tx && f.ty === t.ty);
    if (!targetValid(world.fenceTarget)) {
      let best = null;
      let bestD = Infinity;
      for (let ty = fire.ty - 2; ty <= fire.ty + 2; ty += 1) {
        for (let tx = fire.tx - 2; tx <= fire.tx + 2; tx += 1) {
          if (tx === fire.tx && ty === fire.ty) continue;
          if (ty < 1 || tx < 1 || ty > 20 || tx > 38) continue;
          if (world.tiles[ty][tx] !== 0) continue;
          if (world.fences.some((f) => f.tx === tx && f.ty === ty)) continue;
          const c = debug.tileCenter(tx, ty);
          const d = Math.hypot(c.x - p.x, c.y - p.y);
          if (d < bestD) {
            bestD = d;
            best = { tx, ty };
          }
        }
      }
      world.fenceTarget = best;
    }
    const best = world.fenceTarget;
    if (best) {
      // Stand on a walkable neighbour of the fence tile — the neighbour
      // farthest from the fire, so the player never wedges against the
      // campfire's corner — then raise the fence.
      let stance = null;
      let stanceScore = -1;
      for (const [sx, sy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const nx = best.tx + sx;
        const ny = best.ty + sy;
        if (nx < 1 || ny < 1 || nx > 38 || ny > 20) continue;
        if (world.tiles[ny][nx] !== 0) continue;
        if (world.campfire && world.campfire.tx === nx && world.campfire.ty === ny) continue;
        if (world.fences.some((f) => f.tx === nx && f.ty === ny)) continue;
        const score = Math.hypot(nx - fire.tx, ny - fire.ty);
        if (score > stanceScore) {
          stanceScore = score;
          stance = { tx: nx, ty: ny };
        }
      }
      if (stance) {
        const sc = debug.tileCenter(stance.tx, stance.ty);
        const arrived = moveToward(sc.x, sc.y, 14);
        if (arrived && tryBuildAt(world, 'fence', best.tx, best.ty)) world.fenceTarget = null;
        return input;
      }
      // No stance to build this fence from: gather instead, and try again
      // once the ground around the fire has changed.
    }
  }

  // Gather what the scene still needs. Hunger comes first when the belly is
  // empty; then wood for the camp, then stone, then berries for the road.
  const needWood = mode === 'shelter' ? 34 : 8;
  const needStone = 6;
  const needBerry = 6;
  let kinds = null;
  if (p.hunger < 50 && p.berry < 9) kinds = [3]; // bushes
  else if (p.wood < needWood) kinds = [1]; // trees
  else if (p.stone < needStone) kinds = [2]; // rocks
  else if (p.berry < needBerry) kinds = [3]; // bushes
  else if (mode === 'shelter' && world.fences.length < 6) kinds = [1];
  else if (!world.campfire && (p.wood < 5 || p.stone < 3)) kinds = p.wood < 5 ? [1] : [2];
  if (kinds) {
    const target = debug.nearestResource(world, kinds);
    if (target) {
      const c = debug.tileCenter(target.tx, target.ty);
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < 46) {
        input.gather = true;
        return input;
      }
      moveToward(c.x, c.y, 30);
      return input;
    }
  }

  // Nothing left to do: stand by the fire (or the middle of the valley).
  const home = world.campfire
    ? { x: world.campfire.x + 40, y: world.campfire.y + 30 }
    : { x: 20 * TILE, y: 11 * TILE };
  moveToward(home.x, home.y, 8);
  return input;
}

function runSteps(world, seconds, mode) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const input = autopilot(world, mode);
    stepWorld(world, input, SAMPLE);
    if (world.screen !== SCREEN_PLAY) break;
  }
}

/**
 * Set `world` to the named scene (start, gather, night or shelter; any other
 * name is start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  resetWorld(world, 1);
  if (name === 'gather') {
    startGame(world);
    runSteps(world, 55, 'gather');
    return { screen: SCREEN_PLAY };
  }
  if (name === 'night') {
    startGame(world);
    runSteps(world, 70, 'night');
    // Night falls: the fire is lit, three wolves close in.
    world.dayFrac = 0.68;
    const p = world.player;
    const angles = [0.4, 2.4, 4.2];
    for (const angle of angles) {
      world.wolves.push({
        x: p.x + Math.cos(angle) * 230,
        y: p.y + Math.sin(angle) * 230,
        hp: 40,
        biteTimer: 0,
        howl: 0,
        seed: 0.3 + angle,
      });
    }
    runSteps(world, 9, 'night');
    return { screen: SCREEN_PLAY };
  }
  if (name === 'shelter') {
    startGame(world);
    runSteps(world, 240, 'shelter');
    world.day = 3;
    world.dayFrac = 0.08;
    runSteps(world, 4, 'shelter');
    return { screen: SCREEN_PLAY };
  }
  // start: the title screen over the valley at dawn.
  return { screen: 'title' };
}

export function createShotWorld(seed = 1) {
  return createWorld(seed);
}
