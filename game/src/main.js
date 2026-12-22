// main.js — boot, game loop, buttons and event-to-sound wiring.
// One job: glue the modules together and run at a steady frame rate.

import { createRace, playerKart, stageShot, startCountdown, updateRace } from './race-state.js';
import { renderWorld } from './render.js';
import { renderHud } from './hud.js';
import { clearPressed, installInput, playerControl } from './input.js';
import { useItem } from './items.js';
import { ensureAudio, isMuted, sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const view = { w: canvas.width, h: canvas.height };
const race = createRace();

// Demo/screenshot staging: ?shot=cover|grid|items|finish freezes a real
// mid-race state so screenshots are stable renders of this exact code.
const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(race, shot);

function fitCanvas() {
  const scale = Math.min(innerWidth / view.w, innerHeight / view.h);
  canvas.style.width = Math.floor(view.w * scale) + 'px';
  canvas.style.height = Math.floor(view.h * scale) + 'px';
}
addEventListener('resize', fitCanvas);
fitCanvas();

function startRace() {
  ensureAudio();
  if (race.phase === 'paused') { race.phase = 'racing'; return; }
  startCountdown(race);
}
function togglePause() {
  if (race.phase === 'racing') race.phase = 'paused';
  else if (race.phase === 'paused') race.phase = 'racing';
}
function fireItem() {
  ensureAudio();
  const events = [];
  useItem(playerKart(race), race, events);
  playEvents(events);
}

installInput(canvas, {
  onStart: startRace,
  onPause: togglePause,
  onRestart: startRace,
  onMute: () => {
    const muted = toggleMute();
    race.toast = { text: muted ? 'SOUND OFF' : 'SOUND ON', until: race.time + 1.2 };
  },
  onItem: fireItem,
  onCanvasClick: () => {
    ensureAudio();
    if (race.phase === 'title' || race.phase === 'finished') startRace();
  },
});
document.getElementById('btn-start').addEventListener('click', startRace);
document.getElementById('btn-item').addEventListener('click', fireItem);
document.getElementById('btn-pause').addEventListener('click', togglePause);

function playEvents(events) {
  for (const e of events) {
    if (e.type === 'count') sfx.countBeep();
    else if (e.type === 'go') sfx.goBeep();
    else if (e.type === 'pickup' && e.kart.isPlayer) sfx.pickup();
    else if ((e.type === 'boost' || e.type === 'pad' || e.type === 'miniTurbo') && e.kart.isPlayer) sfx.boost();
    else if (e.type === 'fire' && e.kart.isPlayer) sfx.fire();
    else if (e.type === 'spin' && e.kart.isPlayer) sfx.hit();
    else if (e.type === 'shield' && e.kart.isPlayer) sfx.shield();
    else if (e.type === 'lap') sfx.lap();
    else if (e.type === 'finish') sfx.finish();
  }
  void isMuted;
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (race.shotMode) {
    // Frozen staging: particles still shimmer, physics holds the pose.
    race.time += dt;
    for (const p of race.particles) { p.x += p.vx * dt * 0.35; p.y += p.vy * dt * 0.35; }
  } else if (race.phase !== 'paused') {
    // Fixed substeps keep kart physics stable on slow frames.
    const steps = Math.max(1, Math.round(dt / (1 / 120)));
    const sub = dt / steps;
    for (let i = 0; i < steps; i++) {
      playEvents(updateRace(race, sub, playerControl));
    }
  }
  renderWorld(ctx, race, view);
  renderHud(ctx, race, view);
  clearPressed();
}
requestAnimationFrame(frame);

// Small handle for automated play-testing (state inspection only).
window.__kart = { race, startRace, playerKart: () => playerKart(race) };
