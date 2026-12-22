// ai-racers.js — rival drivers: racing lines, corner braking, item use.
// One job: make seven believable opponents who fight for the win.

import { sampleAt, wrapAngle } from './track.js';
import { useItem } from './items.js';

// Steer one AI kart toward a point up the road, braking for tight corners.
export function aiControl(kart, race, dt, events) {
  const speed = Math.hypot(kart.vx, kart.vy);
  const lookahead = 30 + speed * 0.1;
  // Lane wanders gently so rivals take different lines and overtake.
  const lane = kart.laneOffset + Math.sin(race.time * 0.35 + kart.wobbleSeed) * 26;
  const target = sampleAt(kart.sampleIndex + lookahead);
  const tx = target.x + Math.cos(target.heading + Math.PI / 2) * lane;
  const ty = target.y + Math.sin(target.heading + Math.PI / 2) * lane;
  const diff = wrapAngle(Math.atan2(ty - kart.y, tx - kart.x) - kart.heading);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Corner speed from curvature ahead; skill + mild rubber-banding vs player.
  const corner = sampleAt(kart.sampleIndex + 46);
  let targetSpeed = 302 * kart.skill * (1 - Math.min(0.52, corner.turn * 0.85));
  const player = race.karts[0];
  const gap = kart.progress - player.progress;
  if (gap < -260) targetSpeed *= 1.055;       // trailing: catch up a little
  if (gap > 340) targetSpeed *= 0.955;        // runaway leader: ease off
  if (kart.boostTime > 0) targetSpeed = 432;

  const control = {
    steer,
    throttle: speed < targetSpeed ? 1 : 0,
    brake: speed > targetSpeed + 55 && Math.abs(diff) > 0.25 ? 1 : 0,
    drift: Math.abs(diff) > 0.62 && speed > 182,
  };

  // Use items with a human-ish delay; coconuts only when someone is ahead.
  if (kart.item && race.phase === 'racing') {
    kart.itemTimer -= dt;
    if (kart.itemTimer <= 0) {
      useItem(kart, race, events);
      kart.itemTimer = 2.5 + Math.random() * 3.5;
    }
  } else {
    kart.itemTimer = Math.max(kart.itemTimer, 1.2);
  }
  return control;
}
