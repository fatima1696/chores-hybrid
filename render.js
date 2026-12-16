import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WIDTH = 1080;
const HEIGHT = 1920;
const FPS = 30;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

function startServer(rootDir) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const clean = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = clean === '/' ? '/index.html' : clean;
      const full = path.normalize(path.join(rootDir, rel));
      if (!full.startsWith(rootDir)) { res.writeHead(403); res.end(); return; }
      fs.readFile(full, (err, data) => {
        if (err) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(full).toLowerCase()] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, url: `http://127.0.0.1:${server.address().port}` });
    });
  });
}

function getDuration(filePath) {
  const out = execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1', filePath
  ], { encoding: 'utf8' }).trim();
  return parseFloat(out);
}

function mixAudio(lang, duration) {
  const vo = path.join(__dirname, 'audio', `voiceover_${lang}.mp3`);
  const sfxDir = path.join(__dirname, 'audio', 'sfx');
  const pad = path.join(sfxDir, 'ambient_pad.wav');
  const manifestPath = path.join(sfxDir, `sfx_manifest_${lang}.json`);
  const outWav = path.join(__dirname, 'audio', `mixed_master_${lang}.wav`);

  if (!fs.existsSync(pad) || !fs.existsSync(manifestPath)) return vo;
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const cues = (manifest.cues || []).filter((c) => fs.existsSync(path.join(sfxDir, c.file)) && c.time < duration);

  const inputs = ['-y', '-i', vo, '-i', pad];
  const filters = [
    '[0:a]aresample=44100,aformat=channel_layouts=stereo,volume=1.0[vo]',
    '[1:a]aresample=44100,aformat=channel_layouts=stereo,volume=-26dB[pad]',
  ];
  const labels = ['[vo]', '[pad]'];

  cues.forEach((c, idx) => {
    inputs.push('-i', path.join(sfxDir, c.file));
    const ms = Math.max(0, Math.round(c.time * 1000));
    filters.push(`[${idx + 2}:a]aresample=44100,aformat=channel_layouts=stereo,volume=-16dB,adelay=${ms}|${ms}[s${idx}]`);
    labels.push(`[s${idx}]`);
  });

  filters.push(`${labels.join('')}amix=inputs=${labels.length}:duration=first:normalize=0,alimiter=limit=0.95[outa]`);

  execFileSync('ffmpeg', [
    ...inputs, '-filter_complex', filters.join(';'),
    '-map', '[outa]', '-t', duration.toFixed(4), '-ar', '44100', '-ac', '2', outWav
  ], { stdio: 'inherit' });
  return outWav;
}

async function main() {
  const args = process.argv.slice(2);
  const langIdx = args.indexOf('--lang');
  const lang = langIdx !== -1 && args[langIdx + 1] === 'es' ? 'es' : 'en';

  const voPath = path.join(__dirname, 'audio', `voiceover_${lang}.mp3`);
  const duration = getDuration(voPath);
  const audioMaster = mixAudio(lang, duration);
  const outputMp4 = path.join(__dirname, `output_${lang}.mp4`);
  const totalFrames = Math.ceil(duration * FPS);

  const { server, url } = await startServer(__dirname);
  let browser;
  try {
    browser = await chromium.launch({
      headless: true,
      args: [
        '--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
        '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'
      ]
    });
    const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('pageerror', (e) => console.error('[pageerror]', e));

    await page.goto(`${url}/index.html?lang=${lang}`, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__READY__ === true, null, { timeout: 25000 });

    const ffmpeg = spawn('ffmpeg', [
      '-y', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', String(FPS), '-i', '-',
      '-i', audioMaster,
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', String(FPS),
      '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', outputMp4
    ], { stdio: ['pipe', 'inherit', 'inherit'] });

    const done = new Promise((resolve, reject) => {
      ffmpeg.on('error', reject);
      ffmpeg.on('close', (code) => code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`)));
    });

    for (let f = 0; f < totalFrames; f++) {
      await page.evaluate((sec) => window.setTime(sec), f / FPS);
      const jpg = await page.screenshot({ type: 'jpeg', quality: 96 });
      if (!ffmpeg.stdin.write(jpg)) {
        await new Promise((r) => ffmpeg.stdin.once('drain', r));
      }
      if (f % 180 === 0 || f === totalFrames - 1) {
        console.log(`[render:${lang}] Frame ${f + 1}/${totalFrames} (${(((f + 1) / totalFrames) * 100).toFixed(1)}%)`);
      }
    }
    ffmpeg.stdin.end();
    await done;
    console.log(`[render:${lang}] Done -> ${outputMp4}`);
  } finally {
    try { if (browser) await browser.close(); } catch (_) {}
    try { server.close(); } catch (_) {}
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
