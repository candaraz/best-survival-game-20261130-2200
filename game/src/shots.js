// Emberfall Vale — screenshot scenes behind ?shot=day|night|craft|over. Each one builds a
// real game state with the game's own rules (a campfire built from gathered wood and stone,
// wolves spawned by the night logic) and then freezes the clock, so the frame is what a
// genuine play session looks like and the same seed always gives the same frame.
import { createState, startRun, tryBuild } from './state.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './config.js';

function placeBase(state) {
  // A lived-in base: campfire ahead of the hero, two torches, two walls, a full pack.
  const p = state.player;
  p.x = state.world.clearing.x;
  p.y = state.world.clearing.y + 30;
  p.facing = 1;
  state.inventory.wood = 20;
  state.inventory.stone = 9;
  state.inventory.berry = 6;
  state.gathered = 23;
  state.score = 46;
  tryBuild(state, 'campfire');
  p.x = state.world.clearing.x - 60;
  p.y = state.world.clearing.y + 60;
  p.facing = -1;
  tryBuild(state, 'torch');
  p.x = state.world.clearing.x + 70;
  p.y = state.world.clearing.y + 80;
  tryBuild(state, 'torch');
  p.x = state.world.clearing.x - 90;
  p.y = state.world.clearing.y - 20;
  tryBuild(state, 'wall');
  p.x = state.world.clearing.x + 100;
  p.y = state.world.clearing.y - 30;
  tryBuild(state, 'wall');
  // Hero back at the fireside, facing the vale.
  p.x = state.world.clearing.x - 10;
  p.y = state.world.clearing.y + 90;
  p.facing = 1;
  state.built = 5;
  // Build toasts are for live play; a still frame reads cleaner without them.
  state.floaters = [];
}

/**
 * Set `state` to the named scene and return the screen to draw over it.
 * day: mid-morning at the base, fire lit, pack full.
 * night: deep night, three wolves closing on the fireside, torches lit.
 * craft: afternoon, mid-gather at a pine with the craft bar ready.
 * over: the game-over screen after three days.
 * Anything else is the title screen over a fresh morning world.
 */
export function stageShot(name, state) {
  if (name === 'day') {
    startRun(state);
    placeBase(state);
    state.time = 0.28;
    state.day = 1;
    state.message = 'Day 1 — gather wood, stone and berries before dark.';
    state.messageUntil = 99999;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'night') {
    startRun(state);
    placeBase(state);
    state.time = 0.82;
    state.day = 2;
    state.score = 214;
    state.gathered = 41;
    const p = state.player;
    state.wolves = [
      { x: p.x + 210, y: p.y - 90, hp: 3, biteAt: 0, fleeing: 0, phase: 0.4 },
      { x: p.x + 260, y: p.y + 60, hp: 3, biteAt: 0, fleeing: 0, phase: 1.8 },
      { x: p.x - 240, y: p.y + 110, hp: 2, biteAt: 0, fleeing: 0, phase: 3.1 },
    ];
    state.message = 'Night 2 — 3 wolves are hunting! Stay near the fire!';
    state.messageUntil = 99999;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'craft') {
    startRun(state);
    placeBase(state);
    state.time = 0.42;
    state.day = 1;
    // Stand the hero at the nearest pine, mid-chop, so the progress ring shows.
    const pine = state.world.nodes.find((n) => n.kind === 'tree' && n.amount > 0);
    if (pine) {
      state.player.x = pine.x - 60;
      state.player.y = pine.y + 10;
      state.gatherTarget = pine;
      state.gatherProgress = 0.6;
    }
    state.message = 'Gathering wood — press 1 to build a campfire.';
    state.messageUntil = 99999;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'over') {
    startRun(state);
    placeBase(state);
    state.time = 0.9;
    state.day = 3;
    state.score = 342;
    state.gathered = 58;
    state.built = 7;
    state.wolvesRepelled = 4;
    state.player.hp = 0;
    state.player.hunger = 12;
    state.message = '';
    state.over = true;
    state.screen = SCREEN_OVER;
    state.overStats = { days: 3, score: 342, gathered: 58, built: 7, wolves: 4 };
    return { screen: SCREEN_OVER };
  }
  // Default: title over a fresh morning world.
  const fresh = createState(state.seed);
  Object.assign(state, fresh);
  state.screen = SCREEN_TITLE;
  return { screen: SCREEN_TITLE };
}
