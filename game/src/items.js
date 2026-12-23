// Items: the roulette roll (position-weighted, see config.js) and the
// in-world drawings — glowing item boxes, coins, boost pads, dropped peels
// and homing bubbles. Effects themselves are applied in main.js.

import { ITEMS, itemWeights } from './config.js';

export function rollItem(position, fieldSize, rand = Math.random) {
  const weights = itemWeights(position, fieldSize);
  let total = 0;
  for (const k in weights) total += weights[k];
  let pick = rand() * total;
  for (const k in weights) {
    pick -= weights[k];
    if (pick <= 0) return k;
  }
  return 'turbo';
}

export const ITEM_KEYS = Object.keys(ITEMS);

// A floating rainbow item box with a spinning "?" — reads at a glance.
export function drawItemBox(ctx, x, y, size, time, spin = 0) {
  const bobY = y - size * 0.55 + Math.sin(time * 3 + spin) * size * 0.08;
  const hue = (time * 140 + spin * 60) % 360;
  ctx.save();
  ctx.translate(x, bobY);
  ctx.rotate(Math.sin(time * 2.2 + spin) * 0.14);
  // glow
  const glow = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, size * 0.95);
  glow.addColorStop(0, `hsla(${hue},100%,70%,0.55)`);
  glow.addColorStop(1, 'hsla(0,100%,70%,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, size * 0.95, 0, Math.PI * 2); ctx.fill();
  // cube faces (front + top + side for a chunky 3D read)
  const s = size / 2, d = size * 0.22;
  ctx.fillStyle = `hsl(${(hue + 40) % 360},95%,62%)`;
  ctx.beginPath();
  ctx.moveTo(-s, -s); ctx.lineTo(-s + d, -s - d); ctx.lineTo(s + d, -s - d); ctx.lineTo(s, -s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = `hsl(${(hue + 80) % 360},95%,48%)`;
  ctx.beginPath();
  ctx.moveTo(s, -s); ctx.lineTo(s + d, -s - d); ctx.lineTo(s + d, s - d); ctx.lineTo(s, s);
  ctx.closePath(); ctx.fill();
  const front = ctx.createLinearGradient(-s, -s, s, s);
  front.addColorStop(0, `hsl(${hue},100%,68%)`);
  front.addColorStop(1, `hsl(${(hue + 70) % 360},100%,52%)`);
  ctx.fillStyle = front;
  ctx.fillRect(-s, -s, size, size);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = Math.max(1.5, size * 0.045);
  ctx.strokeRect(-s, -s, size, size);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${size * 0.72}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,60,0.45)'; ctx.shadowBlur = size * 0.08;
  ctx.fillText('?', 0, size * 0.04);
  ctx.restore();
}

export function drawCoin(ctx, x, y, size, time) {
  const squish = Math.abs(Math.cos(time * 4 + x * 0.01));
  const w = size * (0.25 + squish * 0.75);
  ctx.save();
  ctx.translate(x, y - size * 0.7 + Math.sin(time * 3 + x) * size * 0.06);
  const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  grad.addColorStop(0, '#c98a12'); grad.addColorStop(0.5, '#ffe95e'); grad.addColorStop(1, '#c98a12');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.ellipse(0, 0, w / 2, size / 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#a86e08'; ctx.lineWidth = Math.max(1, size * 0.05); ctx.stroke();
  ctx.fillStyle = '#a86e08';
  ctx.font = `900 ${size * 0.55}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (squish > 0.35) ctx.fillText('★', 0, 1);
  ctx.restore();
}

// Boost pad painted on the asphalt: chevrons that pulse toward travel.
export function drawBoostPad(ctx, x1, y1, x2, y2, w1, w2, time, shortcut = false) {
  const pulse = 0.65 + Math.sin(time * 10) * 0.35;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = shortcut ? '#ffd23f' : '#22d3ee';
  ctx.beginPath();
  ctx.moveTo(x1 - w1, y1); ctx.lineTo(x1 + w1, y1);
  ctx.lineTo(x2 + w2, y2); ctx.lineTo(x2 - w2, y2);
  ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = '#ffffff';
  const midY = (y1 + y2) / 2, midX = (x1 + x2) / 2, midW = (w1 + w2) / 2;
  const chevH = Math.abs(y2 - y1) * 0.42;
  ctx.beginPath();
  ctx.moveTo(midX - midW * 0.75, midY + chevH * 0.5);
  ctx.lineTo(midX, midY - chevH * 0.6);
  ctx.lineTo(midX + midW * 0.75, midY + chevH * 0.5);
  ctx.lineTo(midX + midW * 0.75, midY + chevH * 0.05);
  ctx.lineTo(midX, midY - chevH * 1.05);
  ctx.lineTo(midX - midW * 0.75, midY + chevH * 0.05);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawPeel(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(10,6,30,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 0, size * 0.5, size * 0.14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#f7c948';
  ctx.lineWidth = size * 0.2; ctx.lineCap = 'round';
  for (const a of [-0.9, -0.3, 0.35, 0.95]) {
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.08);
    ctx.quadraticCurveTo(Math.sin(a) * size * 0.4, -size * 0.55, Math.sin(a) * size * 0.62, -size * 0.18);
    ctx.stroke();
  }
  ctx.strokeStyle = '#c98a12'; ctx.lineWidth = size * 0.09;
  ctx.beginPath(); ctx.moveTo(0, -size * 0.08); ctx.lineTo(0, -size * 0.34); ctx.stroke();
  ctx.restore();
}

// Homing bubble projectile with a glossy highlight and wobble.
export function drawBubble(ctx, x, y, size, time) {
  const wob = 1 + Math.sin(time * 14) * 0.06;
  ctx.save();
  ctx.translate(x, y - size * 0.6);
  const grad = ctx.createRadialGradient(-size * 0.3, -size * 0.35, size * 0.1, 0, 0, size * 0.62);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.35, 'rgba(120,220,255,0.55)');
  grad.addColorStop(1, 'rgba(40,140,255,0.35)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.ellipse(0, 0, size * 0.58 * wob, size * 0.58 / wob, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(200,240,255,0.95)';
  ctx.lineWidth = Math.max(1.5, size * 0.05); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.ellipse(-size * 0.24, -size * 0.3, size * 0.14, size * 0.08, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
