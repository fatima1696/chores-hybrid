import { clamp, lerp, easeOutCubic, easeOutBack, hash01 } from './math.js';

export function drawPlateLayer(ctx, img, {
  scale = 1.06,
  focusX = 0.5,
  focusY = 0.5,
  panX = 0,
  panY = 0,
  vibeAmp = 0,
  time = 0,
  alpha = 1,
  dim = 0,
  tint = null,
} = {}) {
  const W = 1080, H = 1920;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);

  if (!img) {
    const g = ctx.createRadialGradient(540, 960, 80, 540, 960, 1200);
    g.addColorStop(0, '#2a221c');
    g.addColorStop(1, '#120f0d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    return;
  }

  const s = Math.max(1.02, scale);
  const vibeX = vibeAmp > 0 ? Math.sin(time * 58) * vibeAmp : 0;
  const vibeY = vibeAmp > 0 ? Math.cos(time * 67) * vibeAmp * 0.75 : 0;
  const driftX = Math.sin(time * 0.82) * 7 + vibeX + panX;
  const driftY = Math.cos(time * 0.64) * 5 + vibeY + panY;

  // Cover-fit image to 1080x1920
  const imgAspect = img.naturalWidth / img.naturalHeight;
  const stageAspect = W / H;
  let drawW = W, drawH = H;
  if (imgAspect > stageAspect) {
    drawH = H;
    drawW = H * imgAspect;
  } else {
    drawW = W;
    drawH = W / imgAspect;
  }

  const fx = clamp(focusX * W + driftX, 540 / s, W - 540 / s);
  const fy = clamp(focusY * H + driftY, 960 / s, H - 960 / s);

  ctx.translate(W / 2, H / 2);
  ctx.scale(s, s);
  ctx.translate(-fx, -fy);

  ctx.drawImage(img, (W - drawW) / 2, (H - drawH) / 2, drawW, drawH);

  if (dim > 0) {
    ctx.fillStyle = `rgba(14, 11, 9, ${clamp(dim, 0, 0.92)})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (tint) {
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, W, H);
  }

  ctx.restore();
}

export function drawAtmosphericDust(ctx, time, count = 28, color = 'rgba(255, 224, 158, 0.45)') {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const x0 = hash01(i * 11.3) * 1080;
    const y0 = hash01(i * 23.7) * 1920;
    const spd = 14 + hash01(i * 37.1) * 26;
    const r = 1.6 + hash01(i * 53.9) * 3.2;
    const x = (x0 + Math.sin(time * 0.7 + i) * 24 + 1080) % 1080;
    const y = (y0 - time * spd + 1920 * 10) % 1920;
    const tw = 0.35 + 0.65 * Math.sin(time * 2.2 + i * 1.7) ** 2;
    ctx.globalAlpha = tw * 0.65;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawVignette(ctx, strength = 0.42) {
  ctx.save();
  const g = ctx.createRadialGradient(540, 960, 420, 540, 960, 1260);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(10, 8, 6, ${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1080, 1920);
  ctx.restore();
}

export function drawCircularLens(ctx, img, {
  cx = 540, cy = 880, radius = 290, zoom = 1.65,
  imgFocusX = 0.5, imgFocusY = 0.48,
  ringColor = '#f6c453', label = '', progress = 1, time = 0
} = {}) {
  const p = easeOutBack(clamp(progress, 0, 1));
  const r = Math.max(1, radius * p);

  ctx.save();
  // Soft outer glow
  ctx.shadowColor = ringColor;
  ctx.shadowBlur = 34;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#15110e';
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
  ctx.clip();

  if (img) {
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const drawH = r * 2.2 * zoom;
    const drawW = drawH * (iw / ih);
    const ox = cx - drawW * imgFocusX + Math.sin(time * 1.1) * 8;
    const oy = cy - drawH * imgFocusY + Math.cos(time * 0.9) * 6;
    ctx.drawImage(img, ox, oy, drawW, drawH);
  }
  // Subtle glass reflection arc
  const sheen = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  sheen.addColorStop(0, 'rgba(255,255,255,0.18)');
  sheen.addColorStop(0.35, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(246,196,83,0.12)');
  ctx.fillStyle = sheen;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();

  // Crisp gold/cyan ring border
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  if (label && p > 0.4) {
    ctx.globalAlpha = clamp((p - 0.4) / 0.6, 0, 1);
    drawEditorialBadge(ctx, cx, cy + r + 48, label, ringColor);
  }
  ctx.restore();
}

export function drawEditorialBadge(ctx, cx, cy, text, accent = '#f6c453', subtext = '') {
  ctx.save();
  ctx.font = `800 30px 'Inter', -apple-system, sans-serif`;
  const tw = ctx.measureText(text).width;
  const subW = subtext ? (ctx.font = `600 22px 'Inter', -apple-system, sans-serif`, ctx.measureText(subtext).width) : 0;
  const w = Math.max(tw, subW) + 64;
  const h = subtext ? 104 : 66;

  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = 'rgba(18, 14, 12, 0.88)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 18);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 30px 'Inter', -apple-system, sans-serif`;
  ctx.fillStyle = '#fdf8ef';
  ctx.fillText(text, cx, subtext ? cy - 16 : cy);

  if (subtext) {
    ctx.font = `600 22px 'Inter', -apple-system, sans-serif`;
    ctx.fillStyle = accent;
    ctx.fillText(subtext, cx, cy + 20);
  }
  ctx.restore();
}

export function drawStudyPapersFan(ctx, u, t, L) {
  ctx.save();
  const count = 9;
  for (let i = 0; i < count; i++) {
    const enter = easeOutBack(clamp((u * 1.4 - i * 0.055) / 0.35, 0, 1));
    if (enter <= 0.01) continue;
    const angle = lerp(-0.52, 0.52, i / (count - 1)) * enter;
    const cx = 540 + (i - 4) * 38 * enter;
    const cy = 1120 - Math.abs(i - 4) * 18 + (1 - enter) * 260;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle + Math.sin(t * 1.6 + i) * 0.015);
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#f6f1e9';
    ctx.beginPath();
    ctx.roundRect(-165, -225, 330, 450, 14);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Header bar & simulated text lines
    ctx.fillStyle = i === 4 ? '#f6c453' : '#d8cfc0';
    ctx.fillRect(-130, -185, 260, 18);
    ctx.fillStyle = '#c2b8a8';
    for (let ln = 0; ln < 11; ln++) {
      const lw = ln % 3 === 2 ? 170 : 250;
      ctx.fillRect(-130, -140 + ln * 28, lw, 10);
    }
    if (i === 4) {
      // Gold highlighter sweep
      const hi = easeOutCubic(clamp((u - 0.25) / 0.35, 0, 1));
      ctx.fillStyle = 'rgba(246, 196, 83, 0.55)';
      ctx.fillRect(-132, -88, 254 * hi, 18);
      ctx.fillRect(-132, -32, 210 * hi, 18);
    }
    ctx.restore();
  }

  // Animated cohort counter card
  const pop = easeOutBack(clamp((u - 0.12) / 0.32, 0, 1));
  if (pop > 0.02) {
    const num = Math.round(lerp(0, 500000, easeOutCubic(clamp((u - 0.1) / 0.55, 0, 1))));
    const formatted = num.toLocaleString('en-US');
    ctx.save();
    ctx.translate(540, 1455);
    ctx.scale(pop, pop);
    drawEditorialBadge(ctx, 0, 0, formatted + (L.cohort.includes('PERSONAS') ? ' PERSONAS' : ' PEOPLE'), '#f6c453', L.cohortSub);
    ctx.restore();
  }
  ctx.restore();
}

