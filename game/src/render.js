// Rendering: sunset sky with parallax mountains and harbor skyline, the
// pseudo-3D road (projected segment polygons with neon edge strips), and
// every roadside sprite, item box, coin, peel, bubble and rival kart,
// painted far-to-near so nearer things overlap correctly.

import { VIEW_W, VIEW_H, SEG_LEN, ROAD_W, DRAW_DIST, CAM_H, CAM_DEPTH, PLAYER_Z, clamp } from './config.js';
import { drawKart, shade } from './karts.js';
import { drawItemBox, drawCoin, drawBoostPad, drawPeel, drawBubble } from './items.js';

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(VIEW_W / 2 + (p.screen.scale * p.camera.x * VIEW_W) / 2);
  p.screen.y = Math.round(VIEW_H / 2 - (p.screen.scale * p.camera.y * VIEW_H) / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * VIEW_W / 2);
}

export function drawSky(ctx, skyOffset, hillOffset, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.62);
  grad.addColorStop(0, '#1d0b45');
  grad.addColorStop(0.38, '#5b1e7e');
  grad.addColorStop(0.62, '#c62b7d');
  grad.addColorStop(0.85, '#ff7a3d');
  grad.addColorStop(1, '#ffc94d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // stars up top
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 70; i++) {
    const sx = ((i * 173.3 - skyOffset * 12) % VIEW_W + VIEW_W) % VIEW_W;
    const sy = (i * 47.7) % (VIEW_H * 0.3);
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.5 + i));
    ctx.globalAlpha = tw * (1 - sy / (VIEW_H * 0.32));
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;

  // striped synthwave sun, low over the harbor
  const sunX = VIEW_W * 0.72 - (skyOffset * 26 % 60);
  const sunY = VIEW_H * 0.42, sunR = 92;
  const sunGrad = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
  sunGrad.addColorStop(0, '#ffe95e'); sunGrad.addColorStop(0.6, '#ff9a3d'); sunGrad.addColorStop(1, '#ff4d7e');
  ctx.save();
  ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = sunGrad; ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
  ctx.fillStyle = 'rgba(91,30,126,0.85)';
  for (let i = 0; i < 5; i++) ctx.fillRect(sunX - sunR, sunY + 18 + i * 16, sunR * 2, 3 + i * 1.6);
  ctx.restore();
  ctx.fillStyle = 'rgba(255,160,80,0.22)';
  ctx.beginPath(); ctx.arc(sunX, sunY, sunR * 1.35, 0, Math.PI * 2); ctx.fill();

  // clouds drifting with the sky layer
  ctx.fillStyle = 'rgba(255,190,200,0.5)';
  for (let i = 0; i < 9; i++) {
    const cx = (((i * 311 + time * 4 - skyOffset * 40) % (VIEW_W + 360)) + VIEW_W + 360) % (VIEW_W + 360) - 180;
    const cy = 46 + (i % 4) * 44;
    const cw = 90 + (i % 3) * 55;
    for (const [ox, oy, r] of [[0, 0, 0.32], [-0.3, 0.08, 0.24], [0.3, 0.08, 0.26]]) {
      ctx.beginPath(); ctx.ellipse(cx + ox * cw, cy + oy * cw, cw * r, cw * r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  drawMountainLayer(ctx, hillOffset * 0.35, VIEW_H * 0.52, 120, '#3d1663', 0.9);
  drawMountainLayer(ctx, hillOffset * 0.7, VIEW_H * 0.56, 86, '#2a0f4d', 1.7);
  drawHarborSkyline(ctx, hillOffset);
}

function drawMountainLayer(ctx, offset, baseY, amp, color, seed) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  for (let x = 0; x <= VIEW_W; x += 16) {
    const t = (x + offset * 90) * 0.004 * seed;
    const y = baseY - Math.abs(Math.sin(t) * amp + Math.sin(t * 2.7) * amp * 0.35);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW_W, baseY + 90); ctx.lineTo(0, baseY + 90);
  ctx.closePath(); ctx.fill();
}

function drawHarborSkyline(ctx, offset) {
  const baseY = VIEW_H * 0.575;
  ctx.fillStyle = '#1c0a3d';
  const shift = ((offset * 130) % 240 + 240) % 240;
  for (let x = -shift - 240; x < VIEW_W + 240; x += 240) {
    // warehouse blocks + a crane silhouette, repeating along the shore
    ctx.fillRect(x + 10, baseY - 44, 92, 44);
    ctx.fillRect(x + 116, baseY - 64, 58, 64);
    ctx.fillRect(x + 186, baseY - 34, 44, 34);
    ctx.fillRect(x + 70, baseY - 118, 7, 118);            // crane mast
    ctx.fillRect(x + 30, baseY - 118, 128, 7);           // crane jib
    ctx.fillRect(x + 140, baseY - 118, 3, 42);           // cable
    ctx.fillRect(x + 128, baseY - 78, 27, 15);           // hanging container
  }
  // lit windows
  ctx.fillStyle = 'rgba(255,214,120,0.9)';
  for (let i = 0; i < 90; i++) {
    const wx = ((i * 137.5 - offset * 130) % VIEW_W + VIEW_W) % VIEW_W;
    const wy = baseY - 12 - (i * 29 % 46);
    ctx.fillRect(wx, wy, 4, 5);
  }
  // sea strip under the skyline
  const sea = ctx.createLinearGradient(0, baseY, 0, baseY + 46);
  sea.addColorStop(0, '#7a2b8f'); sea.addColorStop(1, '#2a1a6e');
  ctx.fillStyle = sea;
  ctx.fillRect(0, baseY, VIEW_W, 46);
  ctx.fillStyle = 'rgba(255,190,120,0.5)';
  for (let i = 0; i < 40; i++) {
    const rx = ((i * 211 - offset * 200) % VIEW_W + VIEW_W) % VIEW_W;
    ctx.fillRect(rx, baseY + 4 + (i * 13 % 36), 26 + (i % 4) * 12, 2);
  }
}

// --- roadside sprite painters (x,y = ground point, s = pixel scale unit) ---
const SPRITES = {
  palm(ctx, x, y, s, spr, time) {
    const h = s * 1500;
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = Math.max(2, s * 90); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + s * 120, y - h * 0.6, x + s * 260, y - h);
    ctx.stroke();
    const tx = x + s * 260, ty = y - h;
    ctx.strokeStyle = '#1f9d63'; ctx.lineWidth = Math.max(2, s * 55);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + Math.sin(time * 1.3 + x) * 0.05;
      ctx.beginPath(); ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + Math.cos(a) * s * 520, ty + Math.sin(a) * s * 300 - s * 160,
        tx + Math.cos(a) * s * 820, ty + Math.sin(a) * s * 420 + s * 260);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath(); ctx.arc(tx - s * 70, ty + s * 90, s * 85, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(tx + s * 80, ty + s * 100, s * 75, 0, Math.PI * 2); ctx.fill();
  },
  lamp(ctx, x, y, s) {
    const h = s * 1250;
    ctx.strokeStyle = '#23233a'; ctx.lineWidth = Math.max(2, s * 55); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h);
    ctx.quadraticCurveTo(x, y - h - s * 160, x + (x < VIEW_W / 2 ? s * 340 : -s * 340), y - h - s * 150);
    ctx.stroke();
    const lx = x + (x < VIEW_W / 2 ? s * 340 : -s * 340), ly = y - h - s * 140;
    const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, s * 420);
    glow.addColorStop(0, 'rgba(255,230,160,0.85)'); glow.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lx, ly, s * 420, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(lx, ly, Math.max(2, s * 75), 0, Math.PI * 2); ctx.fill();
  },
  cone(ctx, x, y, s) {
    const w = s * 300, h = s * 430;
    ctx.fillStyle = '#ff6a2a';
    ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x, y - h); ctx.lineTo(x + w / 2, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.3, y - h * 0.42); ctx.lineTo(x + w * 0.3, y - h * 0.42);
    ctx.lineTo(x + w * 0.2, y - h * 0.66); ctx.lineTo(x - w * 0.2, y - h * 0.66);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d94f16'; ctx.fillRect(x - w * 0.62, y - s * 40, w * 1.24, s * 45);
  },
  billboard(ctx, x, y, s, spr) {
    const w = s * 2100, h = s * 980;
    ctx.fillStyle = '#23233a';
    ctx.fillRect(x - w * 0.32, y - h * 0.55, s * 90, h * 0.55);
    ctx.fillRect(x + w * 0.24, y - h * 0.55, s * 90, h * 0.55);
    const grad = ctx.createLinearGradient(x, y - h * 1.5, x, y - h * 0.5);
    grad.addColorStop(0, shade(spr.color, 30)); grad.addColorStop(1, shade(spr.color, -45));
    ctx.fillStyle = grad;
    ctx.fillRect(x - w / 2, y - h * 1.5, w, h);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2, s * 45);
    ctx.strokeRect(x - w / 2, y - h * 1.5, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.max(9, h * 0.42)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(spr.text, x, y - h);
  },
  crane(ctx, x, y, s) {
    const h = s * 2600;
    ctx.strokeStyle = '#ffb03a'; ctx.lineWidth = Math.max(2, s * 110); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - s * 500, y); ctx.lineTo(x, y - h); ctx.lineTo(x + s * 500, y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - s * 1500, y - h); ctx.lineTo(x + s * 1900, y - h); ctx.stroke();
    ctx.lineWidth = Math.max(1.5, s * 40);
    ctx.beginPath(); ctx.moveTo(x + s * 1300, y - h); ctx.lineTo(x + s * 1300, y - h * 0.55); ctx.stroke();
    ctx.fillStyle = '#39c2ff';
    ctx.fillRect(x + s * 950, y - h * 0.55, s * 700, s * 330);
    ctx.strokeStyle = 'rgba(10,20,60,0.5)'; ctx.lineWidth = Math.max(1, s * 26);
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(x + s * (950 + i * 175), y - h * 0.55);
      ctx.lineTo(x + s * (950 + i * 175), y - h * 0.55 + s * 330); ctx.stroke();
    }
  },
  container(ctx, x, y, s, spr) {
    const w = s * 1900, h = s * 760;
    for (let level = 0; level < 2; level++) {
      const cy = y - level * h;
      ctx.fillStyle = level === 0 ? spr.color : shade(spr.color, 28);
      ctx.fillRect(x - w / 2, cy - h, w, h);
      ctx.strokeStyle = 'rgba(10,20,60,0.45)'; ctx.lineWidth = Math.max(1, s * 30);
      ctx.strokeRect(x - w / 2, cy - h, w, h);
      for (let i = 1; i < 7; i++) {
        ctx.beginPath(); ctx.moveTo(x - w / 2 + (w / 7) * i, cy - h);
        ctx.lineTo(x - w / 2 + (w / 7) * i, cy); ctx.stroke();
      }
    }
  },
  neon(ctx, x, y, s, spr, time) {
    const h = s * 1500;
    ctx.strokeStyle = '#23233a'; ctx.lineWidth = Math.max(2, s * 70);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke();
    const flicker = 0.82 + Math.sin(time * 24 + x) * 0.18;
    ctx.save();
    ctx.globalAlpha = flicker;
    ctx.shadowColor = spr.color; ctx.shadowBlur = s * 260;
    ctx.strokeStyle = spr.color; ctx.lineWidth = Math.max(2, s * 60);
    ctx.beginPath(); ctx.arc(x, y - h - s * 330, s * 330, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = spr.color;
    ctx.font = `900 ${Math.max(10, s * 430)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('K', x, y - h - s * 320);
    ctx.restore();
  },
  boat(ctx, x, y, s, spr, time) {
    const bob = Math.sin(time * 1.6 + x * 0.01) * s * 60;
    ctx.fillStyle = '#f2f2f2';
    ctx.beginPath();
    ctx.moveTo(x - s * 900, y + bob); ctx.lineTo(x + s * 900, y + bob);
    ctx.lineTo(x + s * 620, y + s * 330 + bob); ctx.lineTo(x - s * 620, y + s * 330 + bob);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c2185b'; ctx.fillRect(x - s * 900, y + bob - s * 60, s * 1800, s * 70);
    ctx.strokeStyle = '#5b4636'; ctx.lineWidth = Math.max(2, s * 55);
    ctx.beginPath(); ctx.moveTo(x, y + bob); ctx.lineTo(x, y - s * 1700 + bob); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.moveTo(x + s * 60, y - s * 1650 + bob); ctx.lineTo(x + s * 60, y - s * 150 + bob);
    ctx.lineTo(x + s * 820, y - s * 150 + bob); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(x - s * 60, y - s * 1500 + bob); ctx.lineTo(x - s * 60, y - s * 150 + bob);
    ctx.lineTo(x - s * 620, y - s * 150 + bob); ctx.closePath(); ctx.fill();
  },
  balloon(ctx, x, y, s, spr, time) {
    const by = y - s * 3200 + Math.sin(time * 0.9 + x) * s * 120;
    const r = s * 620;
    const grad = ctx.createLinearGradient(x - r, by, x + r, by);
    grad.addColorStop(0, shade(spr.color, -30)); grad.addColorStop(0.5, '#ffffff'); grad.addColorStop(1, shade(spr.color, -30));
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.ellipse(x, by, r, r * 1.12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = spr.color;
    ctx.beginPath(); ctx.ellipse(x, by, r * 0.42, r * 1.12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(30,20,60,0.7)'; ctx.lineWidth = Math.max(1, s * 26);
    ctx.beginPath(); ctx.moveTo(x - r * 0.4, by + r); ctx.lineTo(x - s * 160, by + r * 1.75); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + r * 0.4, by + r); ctx.lineTo(x + s * 160, by + r * 1.75); ctx.stroke();
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(x - s * 190, by + r * 1.72, s * 380, s * 300);
  },
  grandstand(ctx, x, y, s, spr, time) {
    const w = s * 3300, h = s * 1350;
    ctx.fillStyle = '#2c2c48';
    ctx.fillRect(x - w / 2, y - h, w, h);
    // crowd dots, bouncing
    const colors = ['#ff4d7e', '#ffd23f', '#39c2ff', '#8ee63d', '#ffffff', '#ff8a3d'];
    for (let row = 0; row < 5; row++) {
      for (let i = 0; i < 26; i++) {
        const cx = x - w / 2 + (i + 0.5) * (w / 26);
        const cy = y - h + (row + 0.6) * (h / 6) + Math.abs(Math.sin(time * 5 + i * 1.7 + row)) * -s * 55;
        ctx.fillStyle = colors[(i + row * 3) % colors.length];
        ctx.beginPath(); ctx.arc(cx, cy, Math.max(1.5, s * 62), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.fillStyle = '#ff4d7e';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.56, y - h); ctx.lineTo(x, y - h - s * 520); ctx.lineTo(x + w * 0.56, y - h);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.max(9, s * 300)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('HARBOR GP', x, y - h - s * 170);
  },
  flag(ctx, x, y, s, spr, time) {
    const h = s * 1500;
    ctx.strokeStyle = '#e8e8f2'; ctx.lineWidth = Math.max(2, s * 45);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - h); ctx.stroke();
    const wave = Math.sin(time * 7 + x * 0.05) * s * 90;
    ctx.fillStyle = spr.color;
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.quadraticCurveTo(x + s * 380, y - h + s * 90 + wave, x + s * 720, y - h + s * 190 + wave);
    ctx.quadraticCurveTo(x + s * 380, y - h + s * 300 + wave, x, y - h + s * 430);
    ctx.closePath(); ctx.fill();
  },
  lighthouse(ctx, x, y, s, spr, time) {
    const h = s * 3400, w = s * 760;
    for (let i = 0; i < 6; i++) {
      const segH = h / 6, shrink = i * s * 42;
      ctx.fillStyle = i % 2 === 0 ? '#f2f2f2' : '#e63b4e';
      ctx.beginPath();
      ctx.moveTo(x - w / 2 + shrink, y - i * segH);
      ctx.lineTo(x + w / 2 - shrink, y - i * segH);
      ctx.lineTo(x + w / 2 - shrink - s * 42, y - (i + 1) * segH);
      ctx.lineTo(x - w / 2 + shrink + s * 42, y - (i + 1) * segH);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#23233a';
    ctx.fillRect(x - w * 0.34, y - h - s * 330, w * 0.68, s * 330);
    ctx.fillStyle = '#ffe95e';
    ctx.beginPath(); ctx.arc(x, y - h - s * 165, s * 150, 0, Math.PI * 2); ctx.fill();
    // rotating beam
    const a = time * 0.7;
    ctx.save();
    ctx.globalAlpha = 0.16 + Math.abs(Math.sin(a)) * 0.14;
    ctx.fillStyle = '#fff3a0';
    ctx.beginPath();
    ctx.moveTo(x, y - h - s * 165);
    ctx.lineTo(x + Math.cos(a) * s * 5200, y - h - s * 165 + Math.sin(a) * s * 900 - s * 420);
    ctx.lineTo(x + Math.cos(a) * s * 5200, y - h - s * 165 + Math.sin(a) * s * 900 + s * 420);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#23233a';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.42, y - h - s * 330); ctx.lineTo(x, y - h - s * 760); ctx.lineTo(x + w * 0.42, y - h - s * 330);
    ctx.closePath(); ctx.fill();
  },
};

// Main scene render. state carries everything main.js owns.
export function renderScene(ctx, state) {
  const { track, position, playerX, time, rivals, peels, bubbles, skyOffset, hillOffset } = state;
  const segments = track.segments;
  const total = track.totalSegments;
  const baseIndex = Math.floor(position / SEG_LEN) % total;
  const basePercent = (position % SEG_LEN) / SEG_LEN;
  const playerSegment = segments[(baseIndex + Math.floor(PLAYER_Z / SEG_LEN)) % total];
  const playerPercent = ((position + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = playerSegment.p1.world.y + (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPercent;
  const maxY = VIEW_H;

  drawSky(ctx, skyOffset, hillOffset, time);

  let x = 0;
  let dx = -(segments[baseIndex].curve * basePercent);
  let clipY = maxY;

  // project every visible segment first (near to far, accumulating curve)
  const visible = [];
  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = segments[(baseIndex + n) % total];
    seg.looped = baseIndex + n >= total;
    seg.fog = Math.pow(n / DRAW_DIST, 2) * 0.72;
    seg.clip = clipY;
    const camZ = position - (seg.looped ? track.trackLength : 0);
    project(seg.p1, playerX * ROAD_W - x, playerY + CAM_H, camZ);
    project(seg.p2, playerX * ROAD_W - x - dx, playerY + CAM_H, camZ);
    x += dx;
    dx += seg.curve;
    visible.push(seg);
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= clipY) {
      seg.hidden = true;
    } else {
      seg.hidden = false;
      clipY = seg.p1.screen.y;
    }
  }

  // paint far to near
  for (let n = DRAW_DIST - 1; n > 0; n--) {
    const seg = visible[n];
    if (seg.hidden) continue;
    const p1 = seg.p1.screen, p2 = seg.p2.screen;
    const alt = seg.alt;

    // ground: promenade grass on the left, harbor water on the right
    polygon(ctx, 0, p2.y, VIEW_W / 2, p2.y, VIEW_W / 2, p1.y, 0, p1.y, alt ? '#12604f' : '#177a5e');
    polygon(ctx, VIEW_W / 2, p2.y, VIEW_W, p2.y, VIEW_W, p1.y, VIEW_W / 2, p1.y, alt ? '#1a4a7d' : '#1f558c');
    // sparkle flecks on the water and grass, deterministic per segment
    if (seg.index % 2 === 0) {
      const fleckY = (p1.y + p2.y) / 2;
      const fleckH = Math.max(1, (p1.y - p2.y) * 0.16);
      ctx.fillStyle = 'rgba(255,205,150,0.5)';
      const wx = VIEW_W * (0.78 + ((seg.index * 37) % 20) / 100);
      ctx.fillRect(wx, fleckY, Math.max(2, p1.w * 0.09), fleckH);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      const gx = VIEW_W * (0.04 + ((seg.index * 53) % 18) / 100);
      ctx.fillRect(gx, fleckY, Math.max(2, p1.w * 0.06), fleckH);
    }
    // promenade shoulders
    const shoulder = 1.28;
    polygon(ctx, p1.x - p1.w * shoulder, p1.y, p1.x + p1.w * shoulder, p1.y,
      p2.x + p2.w * shoulder, p2.y, p2.x - p2.w * shoulder, p2.y, alt ? '#c9a06b' : '#bd955f');
    // rumble strips
    const r1 = p1.w * 1.13, r2 = p2.w * 1.13;
    polygon(ctx, p1.x - r1, p1.y, p1.x + r1, p1.y, p2.x + r2, p2.y, p2.x - r2, p2.y,
      alt ? '#e63b4e' : '#f4f4f8');
    // asphalt
    polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y,
      alt ? '#3b3b4f' : '#414156');
    // neon edge strips (the harbor at dusk)
    const edge = Math.max(1, p1.w * 0.016);
    polygon(ctx, p1.x - p1.w, p1.y, p1.x - p1.w + edge * 2, p1.y,
      p2.x - p2.w + Math.max(1, p2.w * 0.032), p2.y, p2.x - p2.w, p2.y, '#22d3ee');
    polygon(ctx, p1.x + p1.w - edge * 2, p1.y, p1.x + p1.w, p1.y,
      p2.x + p2.w, p2.y, p2.x + p2.w - Math.max(1, p2.w * 0.032), p2.y, '#ff4d7e');
    // lane dashes
    if (alt) {
      for (const laneX of [-1 / 3, 1 / 3]) {
        const lw1 = Math.max(1, p1.w * 0.014), lw2 = Math.max(1, p2.w * 0.014);
        polygon(ctx, p1.x + p1.w * laneX - lw1, p1.y, p1.x + p1.w * laneX + lw1, p1.y,
          p2.x + p2.w * laneX + lw2, p2.y, p2.x + p2.w * laneX - lw2, p2.y, 'rgba(255,255,255,0.85)');
      }
    }
    // start/finish checkers
    if (seg.index === 0) {
      const cols = 10;
      for (let c = 0; c < cols; c++) {
        const t0 = -1 + (c / cols) * 2, t1 = -1 + ((c + 1) / cols) * 2;
        polygon(ctx, p1.x + p1.w * t0, p1.y, p1.x + p1.w * t1, p1.y,
          p2.x + p2.w * t1, p2.y, p2.x + p2.w * t0, p2.y, c % 2 === 0 ? '#111118' : '#ffffff');
      }
    }
    // boost pads on this segment
    for (const pad of seg.pads) {
      drawBoostPad(ctx,
        p1.x + p1.w * pad.offset, p1.y, p2.x + p2.w * pad.offset, p2.y,
        p1.w * 0.24, p2.w * 0.24, time, pad.shortcut);
    }
    // distance haze
    if (seg.fog > 0.04) {
      ctx.fillStyle = `rgba(255,150,110,${seg.fog * 0.55})`;
      ctx.fillRect(0, p2.y, VIEW_W, p1.y - p2.y + 1);
    }

    const scale = p1.scale;
    const spriteScale = (scale * VIEW_W) / 2; // px per world unit at this depth
    // roadside scenery
    for (const spr of seg.sprites) {
      const sx = p1.x + scale * spr.offset * ROAD_W * VIEW_W / 2;
      const s = spriteScale * 0.001 * (spr.scale || 1);
      if (s * 1500 < 3) continue;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, VIEW_W, seg.clip); ctx.clip();
      SPRITES[spr.type]?.(ctx, sx, p1.y, s, spr, time);
      ctx.restore();
    }
    // coins and item boxes sitting on the road
    for (const coin of seg.coins) {
      if (coin.taken) continue;
      const cx = p1.x + p1.w * coin.offset;
      const size = clamp(p1.w * 0.15, 0, 56);
      if (size > 4) drawCoin(ctx, cx, p1.y, size, time);
    }
    for (const box of seg.boxes) {
      if (box.taken) continue;
      const bx = p1.x + p1.w * box.offset;
      const size = clamp(p1.w * 0.3, 0, 104);
      if (size > 6) drawItemBox(ctx, bx, p1.y, size, time, box.spin);
    }
    // dropped peels
    for (const peel of peels) {
      if (peel.segment !== seg.index) continue;
      const px = p1.x + p1.w * peel.offset;
      const size = clamp(p1.w * 0.3, 0, 120);
      if (size > 5) drawPeel(ctx, px, p1.y, size);
    }
    // rival karts on this segment
    for (const rival of rivals) {
      if (rival.segmentIndex !== seg.index) continue;
      const rx = p1.x + p1.w * rival.offset;
      const kartW = clamp(p1.w * 0.58, 0, 360);
      if (kartW < 8) continue;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, VIEW_W, Math.max(seg.clip, p1.y + 4)); ctx.clip();
      drawKart(ctx, rx, p1.y, kartW, rival.racer, {
        steer: rival.steerVis, drift: rival.driftVis, boost: rival.boostVis,
        spin: rival.spinTimer > 0 ? 1 - rival.spinTimer : 0,
        shield: rival.shieldTimer > 0, star: rival.starTimer > 0,
        bob: Math.sin(time * 18 + rival.phase) * rival.speedRatio,
        time,
      });
      ctx.restore();
      // name tag when close enough to read
      if (kartW > 90) {
        ctx.font = `800 ${clamp(kartW * 0.11, 11, 20)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(10,6,40,0.55)';
        const label = rival.racer.name;
        const tw = ctx.measureText(label).width + 16;
        ctx.beginPath(); ctx.roundRect(rx - tw / 2, p1.y - kartW * 1.02, tw, 24, 12); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillText(label, rx, p1.y - kartW * 1.02 + 17);
      }
    }
    // homing bubbles in flight
    for (const bubble of bubbles) {
      if (bubble.segmentIndex !== seg.index) continue;
      const bx = p1.x + p1.w * bubble.offset;
      const size = clamp(p1.w * 0.42, 0, 170);
      if (size > 6) drawBubble(ctx, bx, p1.y, size, time);
    }
  }

  return { playerSegment, playerY };
}

// Speed lines + vignette when boosting: cheap, reads instantly.
export function drawSpeedFx(ctx, intensity, time) {
  if (intensity <= 0.02) return;
  ctx.save();
  ctx.strokeStyle = `rgba(255,255,255,${0.35 * intensity})`;
  ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + Math.sin(i * 7.3) * 0.2;
    const r0 = 330 + ((time * 900 + i * 137) % 260);
    const cx = VIEW_W / 2 + Math.cos(a) * r0 * 1.35;
    const cy = VIEW_H / 2 + Math.sin(a) * r0 * 0.8;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * 90 * intensity, cy + Math.sin(a) * 54 * intensity);
    ctx.stroke();
  }
  const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
  vig.addColorStop(0, 'rgba(20,0,60,0)');
  vig.addColorStop(1, `rgba(20,0,60,${0.42 * intensity})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.restore();
}
