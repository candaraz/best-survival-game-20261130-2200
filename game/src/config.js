// Emberfall Vale — tuning constants. One clear job: every number the game balances on.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2400;
export const WORLD_H = 1800;

export const PLAYER_SPEED = 235; // px per second
export const PLAYER_RADIUS = 20;
export const GATHER_RANGE = 78;
export const GATHER_SECONDS = 0.55;
export const AXE_RANGE = 78;

export const DAY_LENGTH = 110; // seconds per full day/night cycle
export const DAY_FRACTION = 0.55; // of the cycle that is daylight
export const DUSK_FRACTION = 0.64; // daylight ends, night begins

export const HUNGER_DRAIN = 100 / 170; // per second; ~170 s from full to empty
export const HUNGER_EAT = 26; // hunger restored by one berry
export const STARVE_DRAIN = 2.2; // hp per second while hunger is 0
export const CAMPFIRE_HEAL = 2.5; // hp per second near a lit campfire
export const WOLF_BITE = 12;
export const WOLF_BITE_COOLDOWN = 1.1;
export const WOLF_HP = 3;
export const CAMPFIRE_LIGHT = 170; // px radius wolves will not enter
export const TORCH_LIGHT = 110;

export const COST_CAMPFIRE = { wood: 5, stone: 3 };
export const COST_TORCH = { wood: 2, stone: 0 };
export const COST_WALL = { wood: 4, stone: 0 };

export const SCORE_PER_DAY = 100;
export const SCORE_PER_GATHER = 2;
export const SCORE_PER_WOLF = 15;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

export const GAME_NAME = 'EMBERFALL VALE';
export const GAME_TAGLINE = 'Gather by day. Build by dusk. Survive the wolves of the night.';