export function drawRiskStatCard(ctx, u, L) {
  const pop = easeOutBack(clamp(u / 0.35, 0, 1));
  const pct = Math.round(lerp(0, 21, easeOutCubic(clamp((u - 0.1) / 0.5, 0, 1))));
  ctx.save();
  ctx.translate(540, 1465);
  ctx.scale(pop, pop);

  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 32;
  ctx.fillStyle = 'rgba(18, 14, 12, 0.90)';
  ctx.strokeStyle = '#f6c453';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-340, -118, 680, 236, 26);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 108px 'Inter', -apple-system, sans-serif`;
  ctx.fillStyle = '#f6c453';
  ctx.fillText(`-${pct}%`, 0, -24);

  ctx.font = `800 30px 'Inter', -apple-system, sans-serif`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(L.riskTitle, 0, 50);

  ctx.font = `600 22px 'Inter', -apple-system, sans-serif`;
  ctx.fillStyle = 'rgba(246, 196, 83, 0.85)';
  ctx.fillText(L.riskSub, 0, 86);
  ctx.restore();
}

export function drawThresholdBarOverlay(ctx, u, mode, L) {
  // mode: 'rise' (creeping up) | 'drop' (chores pulling bar back down)
  const barVal = mode === 'rise'
    ? lerp(0.32, 0.84, easeOutCubic(clamp(u / 0.72, 0, 1)))
    : lerp(0.84, 0.34, easeOutCubic(clamp(u / 0.72, 0, 1)));

  const x = 110, y = 1180, w = 860, h = 420;
  ctx.save();
  ctx.fillStyle = 'rgba(16, 13, 11, 0.86)';
  ctx.strokeStyle = 'rgba(246, 196, 83, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 24);
  ctx.fill();
  ctx.stroke();

  // Normal life items sitting at ~0.42 height
  const items = L.normalLife;
  const baseLineY = y + h - 75;
  const maxBarH = 260;

  items.forEach((lbl, idx) => {
    const bx = x + 95 + idx * 195;
    const itemH = 110 + (idx % 2) * 18;
    const below = (itemH / maxBarH) < barVal;
    ctx.fillStyle = below ? 'rgba(148, 163, 184, 0.35)' : 'rgba(246, 196, 83, 0.82)';
    ctx.beginPath();
    ctx.roundRect(bx - 48, baseLineY - itemH, 96, itemH, [12, 12, 4, 4]);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.font = `700 20px 'Inter', -apple-system, sans-serif`;
    ctx.fillStyle = below ? 'rgba(220,220,220,0.55)' : '#fdf8ef';
    ctx.fillText(lbl, bx, baseLineY + 30);
  });

  // Moving threshold line
  const lineY = baseLineY - barVal * maxBarH;
  const lineColor = mode === 'rise' ? '#ef4444' : '#34d399';
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 4.5;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.moveTo(x + 34, lineY);
  ctx.lineTo(x + w - 34, lineY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Tag pill on threshold line
  ctx.fillStyle = lineColor;
  ctx.beginPath();
  ctx.roundRect(x + w - 330, lineY - 38, 296, 34, 10);
  ctx.fill();
  ctx.font = `800 19px 'Inter', -apple-system, sans-serif`;
  ctx.fillStyle = '#120f0d';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(mode === 'rise' ? L.barHigh : L.barLow, x + w - 182, lineY - 21);

  ctx.font = `800 24px 'Inter', -apple-system, sans-serif`;
  ctx.fillStyle = '#f6c453';
  ctx.textAlign = 'left';
  ctx.fillText(L.barLabel, x + 36, y + 40);
  ctx.restore();
}

export function drawOpenLoopRings(ctx, u, time, closed, L) {
  const items = L.openLoops;
  const positions = [
    { x: 255, y: 1410 },
    { x: 540, y: 1410 },
    { x: 825, y: 1410 },
  ];
  ctx.save();
  items.forEach((lbl, i) => {
    const { x, y } = positions[i];
    const closeP = closed ? easeOutCubic(clamp((u - i * 0.16) / 0.42, 0, 1)) : 0;
    const r = 82;

    ctx.fillStyle = 'rgba(16, 13, 11, 0.82)';
    ctx.beginPath();
    ctx.arc(x, y, r + 14, 0, Math.PI * 2);
    ctx.fill();

    // Background ring
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();

    // Active arc (spinning incomplete coral loop -> full emerald checkmark)
    ctx.strokeStyle = closeP > 0.75 ? '#34d399' : '#ef6b4a';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (closeP < 0.05) {
      const a0 = time * 2.2 + i * 1.4;
      ctx.arc(x, y, r, a0, a0 + Math.PI * 1.35);
    } else {
      ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lerp(0.68, 1.0, closeP));
    }
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 22px 'Inter', -apple-system, sans-serif`;
    ctx.fillStyle = '#fdf8ef';
    ctx.fillText(lbl, x, y + (closeP > 0.75 ? 24 : 0));

    if (closeP > 0.75) {
      ctx.font = `900 38px 'Inter', -apple-system, sans-serif`;
      ctx.fillStyle = '#34d399';
      ctx.fillText('✓', x, y - 16);
    }
  });
  ctx.restore();
}

