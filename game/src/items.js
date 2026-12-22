// items.js — item boxes and the four comeback items.
// One job: pickups, projectiles, traps and shields. Hits spin a kart exactly once.

import { ITEM_ROWS, SAMPLE_COUNT, sampleAt } from './track.js';

export const ITEM_DEFS = {
  chili:   { label: 'CHILI BOOST',    icon: '🌶', colour: '#e63b2e' },
  coconut: { label: 'COCONUT CANNON', icon: '●',  colour: '#8a5a2b' },
  slick:   { label: 'OIL SLICK',      icon: '◆',  colour: '#333a45' },
  bubble:  { label: 'BUBBLE SHIELD',  icon: '◎',  colour: '#35c4e8' },
};

// Comeback weighting: the further back you are, the stronger the draw.
export function drawItem(position) {
  const r = Math.random();
  if (position <= 2) return r < 0.45 ? 'slick' : r < 0.8 ? 'bubble' : 'chili';
  if (position <= 5) return r < 0.4 ? 'chili' : r < 0.75 ? 'coconut' : r < 0.9 ? 'bubble' : 'slick';
  return r < 0.55 ? 'chili' : r < 0.9 ? 'coconut' : 'bubble';
}

export function makeItemBoxes() {
  const boxes = [];
  for (const f of ITEM_ROWS) {
    const s = sampleAt(f * SAMPLE_COUNT);
    for (const side of [-52, 0, 52]) {
      boxes.push({
        x: s.x + Math.cos(s.heading + Math.PI / 2) * side,
        y: s.y + Math.sin(s.heading + Math.PI / 2) * side,
        active: true, respawn: 0, spin: Math.random() * 6,
      });
    }
  }
  return boxes;
}

// Spin a kart once. A bubble eats the hit; brief invulnerability stops chains.
export function hitKart(kart, events) {
  if (kart.finished || kart.invulnTime > 0 || kart.spinTime > 0) return false;
  if (kart.shieldTime > 0) {
    kart.shieldTime = 0;
    kart.invulnTime = 1.2;
    events.push({ type: 'shieldPop', x: kart.x, y: kart.y, kart });
    return true;
  }
  kart.spinTime = 1.15;
  kart.spinDir = Math.random() < 0.5 ? -1 : 1;
  kart.invulnTime = 2.2;
  kart.boostTime = 0;
  events.push({ type: 'spin', x: kart.x, y: kart.y, kart });
  return true;
}

// Fire / drop / drink whatever the kart is holding.
export function useItem(kart, race, events) {
  if (!kart.item || kart.spinTime > 0 || kart.finished) return;
  const kind = kart.item;
  kart.item = null;
  if (kind === 'chili') {
    kart.boostTime = Math.max(kart.boostTime, 1.7);
    events.push({ type: 'boost', kart });
  } else if (kind === 'bubble') {
    kart.shieldTime = 9;
    events.push({ type: 'shield', kart });
  } else if (kind === 'slick') {
    race.traps.push({
      x: kart.x - Math.cos(kart.heading) * 46,
      y: kart.y - Math.sin(kart.heading) * 46,
      owner: kart, age: 0,
    });
    events.push({ type: 'drop', kart });
  } else if (kind === 'coconut') {
    // Homing: lock the nearest rival ahead of the shooter, else fly straight.
    let target = null, best = Infinity;
    for (const other of race.karts) {
      if (other === kart || other.finished) continue;
      const ahead = other.progress - kart.progress;
      if (ahead > 4 && ahead < best) { best = ahead; target = other; }
    }
    race.projectiles.push({
      x: kart.x + Math.cos(kart.heading) * 40,
      y: kart.y + Math.sin(kart.heading) * 40,
      heading: kart.heading, speed: 505, owner: kart, target, age: 0,
    });
    events.push({ type: 'fire', kart });
  }
  if (kart.isPlayer) race.toast = { text: ITEM_DEFS[kind].label + '!', until: race.time + 1.4 };
}

export function updateItems(race, dt, events) {
  for (const box of race.boxes) {
    box.spin += dt * 3;
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
      continue;
    }
    for (const kart of race.karts) {
      if (kart.item || kart.finished) continue;
      if (Math.hypot(kart.x - box.x, kart.y - box.y) < 40) {
        kart.item = drawItem(kart.position);
        box.active = false;
        box.respawn = 6;
        events.push({ type: 'pickup', kart, x: box.x, y: box.y });
        if (kart.isPlayer) race.toast = { text: 'GOT ' + ITEM_DEFS[kart.item].label + ' — press E!', until: race.time + 1.6 };
        break;
      }
    }
  }
  // Coconuts in flight: steer toward their target, spin whoever they touch.
  race.projectiles = race.projectiles.filter((p) => {
    p.age += dt;
    if (p.target && !p.target.finished) {
      const want = Math.atan2(p.target.y - p.y, p.target.x - p.x);
      let diff = want - p.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.heading += Math.max(-3.4 * dt, Math.min(3.4 * dt, diff));
    }
    p.x += Math.cos(p.heading) * p.speed * dt;
    p.y += Math.sin(p.heading) * p.speed * dt;
    for (const kart of race.karts) {
      if (kart === p.owner && p.age < 0.35) continue;
      if (Math.hypot(kart.x - p.x, kart.y - p.y) < 34) {
        hitKart(kart, events);
        events.push({ type: 'coconutHit', x: p.x, y: p.y });
        return false;
      }
    }
    return p.age < 6;
  });
  // Oil slicks wait patiently behind whoever dropped them.
  race.traps = race.traps.filter((trap) => {
    trap.age += dt;
    for (const kart of race.karts) {
      if (kart === trap.owner && trap.age < 1) continue;
      if (Math.hypot(kart.x - trap.x, kart.y - trap.y) < 32) {
        if (hitKart(kart, events)) return false;
      }
    }
    return trap.age < 25;
  });
}
