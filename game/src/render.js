// render.js — drawing the world: pre-rendered circuit, karts, items, effects.
// One job: make the race readable at a glance — bold colours, clear edges.

import { BOOST_PADS, ROAD_HALF, SHORTCUT, WORLD, centreline, sampleAt, surfaceAt } from './track.js';
import { ITEM_DEFS } from './items.js';

let worldCanvas = null;

// Deterministic pseudo-random for scenery (same cove every load).
function seededRandom(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

function traceCentreline(ctx) {
  ctx.beginPath();
  centreline.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
  ctx.closePath();
}

function strokeRoad(ctx, width, style, dash = null) {
  ctx.save();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  traceCentreline(ctx);
  ctx.stroke();
  ctx.restore();
}

function drawTree(ctx, x, y, r, rand) {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x + 6, y + 8, r, r * 0.8, 0, 0, 7); ctx.fill();
  for (const [dx, dy, rr, c] of [[0, 0, r, '#2e7d32'], [-r * 0.45, r * 0.2, r * 0.65, '#388e3c'], [r * 0.45, r * 0.15, r * 0.6, '#43a047'], [0, -r * 0.4, r * 0.55, '#4caf50']]) {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.arc(x + dx, y + dy, rr, 0, 7); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.34, 0, 7); ctx.fill();
  void rand;
}

