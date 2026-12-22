// audio.js — tiny WebAudio bleeps: countdown, pickups, boosts, spin-outs.
// One job: sound effects with zero audio files. Starts on first user gesture.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { ctx = null; }
}

export function toggleMute() { muted = !muted; return muted; }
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
  countBeep: () => tone(440, 0.16, 'square', 0.07),
  goBeep: () => { tone(880, 0.45, 'square', 0.09); tone(1320, 0.45, 'triangle', 0.06, null, 0.02); },
  pickup: () => { tone(880, 0.09, 'triangle', 0.07); tone(1174, 0.09, 'triangle', 0.07, null, 0.08); tone(1568, 0.14, 'triangle', 0.07, null, 0.16); },
  boost: () => tone(300, 0.5, 'sawtooth', 0.05, 1200),
  fire: () => tone(700, 0.25, 'square', 0.05, 180),
  hit: () => tone(220, 0.4, 'sawtooth', 0.08, 60),
  shield: () => tone(520, 0.3, 'sine', 0.08, 1040),
  lap: () => { tone(784, 0.12, 'triangle', 0.08); tone(1046, 0.2, 'triangle', 0.08, null, 0.12); },
  finish: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'triangle', 0.09, null, i * 0.16)),
};
