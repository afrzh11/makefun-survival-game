// Emberfall Vale — the game loop. Runs the simulation on a fixed step, draws
// every frame, and stages a screenshot scene instead when ?shot= is given.
// ?seed=N fixes the world. ?shot=start|gather|night|shelter stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for
// a screenshot.
import { CANVAS_H, CANVAS_W, STEP } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { render } from './render.js';
import {
  SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, createWorld, isNight,
  startGame, stepWorld,
} from './world.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 1) || 1;
const shot = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');
const world = createWorld(seed);
const { input, poll, consume } = createInput(canvas);
const audio = createAudio();

function announce(text) {
  const status = document.getElementById('status');
  if (status) status.textContent = text;
}

if (shot) {
  const staged = stageShot(shot, world);
  world.screen = staged.screen;
  render(ctx, world);
  render(ctx, world);
  window.__shotReady = true;
} else {
  let last = performance.now();
  let acc = 0;
  // Sounds keyed off what changed since the last frame.
  let prev = { wood: 0, stone: 0, berry: 0, meat: 0, wolves: 0, fire: false, health: 100 };

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    acc += dt;
    poll();
    // Aim the axe at the mouse while clicking.
    if (input.aimX !== undefined && input.mouse.down) {
      const p = world.player;
      const dx = input.aimX - p.x;
      const dy = input.aimY - p.y;
      const len = Math.hypot(dx, dy) || 1;
      p.fx = dx / len;
      p.fy = dy / len;
    }
    if (input.start && (world.screen === SCREEN_TITLE || world.screen === SCREEN_WIN)) {
      audio.unlock();
      if (world.screen === SCREEN_TITLE) startGame(world);
      else world.screen = SCREEN_PLAY;
      announce('The valley is yours. Survive three dawns!');
    }
    if (input.restart && (world.screen === SCREEN_OVER || world.screen === SCREEN_WIN)) {
      const keepSeed = world.seed;
      const fresh = createWorld(keepSeed);
      Object.assign(world, fresh);
      startGame(world);
      announce('A new day in Emberfall Vale.');
    }
    let guard = 0;
    while (acc >= STEP && guard < 8) {
      const before = world.wolves.length;
      stepWorld(world, input, STEP);
      acc -= STEP;
      guard += 1;
      void before;
    }
    if (guard === 8) acc = 0;
    // Sounds from what changed.
    const p = world.player;
    if (p.wood > prev.wood || p.stone > prev.stone || p.berry > prev.berry) audio.pickup();
    if (p.meat > prev.meat) audio.pickup();
    if (!prev.fire && world.campfire) audio.build();
    if (world.wolves.length > prev.wolves) audio.wolf();
    if (p.health < prev.health) audio.hurt();
    prev = {
      wood: p.wood, stone: p.stone, berry: p.berry, meat: p.meat,
      wolves: world.wolves.length, fire: Boolean(world.campfire), health: p.health,
    };
    if (world.screen === SCREEN_TITLE) announce('Emberfall Vale. Press Enter to begin.');
    else if (world.screen === SCREEN_OVER) announce('You fell. Press R to try again.');
    else if (world.screen === SCREEN_WIN) announce('Three dawns survived!');
    else if (isNight(world)) announce(`Night of day ${world.day}. Wolves hunt.`);
    render(ctx, world);
    consume();
  }
  requestAnimationFrame(frame);
}