export function drawCortisolCurveCard(ctx, u, L) {
  const x = 100, y = 1220, w = 880, h = 380;
  const drawP = easeOutCubic(clamp(u / 0.68, 0, 1));
  ctx.save();
  ctx.fillStyle = 'rgba(16, 13, 11, 0.88)';
  ctx.strokeStyle = 'rgba(239, 107, 74, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 24);
  ctx.fill();
  ctx.stroke();

  ctx.font = `800 26px 'Inter', -apple-system, sans-serif`;
  ctx.fillStyle = '#fdf8ef';
  ctx.fillText(L.cortisolLabel, x + 36, y + 48);

  const gx = x + 56, gy = y + 96, gw = w - 112, gh = 210;
  // Grid
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1.5;
  for (let r = 0; r <= 3; r++) {
    const ly = gy + (gh / 3) * r;
    ctx.beginPath();
    ctx.moveTo(gx, ly);
    ctx.lineTo(gx + gw, ly);
    ctx.stroke();
  }

  // Healthy steep morning-to-evening drop (green dashed)
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 4;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const f = (i / 40) * drawP;
    const px = gx + f * gw;
    const py = gy + gh * (0.14 + 0.78 * Math.pow(f, 0.75));
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // Cluttered flat elevated cortisol curve (coral red solid)
  ctx.strokeStyle = '#ef6b4a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const f = (i / 40) * drawP;
    const px = gx + f * gw;
    const py = gy + gh * (0.28 + 0.14 * f + Math.sin(f * 9) * 0.03);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Legend
  ctx.font = `700 20px 'Inter', -apple-system, sans-serif`;
  ctx.fillStyle = '#34d399';
  ctx.fillText(`● ${L.cortisolHealthy}`, gx, y + h - 32);
  ctx.fillStyle = '#ef6b4a';
  ctx.fillText(`● ${L.cortisolFlat}`, gx + 380, y + h - 32);
  ctx.restore();
}

