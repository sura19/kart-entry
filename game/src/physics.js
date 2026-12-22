// physics.js — kart movement: grip, drift with mini-turbo, boost, spin-outs.
// One job: turn steering + throttle into motion that feels like a kart.

import { BOOST_PADS, SAMPLE_COUNT, TOTAL_LAPS, surfaceAt, wrapAngle } from './track.js';

const TOP_SPEED = 302;        // world units per second on asphalt
const BOOST_TOP = 432;
const GRASS_TOP = 138;
const DIRT_TOP = 242;

// Advance one kart. control = { steer:-1..1, throttle:0..1, brake:0..1, drift:bool }
export function driveKart(kart, control, dt, events) {
  kart.invulnTime = Math.max(0, kart.invulnTime - dt);
  kart.shieldTime = Math.max(0, kart.shieldTime - dt);
  kart.boostTime = Math.max(0, kart.boostTime - dt);

  const surf = surfaceAt(kart.x, kart.y, kart.sampleIndex);
  const speed = Math.hypot(kart.vx, kart.vy);
  const forwardX = Math.cos(kart.heading), forwardY = Math.sin(kart.heading);
  const forwardSpeed = kart.vx * forwardX + kart.vy * forwardY;

  if (kart.spinTime > 0) {
    // Spun exactly once: one full twirl, speed bleeding away, no steering.
    kart.spinTime -= dt;
    kart.heading += kart.spinDir * (Math.PI * 2 / 1.15) * dt;
    kart.vx *= Math.pow(0.12, dt);
    kart.vy *= Math.pow(0.12, dt);
  } else {
    // --- drift: hold drift while steering to slide; release for mini-turbo
    const wantDrift = control.drift && control.steer !== 0 && forwardSpeed > 138;
    if (wantDrift && kart.driftDir === 0) kart.driftDir = Math.sign(control.steer);
    if (kart.driftDir !== 0) {
      if (!control.drift || forwardSpeed < 94) {
        if (kart.driftCharge > 0.55) {
          kart.boostTime = Math.max(kart.boostTime, kart.driftCharge > 1.15 ? 0.95 : 0.55);
          events.push({ type: 'miniTurbo', kart });
        }
        kart.driftDir = 0; kart.driftTime = 0; kart.driftCharge = 0;
      } else {
        kart.driftTime += dt;
        kart.driftCharge += dt * (control.steer === kart.driftDir ? 1.25 : 0.7);
      }
    }
    const drifting = kart.driftDir !== 0;
    const turnRate = drifting ? 2.55 : 2.05;
    const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 108);
    kart.heading += control.steer * turnRate * speedFactor * dt * (forwardSpeed < -5 ? -1 : 1);
    if (drifting) kart.heading += kart.driftDir * 0.55 * dt;

    // --- throttle / brake / reverse
    const boosting = kart.boostTime > 0;
    let top = surf.kind === 'grass' ? GRASS_TOP : surf.kind === 'dirt' ? DIRT_TOP : TOP_SPEED;
    if (boosting) top = BOOST_TOP;
    if (control.throttle > 0 && forwardSpeed < top) {
      const accel = boosting ? 430 : 262;
      kart.vx += Math.cos(kart.heading) * accel * control.throttle * dt;
      kart.vy += Math.sin(kart.heading) * accel * control.throttle * dt;
    }
    if (control.brake > 0) {
      if (forwardSpeed > 25) { kart.vx -= forwardX * 520 * dt; kart.vy -= forwardY * 520 * dt; }
      else if (forwardSpeed > -130) { kart.vx -= forwardX * 240 * dt; kart.vy -= forwardY * 240 * dt; }
    }
    // --- grip: kill sideways velocity (less while drifting = the slide)
    const fx = Math.cos(kart.heading), fy = Math.sin(kart.heading);
    const fSpeed = kart.vx * fx + kart.vy * fy;
    const latX = kart.vx - fx * fSpeed, latY = kart.vy - fy * fSpeed;
    const gripKeep = Math.pow(drifting ? 0.32 : 0.0015, dt);
    kart.vx = fx * fSpeed + latX * gripKeep;
    kart.vy = fy * fSpeed + latY * gripKeep;
    // --- drag toward the surface top speed
    const drag = surf.kind === 'grass' ? 1.5 : 0.32;
    const damp = Math.pow(0.5, drag * dt * (speed > top ? 2.4 : 0.35));
    kart.vx *= damp; kart.vy *= damp;
  }

  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;

  // --- barriers: the tyre wall shoves you back onto the grass, speed scrubbed
  const after = surfaceAt(kart.x, kart.y, kart.sampleIndex);
  if (after.kind === 'wall') {
    const p = after.near.point;
    const dx = kart.x - p.x, dy = kart.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const limit = 96 + 88;
    kart.x = p.x + dx / d * limit;
    kart.y = p.y + dy / d * limit;
    kart.vx *= 0.45; kart.vy *= 0.45;
    events.push({ type: 'wall', kart });
  }

  // --- boost pads
  for (const pad of BOOST_PADS) {
    if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 52 && kart.boostTime < 0.4) {
      kart.boostTime = 0.95;
      events.push({ type: 'pad', kart });
    }
  }

  updateProgress(kart, after.near.index);
}

// Lap + progress bookkeeping from the nearest centreline sample.
export function updateProgress(kart, newIndex) {
  let delta = newIndex - kart.sampleIndex;
  if (delta > SAMPLE_COUNT / 2) delta -= SAMPLE_COUNT;
  if (delta < -SAMPLE_COUNT / 2) delta += SAMPLE_COUNT;
  // Ignore teleport-sized jumps (shortcut still advances smoothly sample to sample).
  if (Math.abs(delta) < 90) kart.progress += delta;
  kart.sampleIndex = newIndex;
  const startOffset = -26; // grid front sits 26 samples behind the line
  kart.lap = Math.max(1, Math.min(TOTAL_LAPS, Math.floor((kart.progress - startOffset) / SAMPLE_COUNT) + 1));
}

export function finishProgress() {
  return TOTAL_LAPS * SAMPLE_COUNT - 26;
}

// Kart-vs-kart: soft circle shove so the pack jostles instead of ghosting.
export function collideKarts(karts) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 46) {
        const push = (46 - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        a.vx -= nx * 26; a.vy -= ny * 26;
        b.vx += nx * 26; b.vy += ny * 26;
      }
    }
  }
}

export { wrapAngle };
