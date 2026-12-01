// Emberfall Vale — rendering. One clear job: paint everything the player sees — the vale,
// its trees and pond, the campfire light at night, the hero, the wolves, and the whole HUD —
// from the state, never changing it.
import {
  CAMPFIRE_LIGHT,
  GAME_NAME,
  GAME_TAGLINE,
  GATHER_RANGE,
  TORCH_LIGHT,
  VIEW_H,
  VIEW_W,
  WORLD_H,
  WORLD_W,
} from './config.js';
import { craftCost, darkness, timeOfDay } from './state.js';
import { KIND_BUSH, KIND_ROCK, KIND_TREE } from './world.js';

const lightCanvas = document.createElement('canvas');
lightCanvas.width = VIEW_W;
lightCanvas.height = VIEW_H;
const lightCtx = lightCanvas.getContext('2d');

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

/** Camera top-left in world space, following the player, clamped to the vale. */
export function cameraFor(state) {
  const p = state.player;
  return {
    x: clamp(p.x - VIEW_W / 2, 0, WORLD_W - VIEW_W),
    y: clamp(p.y - VIEW_H / 2, 0, WORLD_H - VIEW_H),
  };
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTerrain(ctx, world, cam, now) {
  ctx.fillStyle = '#6fae4e';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const patch of world.grassPatches) {
    ctx.fillStyle = patch.color;
    ellipse(ctx, patch.x - cam.x, patch.y - cam.y, patch.rx, patch.ry);
  }
  for (const patch of world.dirtPatches) {
    ctx.fillStyle = patch.color;
    ellipse(ctx, patch.x - cam.x, patch.y - cam.y, patch.rx, patch.ry);
  }
  // The pond: shore ring, deep water, and a moving glint.
  const pond = world.pond;
  ctx.fillStyle = '#c9a86a';
  ellipse(ctx, pond.x - cam.x, pond.y - cam.y, pond.rx + 12, pond.ry + 12);
  ctx.fillStyle = '#3f8fd2';
  ellipse(ctx, pond.x - cam.x, pond.y - cam.y, pond.rx, pond.ry);
  ctx.fillStyle = '#5aa7e0';
  ellipse(ctx, pond.x - cam.x - 20, pond.y - cam.y - 12, pond.rx * 0.62, pond.ry * 0.55);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(pond.x - cam.x + Math.sin(now * 0.7) * 30, pond.y - cam.y, 46, 12, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (const flower of world.flowers) {
    const fx = flower.x - cam.x;
    const fy = flower.y - cam.y;
    if (fx < -10 || fx > VIEW_W + 10 || fy < -10 || fy > VIEW_H + 10) continue;
    ctx.fillStyle = '#3d7a2e';
    ctx.fillRect(fx - 1, fy - 2, 2, 6);
    ctx.fillStyle = flower.color;
    ellipse(ctx, fx, fy - 3, flower.size, flower.size);
    ctx.fillStyle = '#fff7c0';
    ellipse(ctx, fx, fy - 3, flower.size * 0.4, flower.size * 0.4);
  }
  ctx.strokeStyle = '#4e8a38';
  ctx.lineWidth = 1.5;
  for (const tuft of world.tufts) {
    const tx = tuft.x - cam.x;
    const ty = tuft.y - cam.y;
    if (tx < -10 || tx > VIEW_W + 10 || ty < -10 || ty > VIEW_H + 10) continue;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx + tuft.lean * 6, ty - tuft.size);
    ctx.moveTo(tx + 4, ty);
    ctx.lineTo(tx + 4 + tuft.lean * 6, ty - tuft.size * 0.8);
    ctx.moveTo(tx - 4, ty);
    ctx.lineTo(tx - 4 + tuft.lean * 6, ty - tuft.size * 0.7);
    ctx.stroke();
  }
}

