// HUD and screens: race HUD (position, lap, times, speed, item slot,
// standings, minimap), the title screen with the full grid, countdown
// lights, message banners, pause/help and the podium finish.

import { VIEW_W, VIEW_H, ITEMS, formatTime, ordinal, clamp } from './config.js';
import { drawKart, drawStar, shade } from './karts.js';

function panel(ctx, x, y, w, h, r = 16, fill = 'rgba(16,8,48,0.62)') {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5; ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#ffffff', align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(10,4,36,0.65)';
  ctx.fillText(str, x + 2, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawHud(ctx, s) {
  // top-left: position + lap, the two numbers that matter most
  panel(ctx, 22, 20, 252, 118);
  text(ctx, ordinal(s.position), 42, 92, 64, s.position === 1 ? '#ffe95e' : '#ffffff', 'left', 900);
  text(ctx, `of ${s.fieldSize}`, 150, 92, 24, 'rgba(255,255,255,0.75)');
  text(ctx, `LAP ${Math.min(s.lap, s.totalLaps)}/${s.totalLaps}`, 42, 126, 26, '#7ee8fa', 'left', 900);
  if (s.lap === s.totalLaps && !s.finished) {
    const blink = Math.sin(s.time * 8) > 0;
    text(ctx, 'FINAL LAP!', 150, 126, 22, blink ? '#ff5d3a' : '#ffe95e', 'left', 900);
  }

  // top-centre: race clock, lap clock, best lap, section name
  panel(ctx, VIEW_W / 2 - 168, 20, 336, 92);
  text(ctx, formatTime(s.raceTime), VIEW_W / 2, 66, 40, '#ffffff', 'center', 900);
  text(ctx, `lap ${formatTime(s.lapTime)}   best ${formatTime(s.bestLap)}`, VIEW_W / 2, 94, 19, 'rgba(255,255,255,0.8)', 'center', 700);
  text(ctx, s.section.toUpperCase(), VIEW_W / 2, 140, 20, 'rgba(255,220,170,0.95)', 'center', 900);

  // top-right: item slot with roulette
  drawItemSlot(ctx, s);

  // right: live standings
  panel(ctx, VIEW_W - 218, 196, 196, 34 + s.standings.length * 30);
  text(ctx, 'STANDINGS', VIEW_W - 120, 224, 17, 'rgba(255,255,255,0.7)', 'center', 900);
  s.standings.forEach((entry, i) => {
    const y = 252 + i * 30;
    if (entry.isPlayer) {
      ctx.fillStyle = 'rgba(255,207,63,0.28)';
      ctx.beginPath(); ctx.roundRect(VIEW_W - 208, y - 20, 176, 27, 8); ctx.fill();
    }
    ctx.fillStyle = entry.racer.body;
    ctx.beginPath(); ctx.roundRect(VIEW_W - 200, y - 15, 20, 14, 4); ctx.fill();
    text(ctx, `${i + 1}. ${entry.racer.name}`, VIEW_W - 172, y, 19,
      entry.isPlayer ? '#ffe95e' : '#ffffff', 'left', entry.isPlayer ? 900 : 700);
    if (entry.finished) text(ctx, '🏁', VIEW_W - 44, y, 17, '#ffffff', 'center');
  });

  // bottom-left: minimap with every kart as a dot
  drawMinimap(ctx, s);

  // bottom-right: speedometer + coins + drift charge
  panel(ctx, VIEW_W - 268, VIEW_H - 150, 246, 128);
  text(ctx, String(Math.round(s.speedKmh)), VIEW_W - 92, VIEW_H - 62, 56, '#ffffff', 'right', 900);
  text(ctx, 'km/h', VIEW_W - 84, VIEW_H - 62, 20, 'rgba(255,255,255,0.75)');
  text(ctx, `🪙 ${s.coins}`, VIEW_W - 246, VIEW_H - 112, 26, '#ffe95e', 'left', 900);
  // speed bar
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.roundRect(VIEW_W - 246, VIEW_H - 48, 202, 14, 7); ctx.fill();
  const speedGrad = ctx.createLinearGradient(VIEW_W - 246, 0, VIEW_W - 44, 0);
  speedGrad.addColorStop(0, '#22d3ee'); speedGrad.addColorStop(0.7, '#ffe95e'); speedGrad.addColorStop(1, '#ff5d3a');
  ctx.fillStyle = speedGrad;
  ctx.beginPath(); ctx.roundRect(VIEW_W - 246, VIEW_H - 48, 202 * clamp(s.speedRatio, 0, 1.25) / 1.25, 14, 7); ctx.fill();
  if (s.driftCharge > 0.05) {
    const lvl = s.driftCharge >= 1 ? 2 : s.driftCharge >= 0.5 ? 1 : 0;
    text(ctx, lvl === 2 ? 'DRIFT BOOST!!' : lvl === 1 ? 'DRIFT BOOST!' : 'DRIFTING…',
      VIEW_W - 145, VIEW_H - 168, 24, ['#7ee8fa', '#ffb03a', '#ff4d7e'][lvl], 'center', 900);
  }
  if (s.starTimer > 0) text(ctx, `⭐ ${s.starTimer.toFixed(0)}s`, VIEW_W - 145, VIEW_H - 196, 24, '#ffe95e', 'center', 900);
  else if (s.shieldTimer > 0) text(ctx, `🛡️ ${s.shieldTimer.toFixed(0)}s`, VIEW_W - 145, VIEW_H - 196, 24, '#8ee63d', 'center', 900);

  // centre banner messages ("GO!", "Final lap", item callouts…)
  if (s.message && s.messageT > 0) {
    const scale = 1 + Math.max(0, s.messageT - 1.6) * 0.6;
    ctx.save();
    ctx.translate(VIEW_W / 2, VIEW_H * 0.34);
    ctx.scale(scale, scale);
    ctx.globalAlpha = clamp(s.messageT, 0, 1);
    const msgSize = s.message.length > 18 ? 52 : s.message.length > 12 ? 62 : 76;
    text(ctx, s.message, 0, 0, msgSize, s.messageColor || '#ffe95e', 'center', 900);
    ctx.restore();
  }
  if (s.muted) text(ctx, '🔇 muted (M)', 30, VIEW_H - 24, 18, 'rgba(255,255,255,0.7)');
}

function drawItemSlot(ctx, s) {
  const x = VIEW_W - 170, y = 20, size = 148;
  panel(ctx, x, y, size, size, 20, 'rgba(16,8,48,0.68)');
  const shown = s.roulette.active ? s.roulette.shown : s.item;
  if (shown) {
    const item = ITEMS[shown];
    const pulse = s.roulette.active ? 1 : 1 + Math.sin(s.time * 5) * 0.045;
    ctx.save();
    ctx.translate(x + size / 2, y + size / 2 - 8);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = item.color;
    ctx.globalAlpha = 0.28;
    ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.font = '74px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(item.icon, 0, 4);
    ctx.restore();
    text(ctx, s.roulette.active ? '…' : item.label, x + size / 2, y + size - 14, 21, item.color, 'center', 900);
    if (!s.roulette.active) text(ctx, 'E / SPACE', x + size / 2, y + size + 24, 16, 'rgba(255,255,255,0.75)', 'center', 800);
  } else {
    ctx.font = '58px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.globalAlpha = 0.5;
    ctx.fillText('🎁', x + size / 2, y + size / 2 - 6);
    ctx.globalAlpha = 1;
    text(ctx, 'ITEM BOX', x + size / 2, y + size - 14, 19, 'rgba(255,255,255,0.65)', 'center', 900);
  }
}

function drawMinimap(ctx, s) {
  const x = 22, y = VIEW_H - 236, w = 214, h = 214;
  panel(ctx, x, y, w, h, 18, 'rgba(16,8,48,0.55)');
  const pad = 20;
  const px = (p) => x + pad + p.x * (w - pad * 2);
  const py = (p) => y + pad + p.y * (h - pad * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 9; ctx.lineJoin = 'round';
  ctx.beginPath();
  s.minimap.forEach((p, i) => (i === 0 ? ctx.moveTo(px(p), py(p)) : ctx.lineTo(px(p), py(p))));
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#f4f4f8'; ctx.lineWidth = 3.5;
  ctx.beginPath();
  s.minimap.forEach((p, i) => (i === 0 ? ctx.moveTo(px(p), py(p)) : ctx.lineTo(px(p), py(p))));
  ctx.closePath(); ctx.stroke();
  // start/finish tick
  const start = s.minimap[0];
  ctx.fillStyle = '#111118';
  ctx.fillRect(px(start) - 7, py(start) - 3, 14, 6);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(px(start) - 7, py(start) - 3, 7, 3);
  ctx.fillRect(px(start), py(start), 7, 3);
  const dot = (progress, color, r) => {
    const idx = Math.floor(((progress % 1) + 1) % 1 * s.minimap.length) % s.minimap.length;
    const p = s.minimap[idx];
    ctx.fillStyle = color;
    ctx.strokeStyle = '#160b2e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px(p), py(p), r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  };
  for (const r of s.rivalProgress) dot(r.progress, r.color, 5.5);
  dot(s.playerProgress, '#ffe95e', 8);
}

export function drawTitle(ctx, s) {
  // dim the scene a touch so the logo pops, keep the grid visible below
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, 'rgba(22,6,54,0.55)');
  grad.addColorStop(0.55, 'rgba(22,6,54,0.08)');
  grad.addColorStop(1, 'rgba(22,6,54,0.45)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.textAlign = 'center';
  // logo with layered offset for a chunky arcade feel
  const bounce = Math.sin(s.time * 2.2) * 5;
  ctx.font = '900 104px system-ui, sans-serif';
  ctx.fillStyle = '#160b2e';
  ctx.fillText('NEON HARBOR', VIEW_W / 2 + 5, 128 + bounce + 5);
  const logoGrad = ctx.createLinearGradient(0, 40, 0, 140);
  logoGrad.addColorStop(0, '#ffe95e'); logoGrad.addColorStop(0.55, '#ff9a3d'); logoGrad.addColorStop(1, '#ff4d7e');
  ctx.fillStyle = logoGrad;
  ctx.fillText('NEON HARBOR', VIEW_W / 2, 128 + bounce);
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.fillStyle = '#160b2e';
  ctx.fillText('K A R T S', VIEW_W / 2 + 4, 204 + bounce + 4);
  ctx.fillStyle = '#7ee8fa';
  ctx.fillText('K A R T S', VIEW_W / 2, 204 + bounce);
  text(ctx, '🏁  SUNSET GRAND PRIX  ·  3 LAPS  ·  8 RACERS  🏁', VIEW_W / 2, 248, 27, '#ffffff', 'center', 900);

  // feature chips
  const chips = ['🎁 item boxes', '🔥 drift boost', '🫧 homing bubbles', '⭐ comeback star', '🪙 coin lines', '⚡ shortcut pads'];
  ctx.font = '800 20px system-ui, sans-serif';
  const widths = chips.map((c) => ctx.measureText(c).width + 34);
  let cx = VIEW_W / 2 - widths.reduce((a, b) => a + b + 12, -12) / 2;
  chips.forEach((chip, i) => {
    panel(ctx, cx, 272, widths[i], 42, 21, 'rgba(16,8,48,0.66)');
    text(ctx, chip, cx + widths[i] / 2, 300, 20, '#ffffff', 'center', 800);
    cx += widths[i] + 12;
  });

  panel(ctx, VIEW_W / 2 - 560, VIEW_H - 158, 1120, 132, 22, 'rgba(14,6,44,0.62)');
  const blink = Math.sin(s.time * 4.5) > -0.25;
  if (blink) text(ctx, '▶  PRESS ENTER OR CLICK TO RACE', VIEW_W / 2, VIEW_H - 118, 38, '#ffe95e', 'center', 900);
  text(ctx, 'W/↑ accelerate · A D / ← → steer · SHIFT drift · E/SPACE item · S/↓ brake · P pause · M mute',
    VIEW_W / 2, VIEW_H - 72, 22, 'rgba(255,255,255,0.92)', 'center', 700);
  text(ctx, 'Grab item boxes, drift the hairpin, take the golden shortcut pads through the harbor — finish first!',
    VIEW_W / 2, VIEW_H - 40, 20, 'rgba(255,225,190,0.9)', 'center', 600);
}

export function drawCountdown(ctx, s) {
  // start lights gantry
  const cx = VIEW_W / 2, cy = 150;
  panel(ctx, cx - 190, cy - 62, 380, 124, 22, 'rgba(12,6,38,0.78)');
  const lit = s.countdown > 2 ? 1 : s.countdown > 1 ? 2 : s.countdown > 0 ? 3 : 0;
  for (let i = 0; i < 3; i++) {
    const lx = cx - 110 + i * 110;
    const on = s.countdown <= 0 ? false : i < lit;
    const green = s.countdown <= 0;
    ctx.fillStyle = green ? '#3ddc5a' : on ? '#ff2e3e' : '#3a3a52';
    if (green || on) { ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 34; }
    ctx.beginPath(); ctx.arc(lx, cy, 42, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3; ctx.stroke();
  }
  if (s.countdown > 0) {
    text(ctx, String(Math.ceil(s.countdown)), cx, cy + 150, 92, '#ffffff', 'center', 900);
    text(ctx, 'Hold W… release on GO for a rocket start!', cx, cy + 196, 24, '#ffe95e', 'center', 800);
  }
}

export function drawPause(ctx, s) {
  ctx.fillStyle = 'rgba(14,4,40,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 330, 150, 660, 420, 26, 'rgba(22,10,58,0.92)');
  text(ctx, '⏸  PAUSED', VIEW_W / 2, 238, 58, '#ffe95e', 'center', 900);
  const lines = [
    'W / ↑ — accelerate        S / ↓ — brake / reverse',
    'A D / ← → — steer          SHIFT — drift (release for boost)',
    'E / SPACE — use item       Mouse — hold to steer toward pointer',
    'P / ESC — resume           R — restart race        M — mute',
    '',
    '🎁 Item boxes: turbo, homing bubble, peel, shield, star, magnet.',
    'Trailing racers draw stronger items — no lead is safe.',
    'Golden pads in the harbor are the shortcut lane. Take them.',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, VIEW_W / 2, 300 + i * 36, 23, i < 4 ? '#ffffff' : 'rgba(255,225,190,0.92)', 'center', i < 4 ? 700 : 600);
  });
}

export function drawResults(ctx, s) {
  ctx.fillStyle = 'rgba(16,4,44,0.58)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // confetti rain
  const colors = ['#ff4d7e', '#ffd23f', '#39c2ff', '#8ee63d', '#ff8a3d', '#ffffff'];
  for (let i = 0; i < 130; i++) {
    const fx = (i * 97.3 + Math.sin(s.time * 2 + i) * 26) % VIEW_W;
    const fy = ((i * 61.7 + s.time * (120 + (i % 5) * 34)) % (VIEW_H + 40)) - 20;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(s.time * (2 + (i % 4)) + i);
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(-6, -3, 12, 6);
    ctx.restore();
  }

  const place = s.finalPosition;
  const headline = place === 1 ? '🏆 YOU WIN THE SUNSET GP!' : `${ordinal(place).toUpperCase()} PLACE`;
  text(ctx, headline, VIEW_W / 2, 104, 64, place === 1 ? '#ffe95e' : '#ffffff', 'center', 900);
  text(ctx, `Time ${formatTime(s.raceTime)}   ·   Best lap ${formatTime(s.bestLap)}   ·   Coins 🪙 ${s.coins}`,
    VIEW_W / 2, 148, 27, 'rgba(255,255,255,0.92)', 'center', 800);

  // podium: 2nd left, 1st centre tall, 3rd right
  const podium = [s.standings[1], s.standings[0], s.standings[2]];
  const heights = [128, 188, 96];
  const labels = ['2', '1', '3'];
  podium.forEach((entry, i) => {
    if (!entry) return;
    const cx = VIEW_W / 2 + (i - 1) * 268;
    const baseY = 600;
    const topY = baseY - heights[i];
    const grad = ctx.createLinearGradient(0, topY, 0, baseY);
    grad.addColorStop(0, i === 1 ? '#ffd23f' : i === 0 ? '#cfd6e4' : '#e09a5a');
    grad.addColorStop(1, i === 1 ? '#c98a12' : i === 0 ? '#8b94a8' : '#9c5f2c');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(cx - 112, topY, 224, heights[i], 12); ctx.fill();
    ctx.strokeStyle = 'rgba(20,10,50,0.5)'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, labels[i], cx, topY + heights[i] / 2 + 34, 84, 'rgba(30,16,70,0.85)', 'center', 900);
    drawKart(ctx, cx, topY + 6, i === 1 ? 252 : 216, entry.racer, {
      time: s.time, bob: Math.abs(Math.sin(s.time * 4 + i * 2)) * 0.7,
      star: i === 1, boost: i === 1 ? 0.7 : 0,
    });
    text(ctx, entry.isPlayer ? '⭐ YOU' : entry.racer.name, cx, topY - (i === 1 ? 218 : 192), 30,
      entry.isPlayer ? '#ffe95e' : '#ffffff', 'center', 900);
  });

  // full classification strip
  panel(ctx, VIEW_W / 2 - 470, 622, 940, 52, 16, 'rgba(16,8,48,0.72)');
  const strip = s.standings.map((e, i) => `${i + 1} ${e.isPlayer ? 'YOU' : e.racer.name}`).join('   ·   ');
  text(ctx, strip, VIEW_W / 2, 656, 23, '#ffffff', 'center', 800);
  if (Math.sin(s.time * 4.5) > -0.25) {
    text(ctx, 'ENTER — race again', VIEW_W / 2, 700, 24, '#ffe95e', 'center', 900);
  }
}

export function drawDriftSparks(ctx, x, y, charge, time) {
  if (charge <= 0.05) return;
  const color = charge >= 1 ? '#ff4d7e' : charge >= 0.5 ? '#ffb03a' : '#7ee8fa';
  ctx.fillStyle = color;
  for (let i = 0; i < 14; i++) {
    const a = Math.PI + (i / 14) * Math.PI + Math.sin(time * 30 + i * 3) * 0.3;
    const r = 60 + ((time * 420 + i * 53) % 90);
    drawStar(ctx, x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r * 0.32, 7 + (i % 3) * 3);
  }
}

export { shade };
