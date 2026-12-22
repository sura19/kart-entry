// race-state.js — the race itself: phases, countdown, laps, rankings, finish.
// One job: own the state machine every other file reads.

import { SAMPLE_COUNT, TOTAL_LAPS, sampleAt } from './track.js';
import { makeGrid } from './karts.js';
import { makeItemBoxes, updateItems } from './items.js';
import { aiControl } from './ai-racers.js';
import { collideKarts, driveKart, finishProgress } from './physics.js';

export function createRace() {
  return {
    phase: 'title',            // title | countdown | racing | paused | finished
    time: 0, raceTime: 0, countdown: 0, lastCountShown: 4,
    karts: makeGrid(),
    boxes: makeItemBoxes(),
    projectiles: [], traps: [], particles: [],
    toast: null, banner: null,
    camera: { x: 420, y: 1240, zoom: 0.82 },
    playerLapStart: 0, playerLastLap: null, playerBestLap: null,
    standings: null, shotMode: null,
  };
}

export function resetRace(race) {
  const fresh = createRace();
  Object.assign(race, fresh);
}

export function startCountdown(race) {
  resetRace(race);
  race.phase = 'countdown';
  race.countdown = 3.6;
  race.lastCountShown = 4;
}

export function playerKart(race) { return race.karts[0]; }

function rankKarts(race) {
  const sorted = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((kart, i) => { kart.position = i + 1; });
  return sorted;
}

// One simulation step. getPlayerControl() supplies the human's inputs.
export function updateRace(race, dt, getPlayerControl) {
  const events = [];
  race.time += dt;
  updateParticles(race, dt);

  if (race.phase === 'countdown') {
    race.countdown -= dt;
    const shown = Math.ceil(race.countdown - 0.6);
    if (shown !== race.lastCountShown && shown >= 0) {
      race.lastCountShown = shown;
      events.push({ type: shown === 0 ? 'go' : 'count' });
    }
    if (race.countdown <= 0.6) {
      race.phase = 'racing';
      race.raceTime = 0;
      race.playerLapStart = 0;
      race.banner = { text: 'GO!', until: race.time + 0.9 };
    }
    followCamera(race, dt);
    return events;
  }
  if (race.phase !== 'racing' && race.phase !== 'finished') {
    followCamera(race, dt);
    return events;
  }

  if (race.phase === 'racing') race.raceTime += dt;
  const player = playerKart(race);
  const playerLapBefore = player.lap;

  for (const kart of race.karts) {
    let control;
    if (kart.isPlayer && race.phase === 'racing' && !kart.finished) {
      control = getPlayerControl();
    } else {
      control = aiControl(kart, race, dt, events); // rivals, and your victory lap
    }
    driveKart(kart, control, dt, events);
    spawnKartParticles(race, kart, dt);
  }
  collideKarts(race.karts);
  updateItems(race, dt, events);
  rankKarts(race);

  if (player.lap > playerLapBefore && race.phase === 'racing') {
    const lapTime = race.raceTime - race.playerLapStart;
    race.playerLastLap = lapTime;
    if (!race.playerBestLap || lapTime < race.playerBestLap) race.playerBestLap = lapTime;
    race.playerLapStart = race.raceTime;
    race.banner = {
      text: player.lap >= TOTAL_LAPS ? 'FINAL LAP!' : 'LAP ' + player.lap + '!',
      until: race.time + 1.6,
    };
    events.push({ type: 'lap' });
  }

  for (const kart of race.karts) {
    if (!kart.finished && kart.progress >= finishProgress()) {
      kart.finished = true;
      kart.finishTime = race.raceTime;
      events.push({ type: 'kartFinished', kart });
      if (kart.isPlayer) {
        race.phase = 'finished';
        race.standings = rankKarts(race);
        race.banner = { text: kart.position === 1 ? 'YOU WIN!' : 'FINISH P' + kart.position + '!', until: race.time + 3 };
        burstConfetti(race, kart.x, kart.y);
        events.push({ type: 'finish' });
      }
    }
  }
  if (race.phase === 'finished') race.standings = rankKarts(race);
  followCamera(race, dt);
  return events;
}