function drawTree(ctx, x, y, size, sway, amount, max) {
  const s = size;
  const lean = Math.sin(sway) * 2;
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(x - 4 * s + lean * 0.4, y - 26 * s, 8 * s, 26 * s);
  const layers = [
    { w: 52, y: -22, c: '#2e6b2f' },
    { w: 42, y: -40, c: '#357a33' },
    { w: 30, y: -56, c: '#3f8a39' },
  ];
  for (const layer of layers) {
    ctx.fillStyle = layer.c;
    ctx.beginPath();
    ctx.moveTo(x + lean + layer.w * s / 2, y + layer.y * s + 14 * s);
    ctx.lineTo(x + lean, y + (layer.y - 26) * s);
    ctx.lineTo(x + lean - (layer.w * s) / 2, y + layer.y * s + 14 * s);
    ctx.closePath();
    ctx.fill();
  }
  if (amount < max) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `bold ${Math.round(13 * s)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`${amount}/${max}`, x, y - 78 * s);
  }
}

function drawRock(ctx, x, y, size, amount, max) {
  const s = size;
  ctx.fillStyle = '#8d8d94';
  ctx.beginPath();
  ctx.moveTo(x - 26 * s, y);
  ctx.lineTo(x - 16 * s, y - 24 * s);
  ctx.lineTo(x + 8 * s, y - 28 * s);
  ctx.lineTo(x + 26 * s, y - 8 * s);
  ctx.lineTo(x + 18 * s, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9a9b0';
  ctx.beginPath();
  ctx.moveTo(x - 16 * s, y - 24 * s);
  ctx.lineTo(x + 8 * s, y - 28 * s);
  ctx.lineTo(x + 2 * s, y - 10 * s);
  ctx.lineTo(x - 12 * s, y - 8 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6f6f76';
  ctx.beginPath();
  ctx.moveTo(x - 6 * s, y - 4 * s);
  ctx.lineTo(x + 12 * s, y - 6 * s);
  ctx.lineTo(x + 16 * s, y);
  ctx.lineTo(x - 2 * s, y);
  ctx.closePath();
  ctx.fill();
  if (amount < max) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `bold ${Math.round(13 * s)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`${amount}/${max}`, x, y - 36 * s);
  }
}

