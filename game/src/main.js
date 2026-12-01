// Emberfall Vale — the game loop and the glue. One clear job: own the canvas, the clock and
// the wiring between input, state and render, and expose a small probe API (window.game)
// so the game can be play-tested from outside. Nothing here draws or decides rules.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, VIEW_H, VIEW_W } from './config.js';
import { createState, startRun, step, tryBuild, tryEat, trySwing } from './state.js';
import { createInput } from './input.js';
import { craftButtonAt, render } from './render.js';
import { stageShot } from './shots.js';
import { sfx, toggleMute, unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7);
const shotName = params.get('shot');
const state = createState(seed);
let frozen = false;

if (shotName) {
  stageShot(shotName, state);
  frozen = true;
}

let last = performance.now();
let now = 0;

function frame(time) {
  const dt = Math.min(0.05, (time - last) / 1000);
  last = time;
  now += dt;
  if (!frozen) step(state, dt, input.moveVector());
  render(ctx, state, now);
  requestAnimationFrame(frame);
}

const input = createInput(canvas, {
  onKey(code) {
    unlockAudio();
    if (code === 'KeyM') {
      toggleMute();
      return;
    }
    if (state.screen === SCREEN_TITLE && (code === 'Enter' || code === 'Space')) {
      sfx.click();
      startRun(state);
      return;
    }
    if (state.screen === SCREEN_OVER && (code === 'KeyR' || code === 'Enter' || code === 'Space')) {
      sfx.click();
      startRun(state);
      return;
    }
    if (state.screen !== SCREEN_PLAY) return;
    if (code === 'Digit1') tryBuild(state, 'campfire');
    else if (code === 'Digit2') tryBuild(state, 'torch');
    else if (code === 'Digit3') tryBuild(state, 'wall');
    else if (code === 'KeyF') tryEat(state);
    else if (code === 'Space') trySwing(state);
  },
  onClick(x, y) {
    unlockAudio();
    if (state.screen === SCREEN_TITLE) {
      sfx.click();
      startRun(state);
      return;
    }
    if (state.screen === SCREEN_OVER) {
      sfx.click();
      startRun(state);
      return;
    }
    if (state.screen !== SCREEN_PLAY) return;
    const kind = craftButtonAt(x, y);
    if (kind) {
      tryBuild(state, kind);
      return;
    }
    // Clicking anywhere else in the world swings the axe at a close wolf.
    trySwing(state);
  },
});

// Probe API for play-testing: window.game.state, .start(), .step(dt, move), .screen().
window.game = {
  state,
  start: () => startRun(state),
  step: (dt, move) => step(state, dt, move || { x: 0, y: 0 }),
  build: (kind) => tryBuild(state, kind),
  eat: () => tryEat(state),
  swing: () => trySwing(state),
  screen: () => state.screen,
  frozen: () => frozen,
};

requestAnimationFrame(frame);