export function drawFollowCardOutro(ctx, u, L) {
  const pop = easeOutBack(clamp(u / 0.35, 0, 1));
  const clicked = u > 0.52;
  ctx.save();
  ctx.translate(540, 1480);
  ctx.scale(pop, pop);

  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 36;
  ctx.fillStyle = 'rgba(20, 17, 15, 0.94)';
  ctx.strokeStyle = 'rgba(246, 196, 83, 0.45)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-380, -115, 760, 230, 28);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Avatar circle
  const av = ctx.createLinearGradient(-340, -55, -230, 55);
  av.addColorStop(0, '#f6c453');
  av.addColorStop(1, '#38bdf8');
  ctx.fillStyle = av;
  ctx.beginPath();
  ctx.arc(-280, 0, 52, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = `900 42px 'Inter', -apple-system, sans-serif`;
  ctx.fillStyle = '#14110f';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🧠', -280, 2);

  // Handle & subtitle
  ctx.textAlign = 'left';
  ctx.font = `800 32px 'Inter', -apple-system, sans-serif`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(L.followHandle, -206, -22);

  ctx.font = `500 22px 'Inter', -apple-system, sans-serif`;
  ctx.fillStyle = 'rgba(245, 240, 232, 0.72)';
  ctx.fillText(L.followSub, -206, 20);

  // Follow button
  const btnScale = clicked ? 1 + 0.08 * Math.sin(clamp((u - 0.52) / 0.16, 0, 1) * Math.PI) : 1;
  ctx.save();
  ctx.translate(256, 0);
  ctx.scale(btnScale, btnScale);
  ctx.fillStyle = clicked ? '#34d399' : '#f6c453';
  ctx.beginPath();
  ctx.roundRect(-102, -36, 204, 72, 36);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.font = `800 26px 'Inter', -apple-system, sans-serif`;
  ctx.fillStyle = '#14110f';
  ctx.fillText(clicked ? L.followingBtn : L.followBtn, 0, 1);
  ctx.restore();

  ctx.restore();
}
