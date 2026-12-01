// Emberfall Vale — configuration. A small top-down survival game: one forager,
// one valley, day and night, hunger and health, wood/stone/berry/meat, a campfire
// to build and wolves that come out after dark.
export const TILE = 32;
export const COLS = 40;
export const ROWS = 22;
export const WIDTH = COLS * TILE; // 1280
export const HEIGHT = ROWS * TILE; // 704 (canvas is 1280x720; HUD overlays the edges)
export const CANVAS_W = 1280;
export const CANVAS_H = 720;

export const PLAYER_SPEED = 175; // px per second
export const PLAYER_RADIUS = 12;
export const GATHER_RANGE = 52;
export const GATHER_TIME = 0.55; // seconds of work per yield
export const ATTACK_RANGE = 52;
export const ATTACK_ARC = 1.15; // radians either side of facing
export const ATTACK_COOLDOWN = 0.45;
export const WOLF_SPEED = 98;
export const WOLF_HP = 40;
export const AXE_DAMAGE = 20;
export const WOLF_BITE = 10;
export const WOLF_BITE_COOLDOWN = 1.0;

export const DAY_LENGTH = 150; // seconds per full day/night cycle
export const NIGHT_START = 0.62; // fraction of the cycle when night falls
export const DAY_START_FRAC = 0.04; // a fresh game begins in the early morning

export const HUNGER_DRAIN = 0.55; // hunger points per second
export const STARVE_DAMAGE = 2.2; // hp per second while hunger is 0
export const CAMPFIRE_HEAL = 2.5; // hp per second near a lit campfire
export const CAMPFIRE_LIGHT = 175; // px radius of firelight
export const CAMPFIRE_WOLF_RADIUS = 135; // wolves will not come closer than this
export const PLAYER_LIGHT = 95; // px radius of light carried at night

export const COST_CAMPFIRE = { wood: 5, stone: 3 };
export const COST_FENCE = { wood: 4 };
export const BERRY_FOOD = 12;
export const MEAT_FOOD = 22;

export const STEP = 1 / 60; // fixed simulation step