function followCamera(race, dt) {
  const player = playerKart(race);
  const lookX = player.x + player.vx * 0.32;
  const lookY = player.y + player.vy * 0.32;
  const k = Math.min(1, dt * 4.5);
  race.camera.x += (lookX - race.camera.x) * k;
  race.camera.y += (lookY - race.camera.y) * k;
  const targetZoom = race.phase === 'countdown' || race.phase === 'title' ? 0.8 : 0.92;
  race.camera.zoom += (targetZoom - race.camera.zoom) * Math.min(1, dt * 2);
}

function spawnKartParticles(race, kart, dt) {
  if (kart.boostTime > 0) {
    race.particles.push({
      x: kart.x - Math.cos(kart.heading) * 30, y: kart.y - Math.sin(kart.heading) * 30,
      vx: -kart.vx * 0.25 + (Math.random() - 0.5) * 60, vy: -kart.vy * 0.25 + (Math.random() - 0.5) * 60,
      life: 0.32, maxLife: 0.32, size: 8 + Math.random() * 6,
      colour: Math.random() < 0.5 ? '#ffb020' : '#ff5a1f',
    });
  }
  if (kart.driftDir !== 0 && Math.random() < 0.85) {
    race.particles.push({
      x: kart.x - Math.cos(kart.heading) * 16, y: kart.y - Math.sin(kart.heading) * 16,
      vx: (Math.random() - 0.5) * 170, vy: (Math.random() - 0.5) * 170,
      life: 0.3, maxLife: 0.3, size: 3.5 + Math.random() * 3,
      colour: kart.driftCharge > 1.15 ? '#ff8ac2' : kart.driftCharge > 0.55 ? '#35c4e8' : '#ffe45e',
    });
  }
  void dt;
}

export function burstConfetti(race, x, y) {
  const colours = ['#e63b2e', '#ffd23f', '#2277dd', '#19b36b', '#ff8ac2', '#ffffff'];
  for (let i = 0; i < 130; i++) {
    const a = Math.random() * Math.PI * 2, sp = 90 + Math.random() * 330;
    race.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 130,
      life: 1.4 + Math.random(), maxLife: 2.2, size: 5 + Math.random() * 6,
      colour: colours[i % colours.length], gravity: 260,
    });
  }
}

function updateParticles(race, dt) {
  race.particles = race.particles.filter((p) => {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.gravity) p.vy += p.gravity * dt;
    p.vx *= Math.pow(0.4, dt); p.vy *= Math.pow(0.4, dt);
    return p.life > 0;
  });
}