function drawBush(ctx, x, y, size, amount, max) {
  const s = size;
  ctx.fillStyle = '#2f6b2a';
  ellipse(ctx, x, y - 10 * s, 26 * s, 18 * s);
  ctx.fillStyle = '#3f8a35';
  ellipse(ctx, x - 8 * s, y - 16 * s, 18 * s, 13 * s);
  ellipse(ctx, x + 10 * s, y - 14 * s, 16 * s, 12 * s);
  ctx.fillStyle = '#e84a5f';
  const berries = Math.max(0, amount);
  const spots = [[-14, -16], [2, -22], [14, -12], [-4, -8], [18, -20]];
  for (let i = 0; i < berries; i += 1) {
    ellipse(ctx, x + spots[i][0] * s, y + spots[i][1] * s, 3.5 * s, 3.5 * s);
  }
  if (amount < max) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `bold ${Math.round(13 * s)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`${amount}/${max}`, x, y - 36 * s);
  }
}

function drawFlame(ctx, x, y, size, now, seed) {
  const flick = 1 + Math.sin(now * 9 + seed) * 0.12 + Math.sin(now * 23 + seed * 2) * 0.06;
  const h = 26 * size * flick;
  ctx.fillStyle = '#ff9d2e';
  ctx.beginPath();
  ctx.moveTo(x - 9 * size, y);
  ctx.quadraticCurveTo(x - 11 * size, y - h * 0.7, x, y - h);
  ctx.quadraticCurveTo(x + 11 * size, y - h * 0.7, x + 9 * size, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(x - 5 * size, y);
  ctx.quadraticCurveTo(x - 6 * size, y - h * 0.45, x, y - h * 0.62);
  ctx.quadraticCurveTo(x + 6 * size, y - h * 0.45, x + 5 * size, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff3b0';
  ellipse(ctx, x, y - h * 0.22, 3 * size, 5 * size);
}

function drawStructure(ctx, structure, cam, now) {
  const x = structure.x - cam.x;
  const y = structure.y - cam.y;
  if (structure.kind === 'campfire') {
    ctx.fillStyle = '#8d8d94';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ellipse(ctx, x + Math.cos(a) * 26, y + Math.sin(a) * 12, 8, 6);
    }
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 14, y + 2);
    ctx.lineTo(x + 14, y - 4);
    ctx.moveTo(x + 14, y + 2);
    ctx.lineTo(x - 14, y - 4);
    ctx.stroke();
    drawFlame(ctx, x, y - 2, 1.15, now, structure.x);
  } else if (structure.kind === 'torch') {
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(x - 3, y - 34, 6, 34);
    ctx.fillStyle = '#8d8d94';
    ctx.fillRect(x - 6, y - 40, 12, 8);
    drawFlame(ctx, x, y - 38, 0.7, now, structure.y);
  } else {
    // Wall: three upright logs bound with rope.
    ctx.fillStyle = '#7a5230';
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.ellipse(x + i * 13, y - 16, 7, 20, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#a9743f';
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.ellipse(x + i * 13, y - 32, 6, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#d9b06a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 20, y - 12);
    ctx.lineTo(x + 20, y - 12);
    ctx.stroke();
  }
}

function drawWolf(ctx, wolf, cam, now) {
  const x = wolf.x - cam.x;
  const y = wolf.y - cam.y;
  const bob = Math.sin(now * 10 + wolf.phase) * 2;
  ctx.fillStyle = '#5d6068';
  ellipse(ctx, x, y - 14 + bob, 24, 13); // body
  ctx.beginPath(); // head
  ctx.arc(x + 24, y - 22 + bob, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath(); // snout
  ctx.moveTo(x + 30, y - 26 + bob);
  ctx.lineTo(x + 42, y - 20 + bob);
  ctx.lineTo(x + 30, y - 16 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4a4d54'; // ears
  ctx.beginPath();
  ctx.moveTo(x + 18, y - 30 + bob);
  ctx.lineTo(x + 20, y - 40 + bob);
  ctx.lineTo(x + 25, y - 31 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 26, y - 31 + bob);
  ctx.lineTo(x + 30, y - 41 + bob);
  ctx.lineTo(x + 33, y - 30 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5d6068'; // tail
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x - 22, y - 16 + bob);
  ctx.quadraticCurveTo(x - 36, y - 20 + bob, x - 34, y - 30 + bob + Math.sin(now * 6 + wolf.phase) * 4);
  ctx.stroke();
  ctx.strokeStyle = '#3a3d43'; // legs
  ctx.lineWidth = 4;
  for (const lx of [-12, -4, 8, 16]) {
    ctx.beginPath();
    ctx.moveTo(x + lx, y - 6 + bob);
    ctx.lineTo(x + lx + Math.sin(now * 10 + wolf.phase + lx) * 3, y + 4);
    ctx.stroke();
  }
  ctx.fillStyle = '#ff4d4d'; // eyes glow at night
  ellipse(ctx, x + 27, y - 25 + bob, 2.2, 2.2);
  ellipse(ctx, x + 31, y - 23 + bob, 2.2, 2.2);
}

function drawPlayer(ctx, player, cam, now) {
  const x = player.x - cam.x;
  const y = player.y - cam.y;
  const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * 3 : 0;
  const swing = player.swing > 0 ? Math.sin((0.28 - player.swing) / 0.28 * Math.PI) : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, x, y + 2, 20, 7);
  // Legs.
  ctx.strokeStyle = '#4a3423';
  ctx.lineWidth = 7;
  const step = player.moving ? Math.sin(player.walkPhase) * 6 : 0;
  ctx.beginPath();
  ctx.moveTo(x - 6, y - 12);
  ctx.lineTo(x - 6 + step, y + 2);
  ctx.moveTo(x + 6, y - 12);
  ctx.lineTo(x + 6 - step, y + 2);
  ctx.stroke();
  // Backpack.
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(x - 20, y - 34 - bob, 10, 20);
  ctx.fillStyle = '#a9743f';
  ctx.fillRect(x - 20, y - 34 - bob, 10, 6);
  // Body: ember-red tunic.
  ctx.fillStyle = '#c94f38';
  ctx.beginPath();
  ctx.ellipse(x, y - 22 - bob, 13, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8b23a';
  ctx.fillRect(x - 13, y - 16 - bob, 26, 4);
  // Head + wide-brim hat.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(x, y - 44 - bob, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a3a22';
  ellipse(ctx, x, y - 50 - bob, 19, 6);
  ctx.beginPath();
  ctx.arc(x, y - 52 - bob, 9, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#e8b23a';
  ctx.fillRect(x - 9, y - 53 - bob, 18, 3);
  // Axe in hand, raised while swinging.
  const armAngle = -0.6 - swing * 1.4;
  const handX = x + player.facing * 14;
  const handY = y - 26 - bob;
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(handX + Math.cos(armAngle) * 20 * player.facing, handY + Math.sin(armAngle) * 20);
  ctx.stroke();
  ctx.fillStyle = '#b9bec7';
  ctx.beginPath();
  ctx.arc(handX + Math.cos(armAngle) * 24 * player.facing, handY + Math.sin(armAngle) * 24, 7, 0, Math.PI * 2);
  ctx.fill();
}

function drawLighting(ctx, state, cam, now) {
  const dark = darkness(state);
  if (dark <= 0.02) return;
  lightCtx.clearRect(0, 0, VIEW_W, VIEW_H);
  lightCtx.fillStyle = `rgba(8, 12, 38, ${dark * 0.92})`;
  lightCtx.fillRect(0, 0, VIEW_W, VIEW_H);
  lightCtx.globalCompositeOperation = 'destination-out';
  const holes = [];
  holes.push({ x: state.player.x - cam.x, y: state.player.y - cam.y, r: 150 });
  for (const s of state.structures) {
    const r = s.kind === 'campfire' ? CAMPFIRE_LIGHT + 40 : s.kind === 'torch' ? TORCH_LIGHT + 30 : 0;
    if (r > 0) holes.push({ x: s.x - cam.x, y: s.y - cam.y, r });
  }
  for (const hole of holes) {
    const grad = lightCtx.createRadialGradient(hole.x, hole.y, 10, hole.x, hole.y, hole.r);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(0.7, 'rgba(0,0,0,0.85)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    lightCtx.fillStyle = grad;
    lightCtx.beginPath();
    lightCtx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2);
    lightCtx.fill();
  }
  lightCtx.globalCompositeOperation = 'source-over';
  ctx.drawImage(lightCanvas, 0, 0);
  // Warm fire glow on top of the dark, so torches read as light, not holes.
  ctx.globalCompositeOperation = 'lighter';
  for (const s of state.structures) {
    if (s.kind !== 'campfire' && s.kind !== 'torch') continue;
    const r = s.kind === 'campfire' ? 130 : 80;
    const flick = 1 + Math.sin(now * 9 + s.x) * 0.08;
    const grad = ctx.createRadialGradient(s.x - cam.x, s.y - cam.y, 4, s.x - cam.x, s.y - cam.y, r * flick);
    grad.addColorStop(0, 'rgba(255,170,60,0.34)');
    grad.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(s.x - cam.x, s.y - cam.y, r * flick, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
}

function drawHeart(ctx, x, y, size, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.9);
  ctx.bezierCurveTo(x - size * 1.1, y, x - size * 0.55, y - size, x, y - size * 0.35);
  ctx.bezierCurveTo(x + size * 0.55, y - size, x + size * 1.1, y, x, y + size * 0.9);
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(20, 26, 18, 0.72)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 233, 168, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

const CRAFT_BUTTONS = [
  { kind: 'campfire', key: '1', label: 'Campfire', x: 330, y: 648, w: 128, h: 56 },
  { kind: 'torch', key: '2', label: 'Torch', x: 466, y: 648, w: 128, h: 56 },
  { kind: 'wall', key: '3', label: 'Wall', x: 602, y: 648, w: 128, h: 56 },
];

/** Which craft button (if any) sits under screen point (x, y). */
export function craftButtonAt(x, y) {
  for (const button of CRAFT_BUTTONS) {
    if (x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) return button.kind;
  }
  return null;
}

function drawHud(ctx, state) {
  const p = state.player;
  // Top-left status panel.
  panel(ctx, 16, 14, 300, 108);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  // Hearts: 5 hearts, each 20 hp.
  for (let i = 0; i < 5; i += 1) {
    const hp = clamp(p.hp - i * 20, 0, 20);
    const cx = 44 + i * 34;
    drawHeart(ctx, cx, 34, 11, '#3a2a26');
    if (hp > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(44 + i * 34 - 12, 20, 24 * (hp / 20), 26);
      ctx.clip();
      drawHeart(ctx, cx, 34, 11, '#e84a5f');
      ctx.restore();
    }
  }
  // Hunger bar with a drumstick dot.
  ctx.fillStyle = '#3a2a26';
  roundRect(ctx, 30, 62, 220, 16, 8);
  ctx.fill();
  ctx.fillStyle = p.hunger > 30 ? '#f2a541' : '#e84a5f';
  roundRect(ctx, 30, 62, 220 * (p.hunger / 100), 16, 8);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('HUNGER', 30, 96);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(`${Math.ceil(p.hunger)}`, 250, 96);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('HEALTH', 258, 44);

  // Top-centre: day, time dial, score.
  panel(ctx, 440, 14, 400, 64);
  const tod = timeOfDay(state);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`DAY ${state.day}`, 520, 44);
  ctx.fillStyle = tod === 'night' ? '#b9c8ff' : '#ffd23e';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(tod === 'day' ? '☀ DAY' : tod === 'dusk' ? '◐ DUSK' : '☾ NIGHT', 520, 64);
  // Time dial.
  const dialX = 665;
  const dialY = 46;
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(dialX, dialY, 20, 0, Math.PI * 2);
  ctx.stroke();
  const angle = state.time * Math.PI * 2 - Math.PI / 2;
  ctx.fillStyle = tod === 'night' ? '#dfe6ff' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(dialX + Math.cos(angle) * 20, dialY + Math.sin(angle) * 20, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${state.score}`, 705, 46);

  // Objective, top-right.
  panel(ctx, 900, 14, 364, 64);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  const objective = tod === 'night'
    ? 'Wolves hunt tonight — stay by the fire!'
    : state.structures.some((s) => s.kind === 'campfire')
      ? 'Night comes — eat berries (F), keep the fire lit.'
      : 'Build a campfire (1) before nightfall!';
  ctx.fillText('OBJECTIVE', 916, 38);
  ctx.fillStyle = '#fff';
  ctx.font = '14px sans-serif';
  ctx.fillText(objective, 916, 60);

  // Hotbar, bottom-left: gathered goods + craft buttons.
  panel(ctx, 16, 648, 300, 56);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('PACK', 30, 668);
  ctx.font = 'bold 16px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(`Wood ${state.inventory.wood}   Stone ${state.inventory.stone}   Berry ${state.inventory.berry}`, 30, 690);
  for (const button of CRAFT_BUTTONS) {
    const cost = craftCost(button.kind);
    const afford = state.inventory.wood >= cost.wood && state.inventory.stone >= cost.stone;
    ctx.fillStyle = afford ? 'rgba(232, 178, 58, 0.9)' : 'rgba(90, 90, 80, 0.75)';
    roundRect(ctx, button.x, button.y, button.w, button.h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 233, 168, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = afford ? '#241a10' : '#cfc8b8';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`[${button.key}] ${button.label}`, button.x + button.w / 2, button.y + 22);
    ctx.font = '12px sans-serif';
    ctx.fillText(cost.stone ? `${cost.wood} wood ${cost.stone} stone` : `${cost.wood} wood`, button.x + button.w / 2, button.y + 42);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px sans-serif';
  ctx.fillText('WASD move · E gather · Space swing axe · F eat berry · B build menu · M mute', 16, 712);
  ctx.textAlign = 'right';
  ctx.fillText(`${state.wolves.length > 0 ? `Wolves near: ${state.wolves.length}` : 'No wolves near'}`, VIEW_W - 16, 712);
  ctx.textAlign = 'left';

  // Transient message.
  if (state.message && state.elapsed < state.messageUntil) {
    ctx.font = 'bold 17px sans-serif';
    const w = ctx.measureText(state.message).width + 28;
    panel(ctx, (VIEW_W - w) / 2, 92, w, 36);
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, VIEW_W / 2, 116);
    ctx.textAlign = 'left';
  }
}

