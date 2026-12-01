// Emberfall Vale — sound. One clear job: every bleep the game makes, synthesized live with
// WebAudio so the game ships no audio files at all. Silent until the first key or click.
let ctx = null;
let muted = false;

function ensureContext() {
  if (ctx === null) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    ctx = new AudioContext();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function unlockAudio() {
  ensureContext();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

/** One short synthesized tone: `freq` Hz, `seconds` long, `type` waveform, `gain` volume. */
function blip(freq, seconds, type, gain, slideTo) {
  if (muted) return;
  const audio = ensureContext();
  if (!audio) return;
  const now = audio.currentTime;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
  amp.gain.setValueAtTime(gain, now);
  amp.gain.exponentialRampToValueAtTime(0.001, now + seconds);
  osc.connect(amp);
  amp.connect(audio.destination);
  osc.start(now);
  osc.stop(now + seconds + 0.02);
}

export const sfx = {
  gather() { blip(520, 0.09, 'triangle', 0.16, 760); },
  chop() { blip(190, 0.08, 'square', 0.10, 120); },
  pickup() { blip(880, 0.12, 'sine', 0.16, 1320); },
  build() { blip(240, 0.16, 'triangle', 0.18, 420); blip(360, 0.12, 'triangle', 0.12, 540); },
  eat() { blip(420, 0.1, 'sine', 0.15, 640); blip(640, 0.1, 'sine', 0.12, 880); },
  hurt() { blip(160, 0.22, 'sawtooth', 0.16, 70); },
  wolfDie() { blip(300, 0.3, 'sawtooth', 0.14, 60); },
  wolfHowl() { blip(620, 0.7, 'sine', 0.07, 940); },
  dawn() { blip(392, 0.25, 'sine', 0.12, 523); blip(523, 0.3, 'sine', 0.1, 659); },
  night() { blip(220, 0.4, 'sine', 0.1, 165); },
  gameOver() { blip(330, 0.35, 'triangle', 0.16, 220); blip(220, 0.5, 'triangle', 0.14, 147); },
  click() { blip(700, 0.05, 'square', 0.07); },
};
