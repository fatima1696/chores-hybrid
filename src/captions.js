import { clamp, easeOutCubic } from './math.js';
import { LABELS } from './i18n.js';

function cleanToken(w) {
  return String(w || '').toLowerCase().replace(/[^a-z0-9áéíóúüñ%]+/gi, '');
}

export function drawSyncedCaptions(ctx, time, captionsData, lang = 'en') {
  if (!captionsData || !Array.isArray(captionsData.phrases)) return;
  const phrases = captionsData.phrases;
  let activePhrase = null;

  for (let i = 0; i < phrases.length; i++) {
    const p = phrases[i];
    const nextP = phrases[i + 1];
    const holdEnd = nextP && (nextP.start - p.end < 0.55) ? nextP.start - 0.04 : p.end + 0.16;
    if (time >= p.start - 0.04 && time <= holdEnd) {
      activePhrase = p;
      break;
    }
  }
  if (!activePhrase || !activePhrase.words || !activePhrase.words.length) return;

  const keySet = new Set((LABELS[lang] || LABELS.en).keyHighlightWords);
  const centerX = 540;
  const centerY = 232;
  const maxWidth = 900;

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  let fontSize = 54;
  const words = activePhrase.words;
  const gap = 16;

  const measureTotal = (fs) => {
    ctx.font = `800 ${fs}px 'Inter', -apple-system, BlinkMacSystemFont, sans-serif`;
    let total = 0;
    const widths = words.map((w) => {
      const m = ctx.measureText(w.text).width;
      total += m;
      return m;
    });
    total += gap * Math.max(0, words.length - 1);
    return { total, widths };
  };

  let { total, widths } = measureTotal(fontSize);
  while (total > maxWidth && fontSize > 34) {
    fontSize -= 2;
    ({ total, widths } = measureTotal(fontSize));
  }

  // Subtle top editorial gradient scrim so captions stay 100% legible over sunlit plates
  const scrim = ctx.createLinearGradient(0, 70, 0, 360);
  scrim.addColorStop(0, 'rgba(14, 11, 9, 0.72)');
  scrim.addColorStop(0.55, 'rgba(14, 11, 9, 0.45)');
  scrim.addColorStop(1, 'rgba(14, 11, 9, 0)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, 1080, 360);

  let cursorX = centerX - total / 2;

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const wWidth = widths[i];
    const isCurrent = time >= w.start - 0.03 && time <= w.end + 0.08;
    const isPast = time > w.end + 0.08;
    const pop = isCurrent ? easeOutCubic(clamp((time - (w.start - 0.03)) / 0.12, 0, 1)) : 0;
    const isKey = keySet.has(cleanToken(w.text));

    ctx.save();
    const wx = cursorX + wWidth / 2;
    const wy = centerY;
    ctx.translate(wx, wy);
    const sc = isCurrent ? 1 + 0.055 * pop : 1;
    ctx.scale(sc, sc);

    // Subtle editorial highlight frame on key emphasis words (no giant yellow boxes)
    if (isCurrent && isKey) {
      const padX = 14;
      const padY = 10;
      const rw = wWidth + padX * 2;
      const rh = fontSize + padY * 2;
      ctx.fillStyle = 'rgba(246, 196, 83, 0.22)';
      ctx.strokeStyle = 'rgba(246, 196, 83, 0.92)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-rw / 2, -rh / 2, rw, rh, 12);
      ctx.fill();
      ctx.stroke();
    }

    ctx.font = `${isCurrent ? 900 : 700} ${fontSize}px 'Inter', -apple-system, BlinkMacSystemFont, sans-serif`;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(12, 9, 7, 0.88)';
    ctx.strokeText(w.text, -wWidth / 2, 0);

    if (isCurrent) {
      ctx.fillStyle = isKey ? '#ffd875' : '#ffffff';
    } else if (isPast) {
      ctx.fillStyle = 'rgba(245, 240, 232, 0.88)';
    } else {
      ctx.fillStyle = 'rgba(218, 210, 198, 0.52)';
    }
    ctx.fillText(w.text, -wWidth / 2, 0);

    ctx.restore();
    cursorX += wWidth + gap;
  }

  ctx.restore();
}