function drawTitle(ctx, state, now) {
  ctx.fillStyle = 'rgba(10, 16, 10, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText(GAME_NAME, VIEW_W / 2, 210);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText(GAME_TAGLINE, VIEW_W / 2, 252);
  panel(ctx, 390, 300, 500, 210);
  ctx.fillStyle = '#fff';
  ctx.font = '17px sans-serif';
  ctx.fillText('WASD / arrows — walk the vale', VIEW_W / 2, 340);
  ctx.fillText('Stand by a tree, rock or berry bush — it gathers itself', VIEW_W / 2, 370);
  ctx.fillText('1 campfire · 2 torch · 3 wall — build before dark', VIEW_W / 2, 400);
  ctx.fillText('F — eat a berry · Space / click — swing your axe', VIEW_W / 2, 430);
  ctx.fillText('Wolves hunt at night. Firelight keeps them back.', VIEW_W / 2, 460);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 22px sans-serif';
  const pulse = 0.65 + Math.sin(now * 3) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillText('Click or press Enter to begin', VIEW_W / 2, 560);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '13px sans-serif';
  ctx.fillText('An original game — Emberfall Vale. No network, no files beyond this page.', VIEW_W / 2, 690);
  ctx.textAlign = 'left';
}

function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(12, 6, 8, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6b6b';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('THE VALE CLAIMS YOU', VIEW_W / 2, 190);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText('The wolves howl over another fallen wanderer.', VIEW_W / 2, 228);
  const s = state.overStats || { days: state.day, score: state.score, gathered: state.gathered, built: state.built, wolves: state.wolvesRepelled };
  panel(ctx, 440, 280, 400, 210);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`Days survived: ${s.days}`, VIEW_W / 2, 326);
  ctx.fillText(`Final score: ${s.score}`, VIEW_W / 2, 360);
  ctx.font = '17px sans-serif';
  ctx.fillText(`Gathered ${s.gathered} · built ${s.built} · wolves driven off ${s.wolves}`, VIEW_W / 2, 398);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Press R or click to try again', VIEW_W / 2, 452);
  ctx.textAlign = 'left';
}

