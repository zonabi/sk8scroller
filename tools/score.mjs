// The intro's score as sound, for his ears: renders it offline in headless Chrome exactly as the game would play it (same
// voices, same compressor), writes a WAV, says what it measures, and — given a film — lays it under the picture.
//   npm run score                                   → docs/story/video/intro-score.wav and its levels
//   npm run score -- --only hop,land,grind,wheels --out /tmp/fx.wav   → one layer by itself, to measure it against the rest
//   npm run score -- --video docs/story/video/intro.mp4   → also docs/story/video/intro-sound.mp4 (film it first: npm run film)
// The measurements are what can be checked without hearing it: nothing clips, nothing is silent, how much of the energy a
// phone's speaker can play (above 200 Hz), and how loud each stretch of the film is. How it SOUNDS is his to judge.
// Videos and the WAV stay out of git (like every review video).
import puppeteer from 'puppeteer-core';
import { preview } from 'vite';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2),
  opt = k => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : undefined);
const out = opt('out') ?? 'docs/story/video/intro-score.wav',
  video = opt('video');
fs.mkdirSync(path.dirname(out), { recursive: true });
const chrome =
  process.env.CHROME ??
  ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const server = await preview({ preview: { port: 4178 } });
const browser = await puppeteer.launch({ executablePath: chrome, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.goto('http://localhost:4178/?nointro');
await page.waitForFunction(() => typeof window.__sk8score === 'function', { timeout: 60000 });
const only = opt('only')?.split(','); // e.g. --only hop,land,grind,wheels: one layer by itself, to measure it
const { b64, peak, rms, rate } = await page.evaluate(o => window.__sk8score(o), only);
await browser.close();
await server.close();
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}

const pcm = Buffer.from(b64, 'base64'),
  head = Buffer.alloc(44);
head.write('RIFF', 0);
head.writeUInt32LE(36 + pcm.length, 4);
head.write('WAVEfmt ', 8);
head.writeUInt32LE(16, 16);
head.writeUInt16LE(1, 20);
head.writeUInt16LE(1, 22);
head.writeUInt32LE(rate, 24);
head.writeUInt32LE(rate * 2, 28);
head.writeUInt16LE(2, 32);
head.writeUInt16LE(16, 34);
head.write('data', 36);
head.writeUInt32LE(pcm.length, 40);
fs.writeFileSync(out, Buffer.concat([head, pcm]));

// ---- what can be measured ----
const s = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2),
  secs = s.length / rate,
  db = v => (v > 0 ? (20 * Math.log10(v)).toFixed(1) : '-inf');
console.log(`score → ${out}   ${secs.toFixed(1)} s · peak ${peak} (${db(peak)} dB) · rms ${rms} (${db(rms)} dB)`);
// a one-pole high-pass at 200 Hz: what is left is what a phone's speaker can play
const a = Math.exp((-2 * Math.PI * 200) / rate);
let lp = 0,
  all = 0,
  high = 0;
const win = [],
  W = rate; // loudness per second
for (let i = 0; i < s.length; i++) {
  const x = s[i] / 32767;
  lp = lp * a + x * (1 - a);
  const h = x - lp;
  all += x * x;
  high += h * h;
  const k = Math.floor(i / W);
  win[k] = (win[k] ?? 0) + x * x;
}
console.log(`above 200 Hz (what a phone's speaker plays): ${Math.round((high / all) * 100)}% of the energy`);
const bars = win.map(v => Math.sqrt(v / W));
const top = Math.max(...bars);
console.log('loudness by second (each # is a tenth of the loudest second):');
for (let i = 0; i < bars.length; i += 12)
  console.log(
    '  ' +
      bars
        .slice(i, i + 12)
        .map((v, k) => `${String(i + k).padStart(2)}s ${'#'.repeat(Math.round((v / top) * 10)).padEnd(10)}`)
        .join(' '),
  );
const quiet = bars.slice(0, Math.floor(secs) - 1).filter(v => v < 0.002).length;
if (peak > 0.99) console.log('WARNING: it clips');
if (quiet) console.log(`note: ${quiet} second(s) are all but silent`);

if (video) {
  const mp4 = opt('mux') ?? video.replace(/\.mp4$/, '-sound.mp4');
  const r = spawnSync(
    process.env.FFMPEG ?? 'ffmpeg',
    [
      '-y',
      '-loglevel',
      'error',
      '-i',
      video,
      '-i',
      out,
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-shortest',
      '-movflags',
      '+faststart',
      mp4,
    ],
    { stdio: 'inherit' },
  );
  if (r.status !== 0) process.exit(r.status ?? 1);
  console.log(`film with sound → ${mp4}`);
}
