// Emberfall Vale — world generation. One clear job: build the vale itself from a seed:
// grass and dirt patches, a pond, flowers and tufts, and the gatherable trees, rocks and
// berry bushes the player lives off. Nothing here moves; state.js owns the living parts.
import { WORLD_W, WORLD_H } from './config.js';
import { mulberry32, randFloat, randInt, randPick } from './random.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';

const POND = { x: 520, y: 430, rx: 210, ry: 150 };
const CLEARING = { x: WORLD_W / 2, y: WORLD_H / 2, r: 190 };

function farFromPondAndClearing(x, y, margin) {
  const pondDx = (x - POND.x) / (POND.rx + margin);
  const pondDy = (y - POND.y) / (POND.ry + margin);
  if (pondDx * pondDx + pondDy * pondDy < 1) return false;
  const clearDx = x - CLEARING.x;
  const clearDy = y - CLEARING.y;
  if (clearDx * clearDx + clearDy * clearDy < (CLEARING.r + margin) * (CLEARING.r + margin)) return false;
  return true;
}

function scatterNode(rng, kind, count, amount, margin) {
  const nodes = [];
  let guard = 0;
  while (nodes.length < count && guard++ < count * 40) {
    const x = randFloat(rng, 70, WORLD_W - 70);
    const y = randFloat(rng, 70, WORLD_H - 70);
    if (!farFromPondAndClearing(x, y, margin)) continue;
    if (nodes.some((n) => (n.x - x) ** 2 + (n.y - y) ** 2 < 90 * 90)) continue;
    nodes.push({ kind, x, y, amount, max: amount, size: randFloat(rng, 0.85, 1.25), sway: randFloat(rng, 0, Math.PI * 2) });
  }
  return nodes;
}

/** Build a fresh vale from `seed`. Returns everything render.js needs to paint the ground. */
export function generateWorld(seed) {
  const rng = mulberry32(seed);
  const grassPatches = [];
  const grassTones = ['#6da34a', '#77ab52', '#649c46', '#7fb25a', '#5f9440'];
  for (let i = 0; i < 130; i += 1) {
    grassPatches.push({
      x: randFloat(rng, 0, WORLD_W),
      y: randFloat(rng, 0, WORLD_H),
      rx: randFloat(rng, 60, 220),
      ry: randFloat(rng, 40, 140),
      color: randPick(rng, grassTones),
    });
  }
  const dirtPatches = [];
  for (let i = 0; i < 46; i += 1) {
    dirtPatches.push({
      x: randFloat(rng, 0, WORLD_W),
      y: randFloat(rng, 0, WORLD_H),
      rx: randFloat(rng, 34, 110),
      ry: randFloat(rng, 24, 70),
      color: randPick(rng, ['#a0804f', '#96784a', '#ab8a58']),
    });
  }
  const flowers = [];
  const flowerColors = ['#e86a8a', '#f2d15c', '#e8e6f0', '#d96a4a', '#b678e8'];
  for (let i = 0; i < 90; i += 1) {
    const x = randFloat(rng, 30, WORLD_W - 30);
    const y = randFloat(rng, 30, WORLD_H - 30);
    if (!farFromPondAndClearing(x, y, 10)) continue;
    flowers.push({ x, y, color: randPick(rng, flowerColors), size: randFloat(rng, 2.5, 4.5) });
  }
  const tufts = [];
  for (let i = 0; i < 320; i += 1) {
    tufts.push({
      x: randFloat(rng, 20, WORLD_W - 20),
      y: randFloat(rng, 20, WORLD_H - 20),
      lean: randFloat(rng, -0.4, 0.4),
      size: randFloat(rng, 5, 10),
    });
  }
  const nodes = [
    ...scatterNode(rng, KIND_TREE, 64, 3, 60),
    ...scatterNode(rng, KIND_ROCK, 38, 3, 50),
    ...scatterNode(rng, KIND_BUSH, 26, 3, 50),
  ];
  // A few landmark pines ring the home clearing so the base reads in every screenshot.
  for (let i = 0; i < 7; i += 1) {
    const angle = (i / 7) * Math.PI * 2 + 0.35;
    nodes.push({
      kind: KIND_TREE,
      x: CLEARING.x + Math.cos(angle) * 235,
      y: CLEARING.y + Math.sin(angle) * 235,
      amount: 3,
      max: 3,
      size: randFloat(rng, 1.05, 1.3),
      sway: randFloat(rng, 0, Math.PI * 2),
    });
  }
  return {
    seed,
    pond: POND,
    clearing: CLEARING,
    grassPatches,
    dirtPatches,
    flowers,
    tufts,
    nodes,
    spawn: { x: CLEARING.x, y: CLEARING.y + 40 },
  };
}

/** A fresh gatherable node of `kind` at a random open spot (dawn regrowth). */
export function regrowNode(rng, kind, amount) {
  let guard = 0;
  while (guard++ < 60) {
    const x = randFloat(rng, 70, WORLD_W - 70);
    const y = randFloat(rng, 70, WORLD_H - 70);
    if (!farFromPondAndClearing(x, y, 55)) continue;
    return { kind, x, y, amount, max: amount, size: randFloat(rng, 0.85, 1.25), sway: randFloat(rng, 0, Math.PI * 2) };
  }
  return null;
}

export { randInt };