/** Paint one frame. `now` is seconds since the page loaded (drives flame and water). */
export function render(ctx, state, now) {
  const cam = cameraFor(state);
  drawTerrain(ctx, state.world, cam, now);
  // Gather range ring while the player stands by a node.
  if (state.screen === 'play' && state.gatherTarget) {
    ctx.strokeStyle = 'rgba(255, 233, 168, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(state.gatherTarget.x - cam.x, state.gatherTarget.y - cam.y, GATHER_RANGE * 0.6, 0, Math.PI * 2);
    ctx.stroke();
    const target = state.gatherTarget;
    ctx.fillStyle = 'rgba(20,26,18,0.7)';
    roundRect(ctx, target.x - cam.x - 26, target.y - cam.y - 66, 52, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    roundRect(ctx, target.x - cam.x - 26, target.y - cam.y - 66, 52 * clamp(state.gatherProgress, 0, 1), 8, 4);
    ctx.fill();
  }
  // Depth-sorted draw: nodes, structures, wolves and the player by their y.
  const drawables = [];
  for (const node of state.world.nodes) drawables.push({ y: node.y, draw: (c) => {
    const x = node.x - cam.x;
    const y = node.y - cam.y;
    if (node.kind === KIND_TREE) drawTree(c, x, y, node.size, now * 0.5 + node.sway, node.amount, node.max);
    else if (node.kind === KIND_ROCK) drawRock(c, x, y, node.size, node.amount, node.max);
    else drawBush(c, x, y, node.size, node.amount, node.max);
  } });
  for (const structure of state.structures) drawables.push({ y: structure.y, draw: (c) => drawStructure(c, structure, cam, now) });
  for (const wolf of state.wolves) drawables.push({ y: wolf.y, draw: (c) => drawWolf(c, wolf, cam, now) });
  drawables.push({ y: state.player.y, draw: (c) => drawPlayer(c, state.player, cam, now) });
  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) item.draw(ctx);
  // Floating pickup text.
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px sans-serif';
  for (const floater of state.floaters) {
    ctx.globalAlpha = clamp(floater.life, 0, 1);
    ctx.fillStyle = floater.color;
    ctx.fillText(floater.text, floater.x - cam.x, floater.y - cam.y - (1.2 - floater.life) * 30);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  drawLighting(ctx, state, cam, now);
  if (state.screen !== 'title') drawHud(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state, now);
  if (state.screen === 'over') drawGameOver(ctx, state);
}
