import { clamp, lerp, easeOutCubic, easeInOutCubic } from './math.js';
import { LABELS } from './i18n.js';
import {
  drawPlateLayer,
  drawAtmosphericDust,
  drawVignette,
  drawCircularLens,
  drawEditorialBadge,
  drawStudyPapersFan,
  drawRiskStatCard,
  drawThresholdBarOverlay,
  drawOpenLoopRings,
  drawCortisolCurveCard,
  drawFollowCardOutro,
} from './overlays.js';

// Word-locked anchor cues for both EN and ES so visuals NEVER drift behind narration
const SCENE_ANCHORS = [
  { id: 0,  en: ['neuroscience', 'chores'],            es: ['neurociencia', 'tareas'] },
  { id: 1,  en: ['protecting', 'brain'],               es: ['protegiendo', 'cerebro'] },
  { id: 2,  en: ['half', 'million'],                   es: ['medio', 'millón'] },
  { id: 3,  en: ['twenty-one', '21', 'dementia'],      es: ['veintiún', '21', 'demencia'] },
  { id: 4,  en: ['dopamine', 'pleasure'],              es: ['dopamina', 'placer'] },
  { id: 5,  en: ['motivation', 'effort'],              es: ['motivación', 'trato'] },
  { id: 6,  en: ['easiest', 'skip'],                   es: ['recompensas', 'fáciles'] },
  { id: 7,  en: ['scrolling', 'streaming'],            es: ['deslizar', 'series'] },
  { id: 8,  en: ['adapts', 'feed'],                    es: ['adapta', 'das'] },
  { id: 9,  en: ['bar', 'creeps'],                     es: ['listón', 'sube'] },
  { id: 10, en: ['normal', 'walk'],                    es: ['normal', 'caminar'] },
  { id: 11, en: ['folding', 'heavier'],                es: ['doblar', 'pesado'] },
  { id: 12, en: ['comparison', 'baseline'],            es: ['comparación', 'cambió'] },
  { id: 13, en: ['pull', 'down'],                      es: ['bajar', 'listón'] },
  { id: 14, en: ['boring', 'finish'],                  es: ['aburrido', 'terminas'] },
  { id: 15, en: ['harder', 'tasks'],                   es: ['difíciles', 'recompensa'] },
  { id: 16, en: ['closes', 'loop'],                    es: ['cierra', 'ciclo'] },
  { id: 17, en: ['dishes', 'bins'],                    es: ['platos', 'basura'] },
  { id: 18, en: ['cluttered', 'stress'],               es: ['desordenada', 'cortisol'] },
  { id: 19, en: ['brain', 'scans'],                    es: ['escáneres', 'cerebrales'] },
  { id: 20, en: ['grey', 'memory'],                    es: ['materia', 'memoria'] },
  { id: 21, en: ['reps', 'garden'],                    es: ['repeticiones', 'jardín'] },
  { id: 22, en: ['follow', 'strong'],                  es: ['sígueme', 'fortalecen'] },
];

export function buildWordLockedTimeline(captionsData, duration, lang = 'en') {
  const N = SCENE_ANCHORS.length;
  const words = [];
  if (captionsData && Array.isArray(captionsData.phrases)) {
    for (const p of captionsData.phrases) {
      for (const w of p.words || []) {
        words.push({
          t: Number(w.start) || 0,
          tok: String(w.text || '').toLowerCase().replace(/[^a-z0-9áéíóúüñ%]+/gi, ''),
        });
      }
    }
  }

  const starts = new Array(N).fill(0);
  let searchIdx = 0;

  for (let i = 0; i < N; i++) {
    const fallback = (i / N) * duration;
    if (i === 0) {
      starts[0] = 0;
      continue;
    }
    const keys = SCENE_ANCHORS[i][lang] || SCENE_ANCHORS[i].en;
    const minT = starts[i - 1] + 1.6;
    const maxT = Math.min(duration - 1.5, fallback + 7.5);
    let matched = -1;

    for (let j = searchIdx; j < words.length; j++) {
      if (words[j].t < minT) continue;
      if (words[j].t > maxT) break;
      if (keys.some((k) => words[j].tok.includes(k))) {
        matched = Math.max(minT, words[j].t - 0.14);
        searchIdx = j + 1;
        break;
      }
    }
    starts[i] = matched > 0 ? matched : Math.max(minT, fallback);
  }

  return starts.map((s, i) => ({
    id: i,
    start: s,
    end: i < N - 1 ? starts[i + 1] : duration,
  }));
}

