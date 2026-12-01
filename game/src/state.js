// Emberfall Vale — game state and rules. One clear job: everything that changes while you
// play — the clock, hunger and health, gathering, crafting, the wolves, and the score —
// with no drawing and no input handling in here.
import {
  AXE_RANGE,
  CAMPFIRE_HEAL,
  CAMPFIRE_LIGHT,
  COST_CAMPFIRE,
  COST_TORCH,
  COST_WALL,
  DAY_FRACTION,
  DAY_LENGTH,
  DUSK_FRACTION,
  GATHER_RANGE,
  GATHER_SECONDS,
  HUNGER_DRAIN,
  HUNGER_EAT,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  SCORE_PER_DAY,
  SCORE_PER_GATHER,
  SCORE_PER_WOLF,
  STARVE_DRAIN,
  WOLF_BITE,
  WOLF_BITE_COOLDOWN,
  WOLF_HP,
  WORLD_H,
  WORLD_W,
} from './config.js';
import { generateWorld, regrowNode, KIND_BUSH, KIND_ROCK, KIND_TREE } from './world.js';
import { mulberry32 } from './random.js';
import { sfx } from './audio.js';

export const EVENT_NONE = 0;
export const EVENT_DAWN = 1;
export const EVENT_NIGHT = 2;
export const EVENT_OVER = 4;

const WOLF_SPEED = 178;
const WOLF_RADIUS = 18;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** A brand-new run: day 1, morning, empty hands, at the home clearing. */
export function createState(seed) {
  const world = generateWorld(seed);
  return {
    seed,
    world,
    rng: mulberry32(seed * 7919 + 13),
    screen: 'title',
    time: 0.12, // fraction of the day cycle; 0.12 is mid-morning
    day: 1,
    elapsed: 0,
    player: { x: world.spawn.x, y: world.spawn.y, hp: 100, hunger: 100, facing: 1, moving: false, walkPhase: 0, swing: 0 },
    inventory: { wood: 0, stone: 0, berry: 0 },
    structures: [],
    wolves: [],
    floaters: [],
    gathered: 0,
    built: 0,
    wolvesRepelled: 0,
    score: 0,
    gatherTarget: null,
    gatherProgress: 0,
    message: '',
    messageUntil: 0,
    wolvesSpawnedTonight: 0,
    nightAnnounced: false,
    dawnAnnounced: false,
    over: false,
    overStats: null,
  };
}

/** Day (true), dusk, or night, from the cycle clock. */
export function timeOfDay(state) {
  if (state.time < DAY_FRACTION) return 'day';
  if (state.time < DUSK_FRACTION) return 'dusk';
  return 'night';
}

/** 0 = noon-bright … 1 = deep night, for the lighting overlay. */
export function darkness(state) {
  const t = state.time;
  if (t < DAY_FRACTION - 0.06) return 0;
  if (t < DAY_FRACTION) return (t - (DAY_FRACTION - 0.06)) / 0.06 * 0.45;
  if (t < DUSK_FRACTION) return 0.45 + ((t - DAY_FRACTION) / (DUSK_FRACTION - DAY_FRACTION)) * 0.5;
  return 0.95;
}

function say(state, text, seconds) {
  state.message = text;
  state.messageUntil = state.elapsed + seconds;
}

function floater(state, x, y, text, color) {
  state.floaters.push({ x, y, text, color, life: 1.2 });
}

