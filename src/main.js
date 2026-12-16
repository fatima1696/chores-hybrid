import { loadAllPlates } from './assets.js';
import { buildWordLockedTimeline, renderSceneAt } from './scenes.js';
import { drawSyncedCaptions } from './captions.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const lang = params.get('lang') === 'es' ? 'es' : 'en';

let captionsData = null;
let timeline = [];
let plates = {};

async function init() {
  try {
    const res = await fetch(`./captions_${lang}.json`);
    if (res.ok) captionsData = await res.json();
  } catch (_) {}

  plates = await loadAllPlates();
  const duration = Number(captionsData?.duration) || 88;
  timeline = buildWordLockedTimeline(captionsData, duration, lang);

  window.setTime = (t) => {
    const sec = Math.max(0, Number(t) || 0);
    renderSceneAt(ctx, sec, timeline, plates, lang);
    drawSyncedCaptions(ctx, sec, captionsData, lang);
  };

  window.setTime(0);
  window.__READY__ = true;
}

init();
