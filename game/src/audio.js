// Tiny synthesized sound effects — no audio files, just WebAudio blips.
// Everything is created lazily on the first user gesture so the page
// stays silent (and error-free) in headless screenshot runs.

let ctx = null;
let muted = false;

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  } catch (err) { ctx = null; }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
export function isMuted() { return muted; }

function tone(freq, dur, type = 'square', vol = 0.06, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  countBeep() { tone(440, 0.16, 'square', 0.07); },
  goBeep() { tone(880, 0.42, 'square', 0.09); },
  pickup() { tone(660, 0.09, 'triangle', 0.07); tone(990, 0.12, 'triangle', 0.07, null, 0.07); },
  itemReady() { tone(1180, 0.14, 'triangle', 0.07, 1560); },
  turbo() { tone(220, 0.5, 'sawtooth', 0.05, 980); },
  shield() { tone(520, 0.3, 'sine', 0.08, 780); },
  banana() { tone(700, 0.18, 'triangle', 0.06, 380); },
  spin() { tone(900, 0.55, 'square', 0.06, 180); },
  shieldBlock() { tone(340, 0.2, 'sine', 0.09, 240); },
  lap() { tone(784, 0.12, 'triangle', 0.08); tone(1046, 0.2, 'triangle', 0.08, null, 0.1); },
  finish() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.09, null, i * 0.14));
  },
  click() { tone(600, 0.06, 'square', 0.04); },
};