// ---- screenshot staging: honest demo states of the real game (?shot=cover …)
// Places karts on the real track with real items/effects, then freezes physics
// so the frame is stable. Rendering, HUD and effects are the game's own.
function placeKart(kart, index, lateral, progressBase, speed) {
  const s = sampleAt(index);
  kart.x = s.x + Math.cos(s.heading + Math.PI / 2) * lateral;
  kart.y = s.y + Math.sin(s.heading + Math.PI / 2) * lateral;
  kart.heading = s.heading;
  kart.vx = Math.cos(s.heading) * speed;
  kart.vy = Math.sin(s.heading) * speed;
  kart.sampleIndex = ((Math.round(index) % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT;
  kart.progress = progressBase + kart.sampleIndex;
  kart.lap = Math.max(1, Math.min(TOTAL_LAPS, Math.floor(progressBase / SAMPLE_COUNT) + 1));
}

export function stageShot(race, shot) {
  resetRace(race);
  race.shotMode = shot;
  const [you, pico, momo, zara, kiko, bento, lila, taro] = race.karts;
  if (shot === 'grid') {
    race.phase = 'countdown';
    race.countdown = 3.4; race.lastCountShown = 3;
    race.camera = { x: 800, y: 1150, zoom: 0.72 };
  } else if (shot === 'cover') {
    race.phase = 'racing'; race.raceTime = 38.32;
    const base = SAMPLE_COUNT; // lap 2
    placeKart(zara, 140, -40, base, 292);
    placeKart(pico, 124, 44, base, 288);
    placeKart(you, 108, -12, base, 330);
    placeKart(momo, 90, 52, base, 282);
    placeKart(taro, 74, -54, base, 278);
    placeKart(kiko, 58, 26, base, 272);
    placeKart(bento, 42, -34, base, 268);
    placeKart(lila, 26, 48, base, 264);
    you.boostTime = 1.2; you.item = 'coconut';
    momo.shieldTime = 6;
    race.toast = { text: 'LAP 2 — CHASE THEM DOWN!', until: 9999 };
    race.camera = { x: you.x + 40, y: you.y - 46, zoom: 0.92 };
    for (let i = 0; i < 11; i++) spawnKartParticles(race, you, 0.016);
  } else if (shot === 'items') {
    race.phase = 'racing'; race.raceTime = 52.08;
    const base = SAMPLE_COUNT;
    placeKart(pico, 486, -20, base, 284);
    placeKart(you, 450, 14, base, 300);
    placeKart(zara, 420, -48, base, 276);
    placeKart(momo, 398, 42, base, 272);
    placeKart(taro, 376, -14, base, 268);
    placeKart(kiko, 354, 48, base, 262);
    placeKart(bento, 332, -44, base, 258);
    placeKart(lila, 310, 18, base, 254);
    you.driftDir = 1; you.driftCharge = 1.3; you.item = 'chili';
    you.heading += 0.38; // mid-drift angle
    zara.shieldTime = 7;
    const ahead = sampleAt(472);
    race.projectiles.push({ x: ahead.x, y: ahead.y, heading: ahead.heading, speed: 505, owner: you, target: pico, age: 0.4 });
    race.traps.push({ x: you.x - Math.cos(you.heading) * 95, y: you.y - Math.sin(you.heading) * 95, owner: you, age: 2 });
    race.toast = { text: 'COCONUT CANNON AWAY!', until: 9999 };
    race.camera = { x: you.x + 20, y: you.y + 55, zoom: 0.92 };
    for (let i = 0; i < 13; i++) spawnKartParticles(race, you, 0.016);
  } else if (shot === 'finish') {
    race.phase = 'finished'; race.raceTime = 84.44;
    const base = TOTAL_LAPS * SAMPLE_COUNT;
    placeKart(you, 6, -10, base - SAMPLE_COUNT + SAMPLE_COUNT - 6, 400);
    you.progress = finishProgress() + 8; you.finished = true; you.finishTime = 84.44; you.lap = 3;
    placeKart(taro, SAMPLE_COUNT - 30, 36, base - SAMPLE_COUNT, 380);
    placeKart(zara, SAMPLE_COUNT - 58, -40, base - SAMPLE_COUNT, 372);
    placeKart(pico, SAMPLE_COUNT - 88, 18, base - SAMPLE_COUNT, 366);
    placeKart(momo, SAMPLE_COUNT - 120, -22, base - SAMPLE_COUNT, 358);
    placeKart(bento, SAMPLE_COUNT - 152, 44, base - SAMPLE_COUNT, 350);
    placeKart(lila, SAMPLE_COUNT - 186, -36, base - SAMPLE_COUNT, 344);
    placeKart(kiko, SAMPLE_COUNT - 220, 12, base - SAMPLE_COUNT, 338);
    you.item = null;
    race.standings = rankKarts(race);
    race.banner = { text: 'YOU WIN!', until: 9999 };
    race.camera = { x: you.x + 30, y: you.y - 10, zoom: 0.9 };
    burstConfetti(race, you.x, you.y - 30);
  }
  rankKarts(race);
  if (shot === 'finish') race.standings = rankKarts(race);
  race.time = 10;
  if (race.toast) race.toast.until = 9999;
  if (race.banner) race.banner.until = 9999;
}