export function renderSceneAt(ctx, time, timeline, plates, lang = 'en') {
  const L = LABELS[lang] || LABELS.en;
  let seg = timeline[timeline.length - 1];
  for (let i = 0; i < timeline.length; i++) {
    if (time >= timeline[i].start && time < timeline[i].end) {
      seg = timeline[i];
      break;
    }
  }
  const u = clamp((time - seg.start) / Math.max(0.25, seg.end - seg.start), 0, 1);

  const P = plates || {};
  ctx.fillStyle = '#120f0d';
  ctx.fillRect(0, 0, 1080, 1920);

  switch (seg.id) {
    case 0: // Kitchen dishes hero push-in
      drawPlateLayer(ctx, P['01_kitchen_dishes'], {
        scale: lerp(1.04, 1.24, easeInOutCubic(u)),
        focusX: 0.48, focusY: 0.45, time,
      });
      drawAtmosphericDust(ctx, time, 22);
      break;

    case 1: // Push into head + circular anatomical brain lens
      drawPlateLayer(ctx, P['01_kitchen_dishes'], {
        scale: lerp(1.24, 1.48, easeOutCubic(u)),
        focusX: 0.42, focusY: 0.36, dim: lerp(0.15, 0.58, u), time,
      });
      drawCircularLens(ctx, P['02_brain_dopamine'], {
        cx: 540, cy: 980, radius: 310, zoom: 1.45,
        ringColor: '#f6c453', progress: u * 2.2, time,
      });
      break;

    case 2: // 500,000 people / 11-year study papers fan over darkened kitchen
      drawPlateLayer(ctx, P['01_kitchen_dishes'], {
        scale: lerp(1.08, 1.18, u), dim: 0.72, time,
      });
      drawStudyPapersFan(ctx, u, time, L);
      break;

    case 3: // -21% Dementia Risk over glowing anatomical brain
      drawPlateLayer(ctx, P['02_brain_dopamine'], {
        scale: lerp(1.06, 1.32, easeOutCubic(u)),
        focusX: 0.5, focusY: 0.48,
        vibeAmp: u < 0.14 ? 4.2 : 0, time,
      });
      drawRiskStatCard(ctx, u, L);
      drawAtmosphericDust(ctx, time, 32, 'rgba(103, 232, 249, 0.5)');
      break;

    case 4: // Dopamine macro push-in (Not Pleasure -> Motivation)
      drawPlateLayer(ctx, P['02_brain_dopamine'], {
        scale: lerp(1.18, 1.46, easeInOutCubic(u)),
        focusX: 0.48, focusY: 0.50, time,
      });
      drawEditorialBadge(ctx, 540, 1475, L.dopamineTitle, '#38bdf8', `${L.dopamineNot}  →  ${L.dopamineIs}`);
      break;

    case 5: // Synapse macro: Effort In -> Reward Out
      drawPlateLayer(ctx, P['03_synapse_macro'], {
        scale: lerp(1.05, 1.34, easeOutCubic(u)),
        focusX: 0.5, focusY: 0.5, vibeAmp: u > 0.35 && u < 0.5 ? 3.5 : 0, time,
      });
      drawEditorialBadge(ctx, 540, 1500, `${L.dealIn}  →  ${L.dealOut}`, '#f6c453');
      drawAtmosphericDust(ctx, time, 36, 'rgba(246, 196, 83, 0.55)');
      break;

    case 6: // Couch scrolling at night — effortless hits
      drawPlateLayer(ctx, P['07_couch_scrolling'], {
        scale: lerp(1.04, 1.24, easeInOutCubic(u)),
        focusX: 0.54, focusY: 0.52, time,
      });
      drawEditorialBadge(ctx, 540, 1545, L.cheapTitle, '#38bdf8', L.cheapList.join(' · '));
      break;

    case 7: // Tight macro on glowing blue phone screen & chips
      drawPlateLayer(ctx, P['07_couch_scrolling'], {
        scale: lerp(1.24, 1.56, easeOutCubic(u)),
        focusX: 0.72, focusY: 0.62, vibeAmp: 1.6, time,
      });
      break;

    case 8: // Brain adapts to cheap hits (cooled-down brain lens over couch)
      drawPlateLayer(ctx, P['07_couch_scrolling'], {
        scale: lerp(1.15, 1.28, u), dim: 0.64, time,
      });
      drawCircularLens(ctx, P['03_synapse_macro'], {
        cx: 540, cy: 960, radius: 300, zoom: 1.35,
        ringColor: '#38bdf8', progress: u * 2.1, time,
      });
      break;

    case 9: // Reward bar creeping up
      drawPlateLayer(ctx, P['07_couch_scrolling'], {
        scale: lerp(1.06, 1.18, u), dim: 0.52, time,
      });
      drawThresholdBarOverlay(ctx, u, 'rise', L);
      break;

    case 10: // Normal life drops below bar (folding laundry dimmed)
      drawPlateLayer(ctx, P['08_folding_laundry'], {
        scale: lerp(1.05, 1.20, u), dim: 0.42, time,
      });
      drawThresholdBarOverlay(ctx, 1, 'rise', L);
      break;

    case 11: // Folding laundry hero shot
      drawPlateLayer(ctx, P['08_folding_laundry'], {
        scale: lerp(1.06, 1.32, easeInOutCubic(u)),
        focusX: 0.58, focusY: 0.62, time,
      });
      drawEditorialBadge(ctx, 540, 1560, L.laundryTitle, '#f6c453', L.laundrySub);
      break;

    case 12: // Split comparison feel: tight push on hands folding terracotta shirt
      drawPlateLayer(ctx, P['08_folding_laundry'], {
        scale: lerp(1.32, 1.62, easeOutCubic(u)),
        focusX: 0.64, focusY: 0.72, time,
      });
      break;

    case 13: // Chores pull the bar back down!
      drawPlateLayer(ctx, P['01_kitchen_dishes'], {
        scale: lerp(1.06, 1.22, u), dim: 0.45, time,
      });
      drawThresholdBarOverlay(ctx, u, 'drop', L);
      break;

    case 14: // Pushing through boring chore -> synapse fires gold
      drawPlateLayer(ctx, P['08_folding_laundry'], {
        scale: lerp(1.10, 1.30, u), dim: 0.52, time,
      });
      drawCircularLens(ctx, P['03_synapse_macro'], {
        cx: 540, cy: 960, radius: 300, zoom: 1.5,
        ringColor: '#f6c453', label: L.effortPayTitle, progress: u * 2.0, time,
      });
      break;

    case 15: // Study: rewarded for effort -> chose harder tasks later
      drawPlateLayer(ctx, P['03_synapse_macro'], {
        scale: lerp(1.12, 1.44, easeOutCubic(u)),
        focusX: 0.52, focusY: 0.48, time,
      });
      drawEditorialBadge(ctx, 540, 1495, L.effortPayTitle, '#34d399', L.effortPaySub);
      drawAtmosphericDust(ctx, time, 34);
      break;

    case 16: // Cluttered room — open mental loops running
      drawPlateLayer(ctx, P['04_cluttered_room'], {
        scale: lerp(1.04, 1.26, easeInOutCubic(u)),
        focusX: 0.5, focusY: 0.62, vibeAmp: 1.4, time,
      });
      drawOpenLoopRings(ctx, u, time, false, L);
      break;

    case 17: // Clean sunlit kitchen — loops closing to emerald checkmarks!
      drawPlateLayer(ctx, P['05_clean_kitchen'], {
        scale: lerp(1.04, 1.26, easeOutCubic(u)),
        focusX: 0.48, focusY: 0.55, time,
      });
      drawOpenLoopRings(ctx, u, time, true, L);
      drawEditorialBadge(ctx, 540, 1595, L.loopClosed, '#34d399');
      break;

    case 18: // Cluttered home & flat daily cortisol slope
      drawPlateLayer(ctx, P['04_cluttered_room'], {
        scale: lerp(1.10, 1.28, u), dim: 0.55, time,
      });
      drawCortisolCurveCard(ctx, u, L);
      break;

    case 19: // Brain scans reveal grey matter — translucent profile push-in
      drawPlateLayer(ctx, P['06_grey_matter_scan'], {
        scale: lerp(1.04, 1.32, easeOutCubic(u)),
        focusX: 0.5, focusY: 0.46, time,
      });
      drawAtmosphericDust(ctx, time, 30, 'rgba(246, 196, 83, 0.55)');
      break;

    case 20: // Macro zoom on glowing frontal lobe & hippocampus (Memory & Planning)
      drawPlateLayer(ctx, P['06_grey_matter_scan'], {
        scale: lerp(1.32, 1.62, easeOutCubic(u)),
        focusX: 0.46, focusY: 0.42, time,
      });
      drawEditorialBadge(ctx, 540, 1495, L.greyMatterTitle, '#f6c453', L.greyZones.join('  ·  '));
      break;

    case 21: // Golden-hour garden — the reps that keep what you love worth the effort
      drawPlateLayer(ctx, P['09_garden_moments'], {
        scale: lerp(1.04, 1.28, easeInOutCubic(u)),
        focusX: 0.52, focusY: 0.48, time,
      });
      drawEditorialBadge(ctx, 540, 1565, L.repsTitle, '#f6c453', L.repsSub);
      drawAtmosphericDust(ctx, time, 26, 'rgba(255, 232, 168, 0.6)');
      break;

    case 22: // Follow CTA outro over warm sunlit clean kitchen
    default:
      drawPlateLayer(ctx, P['05_clean_kitchen'], {
        scale: lerp(1.06, 1.22, easeOutCubic(u)),
        focusX: 0.5, focusY: 0.5, dim: 0.32, time,
      });
      drawFollowCardOutro(ctx, u, L);
      drawAtmosphericDust(ctx, time, 24);
      break;
  }

  drawVignette(ctx, 0.36);
}
