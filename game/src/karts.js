// Kart rendering: one chunky vector kart, recoloured per racer, drawn from
// behind (the racing view) with steering lean, drift smoke, boost flames,
// spin, shield bubble and star sparkle states. No sprite images anywhere.

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wheel(ctx, x, y, w, h, hub) {
  ctx.fillStyle = '#14141c';
  roundRect(ctx, x - w / 2, y - h / 2, w, h, w * 0.32); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x - w / 2, y - h / 2, w * 0.34, h, w * 0.16); ctx.fill();
  ctx.fillStyle = hub;
  ctx.beginPath(); ctx.ellipse(x, y, w * 0.24, h * 0.24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#22222e';
  ctx.beginPath(); ctx.ellipse(x, y, w * 0.1, h * 0.1, 0, 0, Math.PI * 2); ctx.fill();
}

// x,y = ground centre under the kart; w = kart width in pixels.
export function drawKart(ctx, x, y, w, racer, opts = {}) {
  const {
    steer = 0, drift = 0, boost = 0, spin = 0, shield = false,
    star = false, bob = 0, brake = false, time = 0, ghost = false,
  } = opts;
  const h = w * 0.78;
  const lean = steer * w * 0.03 + drift * w * 0.05;
  const spinAngle = spin > 0 ? Math.sin(spin * Math.PI * 4) * 0.5 : 0;

  ctx.save();
  ctx.translate(x, y);
  if (ghost) ctx.globalAlpha = 0.55;
  // ground shadow
  ctx.fillStyle = 'rgba(10,6,30,0.4)';
  ctx.beginPath(); ctx.ellipse(0, -h * 0.02, w * 0.56, h * 0.1, 0, 0, Math.PI * 2); ctx.fill();

  ctx.rotate(spinAngle);
  ctx.translate(lean, -Math.abs(bob) * h * 0.03);

  // drift smoke puffs behind the rear tyres
  if (drift !== 0) {
    for (let i = 0; i < 5; i++) {
      const px = -drift * w * (0.3 + i * 0.13);
      const py = -h * 0.05 - i * h * 0.045;
      ctx.fillStyle = `rgba(240,240,255,${0.5 - i * 0.09})`;
      ctx.beginPath(); ctx.arc(px, py, w * (0.09 + i * 0.035), 0, Math.PI * 2); ctx.fill();
    }
  }
  // boost flames
  if (boost > 0) {
    for (const sx of [-0.2, 0.2]) {
      const flick = 0.8 + Math.sin(time * 42 + sx * 20) * 0.35;
      const len = h * 0.55 * flick * boost;
      const grad = ctx.createLinearGradient(0, -h * 0.16, 0, -h * 0.16 + len);
      grad.addColorStop(0, '#fff6c9'); grad.addColorStop(0.35, '#ffb03a');
      grad.addColorStop(0.75, '#ff5d3a'); grad.addColorStop(1, 'rgba(255,60,60,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(sx * w - w * 0.07, -h * 0.16);
      ctx.lineTo(sx * w + w * 0.07, -h * 0.16);
      ctx.lineTo(sx * w, -h * 0.16 + len);
      ctx.closePath(); ctx.fill();
    }
  }

  // rear wheels (big) and front wheels peeking out
  wheel(ctx, -w * 0.46, -h * 0.17, w * 0.24, h * 0.36, racer.trim);
  wheel(ctx, w * 0.46, -h * 0.17, w * 0.24, h * 0.36, racer.trim);
  wheel(ctx, -w * 0.42, -h * 0.42, w * 0.16, h * 0.24, racer.trim);
  wheel(ctx, w * 0.42, -h * 0.42, w * 0.16, h * 0.24, racer.trim);

  // chassis / body shell
  const bodyGrad = ctx.createLinearGradient(0, -h * 0.75, 0, 0);
  bodyGrad.addColorStop(0, racer.body);
  bodyGrad.addColorStop(1, shade(racer.body, -38));
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.44, -h * 0.1);
  ctx.quadraticCurveTo(-w * 0.5, -h * 0.5, -w * 0.3, -h * 0.58);
  ctx.lineTo(w * 0.3, -h * 0.58);
  ctx.quadraticCurveTo(w * 0.5, -h * 0.5, w * 0.44, -h * 0.1);
  ctx.quadraticCurveTo(0, h * 0.04, -w * 0.44, -h * 0.1);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(10,8,40,0.55)'; ctx.lineWidth = Math.max(1.5, w * 0.012); ctx.stroke();

  // side pods in trim colour
  ctx.fillStyle = racer.trim;
  roundRect(ctx, -w * 0.47, -h * 0.34, w * 0.2, h * 0.2, w * 0.06); ctx.fill();
  roundRect(ctx, w * 0.27, -h * 0.34, w * 0.2, h * 0.2, w * 0.06); ctx.fill();

  // rear wing on two struts
  ctx.fillStyle = shade(racer.trim, -10);
  ctx.fillRect(-w * 0.17, -h * 0.68, w * 0.045, h * 0.18);
  ctx.fillRect(w * 0.125, -h * 0.68, w * 0.045, h * 0.18);
  const wingGrad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  wingGrad.addColorStop(0, shade(racer.trim, -25));
  wingGrad.addColorStop(0.5, racer.trim);
  wingGrad.addColorStop(1, shade(racer.trim, -25));
  ctx.fillStyle = wingGrad;
  roundRect(ctx, -w * 0.44, -h * 0.8, w * 0.88, h * 0.125, w * 0.045); ctx.fill();
  ctx.strokeStyle = 'rgba(10,8,40,0.5)'; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = `900 ${Math.max(8, h * 0.095)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(racer.name, -w * 0.27, -h * 0.738);
  ctx.fillText('★', w * 0.3, -h * 0.738);

  // seat + driver torso
  ctx.fillStyle = '#1c1c28';
  roundRect(ctx, -w * 0.17, -h * 0.62, w * 0.34, h * 0.28, w * 0.07); ctx.fill();
  ctx.fillStyle = racer.trim;
  roundRect(ctx, -w * 0.13, -h * 0.72, w * 0.26, h * 0.26, w * 0.08); ctx.fill();
  // arms to the wheel
  ctx.strokeStyle = shade(racer.trim, -18);
  ctx.lineWidth = w * 0.055; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-w * 0.14, -h * 0.68); ctx.lineTo(-w * 0.2 + steer * w * 0.03, -h * 0.56); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w * 0.14, -h * 0.68); ctx.lineTo(w * 0.2 + steer * w * 0.03, -h * 0.56); ctx.stroke();
  // steering wheel
  ctx.strokeStyle = '#14141c'; ctx.lineWidth = w * 0.035;
  ctx.beginPath(); ctx.ellipse(steer * w * 0.03, -h * 0.57, w * 0.15, h * 0.09, steer * 0.4, 0, Math.PI * 2); ctx.stroke();

  // helmet with stripe and visor shadow
  const hx = steer * w * 0.02, hy = -h * 0.86, hr = w * 0.125;
  const helmGrad = ctx.createRadialGradient(hx - hr * 0.4, hy - hr * 0.5, hr * 0.2, hx, hy, hr * 1.15);
  helmGrad.addColorStop(0, shade(racer.helmet, 55));
  helmGrad.addColorStop(0.55, racer.helmet);
  helmGrad.addColorStop(1, shade(racer.helmet, -45));
  ctx.fillStyle = helmGrad;
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(10,8,40,0.45)'; ctx.lineWidth = Math.max(1.2, w * 0.01); ctx.stroke();
  ctx.fillStyle = racer.body;
  ctx.beginPath();
  ctx.ellipse(hx, hy - hr * 0.12, hr * 0.22, hr * 0.92, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(hx - hr * 0.42, hy - hr * 0.48, hr * 0.2, hr * 0.12, -0.6, 0, Math.PI * 2); ctx.fill();

  // exhausts + brake lights
  ctx.fillStyle = '#3a3a48';
  for (const sx of [-0.2, 0.2]) {
    ctx.beginPath(); ctx.ellipse(sx * w, -h * 0.16, w * 0.055, h * 0.045, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#101018';
    ctx.beginPath(); ctx.ellipse(sx * w, -h * 0.16, w * 0.032, h * 0.026, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a3a48';
  }
  ctx.fillStyle = brake ? '#ff2222' : '#a1121f';
  if (brake) { ctx.shadowColor = '#ff2222'; ctx.shadowBlur = w * 0.08; }
  roundRect(ctx, -w * 0.34, -h * 0.3, w * 0.16, h * 0.06, w * 0.03); ctx.fill();
  roundRect(ctx, w * 0.18, -h * 0.3, w * 0.16, h * 0.06, w * 0.03); ctx.fill();
  ctx.shadowBlur = 0;

  // number plate
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, -w * 0.11, -h * 0.42, w * 0.22, h * 0.17, w * 0.03); ctx.fill();
  ctx.fillStyle = '#173a8f';
  ctx.font = `900 ${h * 0.15}px system-ui, sans-serif`;
  ctx.fillText(String(racer.number ?? ''), 0, -h * 0.33);

  // shield bubble / star aura
  if (shield || star) {
    const pulse = 1 + Math.sin(time * 6) * 0.03;
    ctx.strokeStyle = star ? 'rgba(255,233,94,0.95)' : 'rgba(142,230,61,0.9)';
    ctx.fillStyle = star ? 'rgba(255,233,94,0.16)' : 'rgba(142,230,61,0.13)';
    ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.beginPath(); ctx.ellipse(0, -h * 0.48, w * 0.62 * pulse, h * 0.62 * pulse, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    if (star) {
      ctx.fillStyle = '#ffe95e';
      for (let i = 0; i < 6; i++) {
        const a = time * 3 + (i * Math.PI) / 3;
        drawStar(ctx, Math.cos(a) * w * 0.58, -h * 0.48 + Math.sin(a) * h * 0.55, w * 0.05);
      }
    }
  }
  ctx.restore();
}

export function drawStar(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
}

// Lighten/darken a #rrggbb colour by amt (-255..255).
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amt));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}
