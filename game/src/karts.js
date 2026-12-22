// karts.js — the eight racers: names, colours, grid slots, per-kart state.
// One job: who is racing and what state each kart carries.

import { SAMPLE_COUNT, sampleAt } from './track.js';

export const RACER_DEFS = [
  { name: 'YOU',   body: '#e63b2e', trim: '#ffd23f', skill: 1.0 },
  { name: 'PICO',  body: '#2277dd', trim: '#ffffff', skill: 0.985 },
  { name: 'MOMO',  body: '#ff8ac2', trim: '#7a1f4d', skill: 0.975 },
  { name: 'ZARA',  body: '#8e44ec', trim: '#ffe45e', skill: 0.99 },
  { name: 'KIKO',  body: '#19b36b', trim: '#083b24', skill: 0.965 },
  { name: 'BENTO', body: '#ff8c1a', trim: '#5c2e00', skill: 0.98 },
  { name: 'LILA',  body: '#00b8c4', trim: '#ffffff', skill: 0.97 },
  { name: 'TARO',  body: '#3b3f4a', trim: '#ff5252', skill: 0.995 },
];

// Grid: two columns staggered behind the start line (sample 0).
export function gridSlot(slot) {
  const row = Math.floor(slot / 2), col = slot % 2;
  const index = SAMPLE_COUNT - 26 - row * 17;
  const s = sampleAt(index);
  const side = col === 0 ? -42 : 42;
  return {
    index,
    x: s.x + Math.cos(s.heading + Math.PI / 2) * side,
    y: s.y + Math.sin(s.heading + Math.PI / 2) * side,
    heading: s.heading,
  };
}

export function makeKart(def, slot) {
  const g = gridSlot(slot);
  return {
    name: def.name, body: def.body, trim: def.trim, skill: def.skill,
    isPlayer: slot === 0,
    x: g.x, y: g.y, heading: g.heading, vx: 0, vy: 0,
    sampleIndex: g.index, progress: g.index - SAMPLE_COUNT, // negative: behind the line
    lap: 1, position: slot + 1, finished: false, finishTime: null,
    item: null, shieldTime: 0, boostTime: 0, spinTime: 0, spinDir: 1,
    driftTime: 0, driftDir: 0, driftCharge: 0, invulnTime: 0,
    laneOffset: (slot % 3 - 1) * 34, itemTimer: 2 + slot * 0.7,
    wobbleSeed: slot * 1.618,
  };
}

export function makeGrid() {
  return RACER_DEFS.map((def, slot) => makeKart(def, slot));
}

export function kartSpeed(kart) {
  return Math.hypot(kart.vx, kart.vy);
}