function buildWorld() {
  const c = document.createElement('canvas');
  c.width = WORLD.w; c.height = WORLD.h;
  const ctx = c.getContext('2d');
  const rand = seededRandom(20261222);

  // Grass with mow stripes and a sandy cove edge.
  const grad = ctx.createLinearGradient(0, 0, WORLD.w, WORLD.h);
  grad.addColorStop(0, '#63b544'); grad.addColorStop(1, '#4c9a38');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.fillStyle = 'rgba(255,255,255,0.055)';
  for (let x = -WORLD.h; x < WORLD.w; x += 150) {
    ctx.save(); ctx.translate(x, 0); ctx.rotate(0.5); ctx.fillRect(0, -200, 75, WORLD.h + 700); ctx.restore();
  }
  // Pond in the infield.
  ctx.fillStyle = '#2f9fd8';
  ctx.beginPath(); ctx.ellipse(1080, 880, 300, 185, -0.25, 0, 7); ctx.fill();
  ctx.fillStyle = '#57c1ec';
  ctx.beginPath(); ctx.ellipse(1030, 845, 215, 120, -0.25, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.ellipse(900 + rand() * 340, 790 + rand() * 150, 26 + rand() * 30, 5, -0.2, 0, 7); ctx.fill(); }
  // Sandy beach blob, bottom-left.
  ctx.fillStyle = '#f2d492';
  ctx.beginPath(); ctx.ellipse(240, 1560, 330, 150, 0.2, 0, 7); ctx.fill();

  // Dirt shortcut under the asphalt joins.
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#a9743f'; ctx.lineWidth = SHORTCUT.half * 2 + 22;
  ctx.beginPath(); ctx.moveTo(SHORTCUT.ax, SHORTCUT.ay); ctx.lineTo(SHORTCUT.bx, SHORTCUT.by); ctx.stroke();
  ctx.strokeStyle = '#c68b4e'; ctx.lineWidth = SHORTCUT.half * 2;
  ctx.beginPath(); ctx.moveTo(SHORTCUT.ax, SHORTCUT.ay); ctx.lineTo(SHORTCUT.bx, SHORTCUT.by); ctx.stroke();
  ctx.strokeStyle = 'rgba(120,72,30,0.55)'; ctx.lineWidth = 7; ctx.setLineDash([26, 34]);
  ctx.beginPath(); ctx.moveTo(SHORTCUT.ax, SHORTCUT.ay); ctx.lineTo(SHORTCUT.bx, SHORTCUT.by); ctx.stroke();
  ctx.restore();

  // Kerbs: red bed, white dashes, then asphalt with a darker racing groove.
  strokeRoad(ctx, ROAD_HALF * 2 + 40, '#d63a2f');
  strokeRoad(ctx, ROAD_HALF * 2 + 40, '#ffffff', [46, 46]);
  strokeRoad(ctx, ROAD_HALF * 2 + 14, '#3c414d');
  strokeRoad(ctx, ROAD_HALF * 2, '#4a505e');
  strokeRoad(ctx, ROAD_HALF * 1.25, 'rgba(255,255,255,0.045)');
  // Edge lines + centre dashes.
  strokeRoad(ctx, ROAD_HALF * 2 - 6, 'rgba(255,255,255,0)', null);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 5; ctx.setLineDash([34, 42]);
  traceCentreline(ctx); ctx.stroke();
  ctx.restore();

  // Direction chevrons painted on the road.
  ctx.fillStyle = 'rgba(255,255,255,0.34)';
  for (let i = 60; i < centreline.length; i += 90) {
    const s = centreline[i];
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.heading);
    ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-14, -30); ctx.lineTo(-4, 0); ctx.lineTo(-14, 30); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // Start/finish chequered line.
  const start = sampleAt(0);
  ctx.save();
  ctx.translate(start.x, start.y); ctx.rotate(start.heading);
  const sq = 24;
  for (let row = 0; row < 2; row++) {
    for (let col = -4; col < 4; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#111' : '#fff';
      ctx.fillRect(row * sq - sq, col * sq, sq, sq);
    }
  }
  ctx.restore();

  // Scenery kept off the road: trees, tents, flags.
  let placed = 0, guard = 0;
  while (placed < 130 && guard++ < 3000) {
    const x = 60 + rand() * (WORLD.w - 120), y = 60 + rand() * (WORLD.h - 120);
    if (surfaceAt(x, y).kind !== 'wall') continue;
    if (Math.hypot(x - 1080, y - 880) < 330) continue;
    drawTree(ctx, x, y, 26 + rand() * 30, rand);
    placed++;
  }
  const tentColours = ['#e63b2e', '#2277dd', '#ffd23f', '#ff8ac2', '#19b36b'];
  [[700, 1080], [1500, 820], [620, 700], [1380, 1450], [1960, 1180]].forEach(([x, y], i) => {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(x + 8, y + 34, 62, 16, 0, 0, 7); ctx.fill();
    ctx.fillStyle = tentColours[i];
    ctx.beginPath(); ctx.moveTo(x - 58, y + 34); ctx.lineTo(x, y - 52); ctx.lineTo(x + 58, y + 34); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.moveTo(x - 20, y + 34); ctx.lineTo(x, y - 52); ctx.lineTo(x + 20, y + 34); ctx.closePath(); ctx.fill();
  });
  // Grandstand by the start straight.
  ctx.fillStyle = '#28418c'; ctx.fillRect(560, 1468, 430, 92);
  ctx.fillStyle = '#ffd23f'; ctx.fillRect(560, 1468, 430, 20);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = tentColours[i % tentColours.length];
    ctx.beginPath(); ctx.arc(578 + rand() * 396, 1500 + rand() * 48, 6.5, 0, 7); ctx.fill();
  }
  // Shortcut sign.
  ctx.save();
  ctx.translate(1015, 585); ctx.rotate(-0.12);
  ctx.fillStyle = '#6b4423'; ctx.fillRect(-5, 0, 10, 54);
  ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.roundRect(-96, -52, 192, 56, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#4a2c10'; ctx.font = '900 27px Verdana,sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SHORTCUT →', 0, -24);
  ctx.restore();

  return c;
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// One kart, drawn nose-right in local space: wheels, body, spoiler, driver.
export function drawKart(ctx, kart, time) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Shadow + player ring.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(4, 7, 32, 21, 0, 0, 7); ctx.fill();
  if (kart.isPlayer) {
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4;
    ctx.setLineDash([10, 8]); ctx.lineDashOffset = -time * 40;
    ctx.beginPath(); ctx.arc(0, 0, 40, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.rotate(kart.heading);
  // Boost flames.
  if (kart.boostTime > 0) {
    const flick = 26 + Math.sin(time * 46 + kart.wobbleSeed) * 10;
    for (const side of [-10, 10]) {
      const flame = ctx.createLinearGradient(-26, side, -26 - flick - 22, side);
      flame.addColorStop(0, '#fff3b0'); flame.addColorStop(0.45, '#ffb020'); flame.addColorStop(1, 'rgba(255,60,20,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-24, side - 7); ctx.lineTo(-26 - flick - 24, side); ctx.lineTo(-24, side + 7);
      ctx.closePath(); ctx.fill();
    }
  }
  // Wheels.
  ctx.fillStyle = '#191c22';
  for (const [wx, wy] of [[17, -19], [17, 19], [-17, -20], [-17, 20]]) {
    roundRectPath(ctx, wx - 10, wy - 6, 20, 12, 5); ctx.fill();
    ctx.fillStyle = '#8b93a3';
    ctx.beginPath(); ctx.arc(wx, wy, 3.6, 0, 7); ctx.fill();
    ctx.fillStyle = '#191c22';
  }
  // Body shell with nose cone and side pods.
  ctx.fillStyle = kart.body;
  roundRectPath(ctx, -27, -17, 54, 34, 13); ctx.fill();
  ctx.beginPath(); ctx.moveTo(20, -13); ctx.lineTo(38, 0); ctx.lineTo(20, 13); ctx.closePath(); ctx.fill();
  ctx.fillStyle = kart.trim;
  roundRectPath(ctx, -27, -17, 13, 34, 6); ctx.fill();          // rear spoiler band
  ctx.fillRect(-4, -17, 9, 34);                                  // racing stripe
  ctx.beginPath(); ctx.moveTo(24, -6); ctx.lineTo(37, 0); ctx.lineTo(24, 6); ctx.closePath(); ctx.fill();
  // Cockpit + driver helmet + arms.
  ctx.fillStyle = '#22262f';
  ctx.beginPath(); ctx.ellipse(-6, 0, 15, 12, 0, 0, 7); ctx.fill();
  ctx.fillStyle = kart.trim;
  ctx.beginPath(); ctx.arc(-6, 0, 10.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#173a5e';
  ctx.beginPath(); ctx.ellipse(-1, 0, 6, 8, 0, -1.25, 1.25); ctx.fill(); // visor
  ctx.strokeStyle = kart.body; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, -9); ctx.lineTo(9, -8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-4, 9); ctx.lineTo(9, 8); ctx.stroke();
  ctx.strokeStyle = '#191c22'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(11, 0, 7, 0, 7); ctx.stroke();       // steering wheel
  ctx.restore();

  // Shield bubble + spin stars + name plate (screen-aligned).
  if (kart.shieldTime > 0) {
    ctx.save(); ctx.translate(kart.x, kart.y);
    ctx.fillStyle = 'rgba(80,200,240,0.24)';
    ctx.strokeStyle = 'rgba(160,235,255,0.95)'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, 0, 42 + Math.sin(time * 6) * 2.5, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-15, -19, 13, 7, -0.7, 0, 7); ctx.fill();
    ctx.restore();
  }
  if (kart.spinTime > 0) {
    ctx.save(); ctx.translate(kart.x, kart.y - 34);
    ctx.fillStyle = '#ffd23f'; ctx.font = '900 22px Verdana,sans-serif'; ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = time * 9 + i * 2.1;
      ctx.fillText('★', Math.cos(a) * 20, Math.sin(a) * 7);
    }
    ctx.restore();
  }
  ctx.save();
  ctx.translate(kart.x, kart.y - 46);
  ctx.font = '900 17px Verdana,sans-serif'; ctx.textAlign = 'center';
  const label = kart.isPlayer ? '▼ YOU' : kart.name;
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = kart.isPlayer ? '#ffd23f' : 'rgba(15,25,40,0.72)';
  roundRectPath(ctx, -w / 2, -14, w, 24, 8); ctx.fill();
  ctx.fillStyle = kart.isPlayer ? '#4a2c10' : '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, -1);
  ctx.restore();
}

function drawItemBox(ctx, box, time) {
  if (!box.active) return;
  const bob = Math.sin(time * 3.4 + box.spin) * 4;
  ctx.save(); ctx.translate(box.x, box.y + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(2, 24 - bob, 21, 8, 0, 0, 7); ctx.fill();
  ctx.rotate(Math.sin(time * 2.2 + box.spin) * 0.22);
  const hue = (time * 140 + box.spin * 60) % 360;
  ctx.fillStyle = `hsl(${hue} 92% 58%)`;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
  roundRectPath(ctx, -21, -21, 42, 42, 9); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  roundRectPath(ctx, -21, -21, 42, 17, 9); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = '900 30px Verdana,sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, 2);
  ctx.restore();
}

// Full world render into the 1280x720 canvas.
export function renderWorld(ctx, race, view) {
  if (!worldCanvas) worldCanvas = buildWorld();
  const cam = race.camera;
  ctx.fillStyle = '#57a83c';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.save();
  ctx.translate(view.w / 2, view.h / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  ctx.drawImage(worldCanvas, 0, 0);

  // Boost pads pulse cyan chevrons.
  for (const pad of BOOST_PADS) {
    ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.heading);
    const pulse = 0.65 + Math.sin(race.time * 7) * 0.3;
    ctx.fillStyle = `rgba(30,210,240,${pulse})`;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    roundRectPath(ctx, -40, -54, 80, 108, 14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    for (const off of [-26, 4, 34]) {
      ctx.beginPath();
      ctx.moveTo(off + 16, 0); ctx.lineTo(off - 12, -34); ctx.lineTo(off - 2, 0); ctx.lineTo(off - 12, 34);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  for (const trap of race.traps) {
    ctx.save(); ctx.translate(trap.x, trap.y);
    ctx.fillStyle = 'rgba(22,26,34,0.88)';
    ctx.beginPath(); ctx.ellipse(0, 0, 30, 21, 0.4, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(120,200,255,0.5)';
    ctx.beginPath(); ctx.ellipse(-8, -6, 12, 5, 0.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.font = '900 19px Verdana,sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, 1);
    ctx.restore();
  }
  for (const box of race.boxes) drawItemBox(ctx, box, race.time);

  // Start banner arch.
  const start = sampleAt(0);
  ctx.save(); ctx.translate(start.x, start.y); ctx.rotate(start.heading);
  ctx.fillStyle = '#28418c';
  ctx.fillRect(-9, -138, 18, 44); ctx.fillRect(-9, 94, 18, 44);
  ctx.fillStyle = '#e4572e'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
  roundRectPath(ctx, -34, -138, 68, 276, 12); ctx.fill(); ctx.stroke();
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 30px Verdana,sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★ SUNSET COVE GP ★', 0, 1);
  ctx.restore();

  const sorted = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, race.time);

  for (const p of race.projectiles) {
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(255,180,60,0.5)';
    ctx.beginPath(); ctx.arc(-Math.cos(p.heading) * 20, -Math.sin(p.heading) * 20, 13, 0, 7); ctx.fill();
    ctx.fillStyle = '#8a5a2b'; ctx.strokeStyle = '#5c3a17'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5c3a17';
    for (const [dx, dy] of [[-5, -5], [6, -4], [0, 7]]) { ctx.beginPath(); ctx.arc(dx, dy, 3.2, 0, 7); ctx.fill(); }
    ctx.restore();
  }

  for (const p of race.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * p.life / p.maxLife), 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  void ITEM_DEFS;
}