function nearestNode(state) {
  let best = null;
  let bestDist = GATHER_RANGE;
  for (const node of state.world.nodes) {
    if (node.amount <= 0) continue;
    const d = distance(state.player, node);
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}

function canAfford(state, cost) {
  return state.inventory.wood >= cost.wood && state.inventory.stone >= cost.stone;
}

function pay(state, cost) {
  state.inventory.wood -= cost.wood;
  state.inventory.stone -= cost.stone;
}

/** What a built structure costs, by kind, for the HUD and the craft buttons. */
export function craftCost(kind) {
  if (kind === 'campfire') return COST_CAMPFIRE;
  if (kind === 'torch') return COST_TORCH;
  return COST_WALL;
}

/** Try to build `kind` just ahead of the player. Returns true when it was built. */
export function tryBuild(state, kind) {
  if (state.screen !== 'play' || state.over) return false;
  const cost = craftCost(kind);
  if (!canAfford(state, cost)) {
    say(state, `Need ${cost.wood} wood${cost.stone ? ` and ${cost.stone} stone` : ''} for a ${kind}.`, 2);
    return false;
  }
  const p = state.player;
  const bx = clamp(p.x + p.facing * 46, 40, WORLD_W - 40);
  const by = clamp(p.y + 30, 40, WORLD_H - 40);
  if (kind === 'campfire' && state.structures.some((s) => s.kind === 'campfire' && distance(s, { x: bx, y: by }) < 60)) {
    say(state, 'Too close to another campfire.', 2);
    return false;
  }
  pay(state, cost);
  state.structures.push({ kind, x: bx, y: by, lit: true, flame: Math.random() * 10 });
  state.built += 1;
  state.score += 5;
  floater(state, bx, by - 30, kind === 'campfire' ? 'Campfire built!' : kind === 'torch' ? 'Torch lit!' : 'Wall raised!', '#ffd98a');
  sfx.build();
  return true;
}

/** Eat one berry from the pack. Returns true when one was eaten. */
export function tryEat(state) {
  if (state.screen !== 'play' || state.over) return false;
  if (state.inventory.berry <= 0) {
    say(state, 'No berries — gather some from the red bushes.', 2);
    return false;
  }
  if (state.player.hunger >= 100) {
    say(state, 'Already full.', 1.5);
    return false;
  }
  state.inventory.berry -= 1;
  state.player.hunger = Math.min(100, state.player.hunger + HUNGER_EAT);
  floater(state, state.player.x, state.player.y - 34, '+hunger', '#ff9db1');
  sfx.eat();
  return true;
}

/** Swing the axe at the nearest wolf in reach. Returns true when a wolf was hit. */
export function trySwing(state) {
  if (state.screen !== 'play' || state.over) return false;
  const p = state.player;
  if (p.swing > 0) return false;
  let best = null;
  let bestDist = AXE_RANGE;
  for (const wolf of state.wolves) {
    const d = distance(p, wolf);
    if (d < bestDist) {
      bestDist = d;
      best = wolf;
    }
  }
  if (!best) return false;
  p.swing = 0.28;
  best.hp -= 1;
  best.x += ((best.x - p.x) / (bestDist || 1)) * 90;
  best.y += ((best.y - p.y) / (bestDist || 1)) * 90;
  best.fleeing = 1.6;
  sfx.chop();
  if (best.hp <= 0) {
    state.wolves = state.wolves.filter((w) => w !== best);
    state.wolvesRepelled += 1;
    state.score += SCORE_PER_WOLF;
    floater(state, best.x, best.y - 20, 'Wolf driven off! +15', '#ffd98a');
    sfx.wolfDie();
  }
  return true;
}

function spawnWolves(state) {
  const count = 2 + Math.min(4, state.day);
  const p = state.player;
  for (let i = 0; i < count; i += 1) {
    const angle = state.rng() * Math.PI * 2;
    const dist = 520 + state.rng() * 260;
    state.wolves.push({
      x: clamp(p.x + Math.cos(angle) * dist, 40, WORLD_W - 40),
      y: clamp(p.y + Math.sin(angle) * dist, 40, WORLD_H - 40),
      hp: WOLF_HP,
      biteAt: 0,
      fleeing: 0,
      phase: state.rng() * Math.PI * 2,
    });
  }
  state.wolvesSpawnedTonight = count;
  sfx.wolfHowl();
  say(state, `Night ${state.day} — ${count} wolves are hunting! Stay near the fire!`, 4);
}

function updateWolves(state, dt) {
  const p = state.player;
  const fires = state.structures.filter((s) => s.kind === 'campfire' || s.kind === 'torch');
  for (const wolf of state.wolves) {
    if (wolf.fleeing > 0) {
      wolf.fleeing -= dt;
      const away = Math.atan2(wolf.y - p.y, wolf.x - p.x);
      wolf.x = clamp(wolf.x + Math.cos(away) * WOLF_SPEED * 1.25 * dt, 30, WORLD_W - 30);
      wolf.y = clamp(wolf.y + Math.sin(away) * WOLF_SPEED * 1.25 * dt, 30, WORLD_H - 30);
      continue;
    }
    const d = distance(wolf, p);
    // A lit campfire holds the pack at bay: wolves circle its light, never entering it.
    const nearFire = fires.some((f) => distance(p, f) < (f.kind === 'campfire' ? CAMPFIRE_LIGHT : 70) && distance(wolf, f) < (f.kind === 'campfire' ? CAMPFIRE_LIGHT : 70));
    if (nearFire && d > 60) {
      const orbit = Math.atan2(wolf.y - p.y, wolf.x - p.x) + dt * 0.9;
      const radius = 150;
      wolf.x = clamp(p.x + Math.cos(orbit) * radius, 30, WORLD_W - 30);
      wolf.y = clamp(p.y + Math.sin(orbit) * radius, 30, WORLD_H - 30);
      continue;
    }
    const angle = Math.atan2(p.y - wolf.y, p.x - wolf.x);
    wolf.x = clamp(wolf.x + Math.cos(angle) * WOLF_SPEED * dt, 30, WORLD_W - 30);
    wolf.y = clamp(wolf.y + Math.sin(angle) * WOLF_SPEED * dt, 30, WORLD_H - 30);
    if (d < 34 && state.elapsed - wolf.biteAt > WOLF_BITE_COOLDOWN) {
      wolf.biteAt = state.elapsed;
      p.hp -= WOLF_BITE;
      p.x = clamp(p.x + Math.cos(angle) * 26, 30, WORLD_W - 30);
      p.y = clamp(p.y + Math.sin(angle) * 26, 30, WORLD_H - 30);
      floater(state, p.x, p.y - 36, `-${WOLF_BITE} HP`, '#ff6b6b');
      sfx.hurt();
    }
  }
}

function endGame(state) {
  state.over = true;
  state.screen = 'over';
  state.overStats = {
    days: state.day,
    score: state.score,
    gathered: state.gathered,
    built: state.built,
    wolves: state.wolvesRepelled,
  };
  sfx.gameOver();
}

/** Advance the world `dt` seconds. `move` is {x, y} in [-1, 1]. Returns an event bitmask. */
export function step(state, dt, move) {
  if (state.screen !== 'play' || state.over) return EVENT_NONE;
  let events = EVENT_NONE;
  state.elapsed += dt;
  const wasDay = timeOfDay(state) === 'day';
  state.time += dt / DAY_LENGTH;
  if (state.time >= 1) {
    state.time -= 1;
    state.day += 1;
    state.score += SCORE_PER_DAY;
    state.nightAnnounced = false;
    state.dawnAnnounced = false;
    events |= EVENT_DAWN;
    // Dawn regrowth: the vale replenishes what was taken.
    const rng = state.rng;
    for (let i = 0; i < 5; i += 1) {
      const kind = [KIND_TREE, KIND_ROCK, KIND_BUSH][i % 3];
      const node = regrowNode(rng, kind, 3);
      if (node) state.world.nodes.push(node);
    }
    say(state, `Day ${state.day} — the vale wakes. Gather, build, eat.`, 4);
    sfx.dawn();
  }
  const tod = timeOfDay(state);
  if (tod === 'night' && !state.nightAnnounced) {
    state.nightAnnounced = true;
    events |= EVENT_NIGHT;
    spawnWolves(state);
    sfx.night();
  }
  if (tod === 'day' && !wasDay && !state.dawnAnnounced) {
    state.dawnAnnounced = true;
    state.wolves = [];
  }

  // Movement.
  const p = state.player;
  const mx = clamp(move.x, -1, 1);
  const my = clamp(move.y, -1, 1);
  const len = Math.hypot(mx, my);
  p.moving = len > 0.1;
  if (p.moving) {
    const nx = mx / (len || 1);
    const ny = my / (len || 1);
    p.x = clamp(p.x + nx * PLAYER_SPEED * dt, PLAYER_RADIUS, WORLD_W - PLAYER_RADIUS);
    p.y = clamp(p.y + ny * PLAYER_SPEED * dt, PLAYER_RADIUS, WORLD_H - PLAYER_RADIUS);
    p.facing = nx < -0.2 ? -1 : nx > 0.2 ? 1 : p.facing;
    p.walkPhase += dt * 11;
    state.gatherTarget = null;
    state.gatherProgress = 0;
  }
  if (p.swing > 0) p.swing -= dt;

  // Hunger, starvation, campfire warmth.
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN * dt);
  if (p.hunger <= 0) p.hp -= STARVE_DRAIN * dt;
  const nearFire = state.structures.some((s) => s.kind === 'campfire' && distance(p, s) < CAMPFIRE_LIGHT);
  if (nearFire && p.hp < 100) p.hp = Math.min(100, p.hp + CAMPFIRE_HEAL * dt);

  // Gathering: stand still by a node and hold the work.
  const target = nearestNode(state);
  if (target && !p.moving) {
    if (state.gatherTarget !== target) {
      state.gatherTarget = target;
      state.gatherProgress = 0;
    }
    state.gatherProgress += dt / GATHER_SECONDS;
    if (state.gatherProgress >= 1) {
      state.gatherProgress = 0;
      target.amount -= 1;
      const gained = target.kind === KIND_TREE ? 'wood' : target.kind === KIND_ROCK ? 'stone' : 'berry';
      state.inventory[gained] += 1;
      state.gathered += 1;
      state.score += SCORE_PER_GATHER;
      floater(state, target.x, target.y - 40, `+1 ${gained}`, gained === 'berry' ? '#ff9db1' : '#ffe9a8');
      if (gained === 'berry') sfx.pickup();
      else sfx.chop();
      if (target.amount <= 0) {
        state.world.nodes = state.world.nodes.filter((n) => n !== target);
        state.gatherTarget = null;
      }
    }
  } else {
    state.gatherTarget = null;
    state.gatherProgress = 0;
  }

  if (tod === 'night') updateWolves(state, dt);

  for (const floaterItem of state.floaters) floaterItem.life -= dt;
  state.floaters = state.floaters.filter((f) => f.life > 0);

  if (p.hp <= 0) {
    p.hp = 0;
    endGame(state);
    events |= EVENT_OVER;
  }
  return events;
}

/** Start (or restart) a run from the title or game-over screen. */
export function startRun(state) {
  const fresh = createState(state.seed);
  Object.assign(state, fresh);
  state.screen = 'play';
  say(state, 'Day 1 — gather wood, stone and berries before dark.', 5);
}
