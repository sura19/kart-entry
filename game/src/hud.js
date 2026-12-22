// hud.js — heads-up display: lap, position, minimap, item slot, panels.
// One job: huge readable race information, nothing cut off at the edges.

import { TOTAL_LAPS, WORLD, centreline } from './track.js';
import { ITEM_DEFS } from './items.js';
import { kartSpeed } from './karts.js';
import { playerKart } from './race-state.js';

function panel(ctx, x, y, w, h, fill = 'rgba(13,28,48,0.82)') {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function bigText(ctx, text, x, y, size, colour = '#ffffff', align = 'left') {
  ctx.save();
  ctx.font = `900 ${size}px Verdana,sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(4, size / 7);
  ctx.strokeStyle = 'rgba(10,20,36,0.9)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function formatTime(seconds) {
  if (seconds == null) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return m + ':' + s.toFixed(1).padStart(4, '0');
}

function drawMinimap(ctx, race, x, y, w, h) {
  panel(ctx, x, y, w, h, 'rgba(13,28,48,0.78)');
  const sx = (w - 24) / WORLD.w, sy = (h - 24) / WORLD.h;
  ctx.save();
  ctx.translate(x + 12, y + 12);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 9; ctx.lineJoin = 'round';
  ctx.beginPath();
  centreline.forEach((p, i) => {
    if (i % 6) return;
    const px = p.x * sx, py = p.y * sy;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#4a505e'; ctx.lineWidth = 5; ctx.stroke();
  for (const kart of race.karts) {
    ctx.fillStyle = kart.body;
    ctx.strokeStyle = kart.isPlayer ? '#ffd23f' : '#ffffff';
    ctx.lineWidth = kart.isPlayer ? 3.5 : 2;
    ctx.beginPath(); ctx.arc(kart.x * sx, kart.y * sy, kart.isPlayer ? 8 : 6, 0, 7);
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawItemSlot(ctx, race, x, y) {
  const player = playerKart(race);
  panel(ctx, x, y, 196, 118, player.item ? 'rgba(120,52,10,0.9)' : 'rgba(13,28,48,0.72)');
  bigText(ctx, 'ITEM [E]', x + 98, y + 24, 19, '#ffe45e', 'center');
  if (player.item) {
    const def = ITEM_DEFS[player.item];
    ctx.save();
    ctx.fillStyle = def.colour;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.roundRect(x + 18, y + 42, 58, 58, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px Verdana,sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(def.icon, x + 47, y + 73);
    ctx.restore();
    const words = def.label.split(' ');
    bigText(ctx, words[0], x + 86, y + 58, 18, '#ffffff');
    bigText(ctx, words.slice(1).join(' ') || '', x + 86, y + 84, 18, '#ffffff');
  } else {
    bigText(ctx, '— empty —', x + 98, y + 74, 22, 'rgba(255,255,255,0.65)', 'center');
  }
}

function drawStandings(ctx, race, view) {
  const standings = race.standings || [...race.karts].sort((a, b) => a.position - b.position);
  const w = 560, h = 500, x = view.w / 2 - w / 2, y = 128;
  panel(ctx, x, y, w, h, 'rgba(13,28,48,0.92)');
  const playerPos = playerKart(race).position;
  bigText(ctx, playerPos === 1 ? '🏆 YOU WIN!' : 'FINISH — P' + playerPos, view.w / 2, y + 44, 46,
    playerPos === 1 ? '#ffd23f' : '#ffffff', 'center');
  bigText(ctx, 'SUNSET COVE GP · 3 LAPS · ' + formatTime(playerKart(race).finishTime),
    view.w / 2, y + 84, 19, '#9fd8ff', 'center');
  standings.forEach((kart, i) => {
    const ry = y + 122 + i * 40;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,63,0.28)';
      ctx.beginPath(); ctx.roundRect(x + 22, ry - 19, w - 44, 38, 10); ctx.fill();
    }
    bigText(ctx, (i + 1) + '.', x + 48, ry, 27, i === 0 ? '#ffd23f' : '#ffffff');
    ctx.fillStyle = kart.body; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(x + 104, ry - 13, 40, 26, 7); ctx.fill(); ctx.stroke();
    bigText(ctx, kart.name, x + 162, ry, 27, kart.isPlayer ? '#ffd23f' : '#ffffff');
    const right = kart.finished ? formatTime(kart.finishTime) : 'LAP ' + kart.lap + '/3';
    bigText(ctx, right, x + w - 44, ry, 23, '#cfe8ff', 'right');
  });
  bigText(ctx, 'Press R or ENTER to race again', view.w / 2, y + h - 30, 21, '#ffe45e', 'center');
}

export function renderHud(ctx, race, view) {
  const player = playerKart(race);

  // Top-left: lap + clock. Top-centre: position. Top-right: minimap.
  panel(ctx, 18, 16, 262, 104);
  bigText(ctx, 'LAP ' + player.lap + '/' + TOTAL_LAPS, 38, 52, 46, '#ffffff');
  bigText(ctx, '⏱ ' + formatTime(race.raceTime), 38, 96, 25, '#9fd8ff');
  panel(ctx, view.w / 2 - 118, 16, 236, 104, 'rgba(140,36,20,0.88)');
  bigText(ctx, 'POS ' + player.position + '/8', view.w / 2, 58, 48, '#ffffff', 'center');
  bigText(ctx, player.position === 1 ? 'LEADING!' : 'CHASE P' + (player.position - 1), view.w / 2, 98, 20, '#ffe45e', 'center');
  drawMinimap(ctx, race, view.w - 252, 16, 234, 186);

  // Bottom-left: speedometer + drift charge.
  const kmh = Math.round(kartSpeed(player) * 0.42);
  panel(ctx, 18, view.h - 158, 250, 104);
  bigText(ctx, kmh + '', 40, view.h - 120, 52, player.boostTime > 0 ? '#ffb020' : '#ffffff');
  bigText(ctx, 'km/h', 168, view.h - 108, 24, '#9fd8ff');
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath(); ctx.roundRect(38, view.h - 90, 208, 13, 7); ctx.fill();
  if (player.driftDir !== 0 || player.boostTime > 0) {
    ctx.fillStyle = player.boostTime > 0 ? '#ffb020' : player.driftCharge > 1.15 ? '#ff8ac2' : '#35c4e8';
    const frac = player.boostTime > 0 ? 1 : Math.min(1, player.driftCharge / 1.2);
    ctx.beginPath(); ctx.roundRect(38, view.h - 90, 208 * frac, 13, 7); ctx.fill();
  }
  bigText(ctx, player.boostTime > 0 ? 'BOOST!' : player.driftDir !== 0 ? 'DRIFTING…' : 'drift: SPACE',
    38, view.h - 66, 16, '#cfe8ff');

  drawItemSlot(ctx, race, view.w - 216, view.h - 238);

  // Controls strip along the bottom (kept clear of the DOM buttons).
  ctx.fillStyle = 'rgba(10,22,40,0.78)';
  ctx.fillRect(0, view.h - 40, view.w, 40);
  bigText(ctx, 'WASD / ←↑↓→ drive · SPACE drift · E item · P pause · R restart · M mute',
    22, view.h - 20, 19, '#e8f4ff');

  if (race.toast && race.time < race.toast.until) {
    panel(ctx, view.w / 2 - 330, 138, 660, 58, 'rgba(120,52,10,0.9)');
    bigText(ctx, race.toast.text, view.w / 2, 168, 30, '#ffffff', 'center');
  }
  if (race.banner && race.time < race.banner.until && race.phase !== 'finished') {
    bigText(ctx, race.banner.text, view.w / 2, view.h / 2 - 90, 96, '#ffd23f', 'center');
  }

  if (race.phase === 'countdown') {
    const n = Math.max(1, Math.ceil(race.countdown - 0.6));
    bigText(ctx, 'SUNSET COVE GP', view.w / 2, 168, 54, '#ffffff', 'center');
    bigText(ctx, '3 LAPS · 8 KARTS · ITEMS ON!', view.w / 2, 214, 27, '#ffe45e', 'center');
    ctx.save();
    ctx.fillStyle = 'rgba(13,28,48,0.85)';
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(view.w / 2, view.h / 2 + 30, 92, 0, 7); ctx.fill(); ctx.stroke();
    ctx.restore();
    bigText(ctx, String(n), view.w / 2, view.h / 2 + 34, 118, '#ffd23f', 'center');
    bigText(ctx, 'Hold W / ↑ to launch!', view.w / 2, view.h / 2 + 168, 28, '#ffffff', 'center');
  }

  if (race.phase === 'title') {
    panel(ctx, view.w / 2 - 430, 96, 860, 430, 'rgba(13,28,48,0.92)');
    bigText(ctx, '🏁 SUNSET COVE KART GP', view.w / 2, 158, 52, '#ffd23f', 'center');
    bigText(ctx, '8 karts · 3 laps · items, drifts & a dirt shortcut', view.w / 2, 208, 26, '#ffffff', 'center');
    const lines = [
      '🌶 CHILI BOOST — raw speed when you need a comeback',
      '● COCONUT CANNON — homes in and spins a rival once',
      '◆ OIL SLICK — drop it on the racing line behind you',
      '◎ BUBBLE SHIELD — eats one hit, keeps you rolling',
      'Drift with SPACE through corners, release for mini-turbo!',
    ];
    lines.forEach((line, i) => bigText(ctx, line, view.w / 2, 262 + i * 40, 23, '#cfe8ff', 'center'));
    bigText(ctx, 'Press ENTER or click START RACE', view.w / 2, 486, 30, '#7dff8a', 'center');
  }

  if (race.phase === 'paused') {
    panel(ctx, view.w / 2 - 260, view.h / 2 - 130, 520, 260, 'rgba(13,28,48,0.94)');
    bigText(ctx, '❚❚ PAUSED', view.w / 2, view.h / 2 - 62, 52, '#ffffff', 'center');
    bigText(ctx, 'P / ESC resume · R restart', view.w / 2, view.h / 2 + 6, 25, '#cfe8ff', 'center');
    bigText(ctx, 'WASD drive · SPACE drift · E item', view.w / 2, view.h / 2 + 52, 23, '#9fd8ff', 'center');
  }

  if (race.phase === 'finished') drawStandings(ctx, race, view);
}
