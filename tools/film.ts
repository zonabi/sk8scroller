/**
 * Film a cutscene to an mp4, from the same data the animatic and the game play (`renderFrame`). No audio: the scenes have none yet.
 *   npm run film -- --scene intro                         → docs/story/video/intro.mp4 (whole scene, 30 fps, 1280×720)
 *   npm run film -- --scene intro --out docs/story/video/intro-v2.mp4
 *   npm run film -- --scene intro --shot S09              → just that shot (start and end come from the scene, so they follow retiming)
 *   npm run film -- --scene intro --from 16.9 --to 24.9   → a stretch in seconds
 *   npm run film -- --scene intro --shot S09 --speed 0.5  → half speed (every frame is painted at its own moment: no blended frames)
 *   --scale 2 (default; nearest-neighbour, so pixels stay square and sharp)   --fps 30   --crf 18
 *
 * Frames go straight into ffmpeg's stdin as raw RGBA at 640×360 and ffmpeg does the upscale: nothing is written to disk
 * but the mp4. H.264, yuv420p and +faststart so it plays in a browser, on a phone and in a chat preview.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { Pix } from '../src/game/art/pixel';
import { SH, SW, duration, renderFrame, type Scene } from '../src/cine/engine';
import { SCENES } from '../src/cine/scenes';

const args = process.argv.slice(2);
const opt = (k: string): string | undefined => {
  const i = args.indexOf(`--${k}`);
  return i < 0 ? undefined : args[i + 1];
};
const id = opt('scene') ?? args.find((a, i) => !a.startsWith('--') && !(args[i - 1] ?? '').startsWith('--')) ?? 'intro';
const scene: Scene | undefined = SCENES[id];
if (!scene) {
  console.error(`No scene "${id}". Have: ${Object.keys(SCENES).join(', ')}`);
  process.exit(1);
}

const total = duration(scene);
let from = 0,
  to = total;
if (opt('shot')) {
  let start = 0;
  const shot = scene.shots.find(s => {
    if (s.id === opt('shot')) return true;
    start += s.dur;
    return false;
  });
  if (!shot) {
    console.error(`No shot ${opt('shot')}`);
    process.exit(1);
  }
  from = start;
  to = start + shot.dur;
}
if (opt('from') !== undefined) from = Number(opt('from'));
if (opt('to') !== undefined) to = Number(opt('to'));
from = Math.max(0, from);
to = Math.min(total, to);
const fps = Number(opt('fps') ?? (scene as { fps?: number }).fps ?? 30),
  scale = Math.max(1, Math.round(Number(opt('scale') ?? 2)));
const speed = Number(opt('speed') ?? 1),
  crf = opt('crf') ?? '18';
const out = opt('out') ?? `docs/story/video/${id}${opt('shot') ? `-${opt('shot')}` : ''}.mp4`;
if (!(to > from) || !(speed > 0) || !(fps > 0)) {
  console.error('Nothing to film: check --from / --to / --speed / --fps.');
  process.exit(1);
}
fs.mkdirSync(path.dirname(out), { recursive: true });

const frames = Math.round(((to - from) / speed) * fps);
const ff = spawn(
  process.env.FFMPEG ?? 'ffmpeg',
  [
    '-y',
    '-loglevel',
    'error',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgba',
    '-s',
    `${SW}x${SH}`,
    '-r',
    String(fps),
    '-i',
    'pipe:0',
    '-vf',
    `scale=${SW * scale}:${SH * scale}:flags=neighbor`,
    '-an',
    '-c:v',
    'libx264',
    '-preset',
    'medium',
    '-crf',
    crf,
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    out,
  ],
  { stdio: ['pipe', 'inherit', 'inherit'] },
);
const done = new Promise<number>(res => ff.on('close', code => res(code ?? 1)));
ff.stdin.on('error', () => {
  /* ffmpeg went away: its exit code tells the story */
});

const pix = new Pix(SW, SH),
  buf = Buffer.alloc(SW * SH * 4),
  t0 = Date.now();
for (let n = 0; n < frames; n++) {
  // the last frame stops just short of `to`, so a clip of one shot never shows the first frame of the next
  renderFrame(scene, Math.min(to - 1e-4, from + (n * speed) / fps), pix);
  const d = pix.d;
  for (let i = 0, o = 0; i < d.length; i++, o += 4) {
    const c = d[i];
    buf[o] = (c >> 16) & 255;
    buf[o + 1] = (c >> 8) & 255;
    buf[o + 2] = c & 255;
    buf[o + 3] = 255;
  }
  // copy: the buffer is reused for the next frame while this one may still be waiting in the pipe
  if (!ff.stdin.write(Buffer.from(buf))) await new Promise<void>(res => ff.stdin.once('drain', () => res()));
}
ff.stdin.end();
const code = await done;
if (code !== 0) {
  console.error(`ffmpeg failed (${code})`);
  process.exit(code);
}
console.log(
  `${out} — ${id} ${from.toFixed(2)}–${to.toFixed(2)} s${speed !== 1 ? ` at ${speed}×` : ''}, ${frames} frames at ${fps} fps, ${SW * scale}×${SH * scale}, ${(fs.statSync(out).size / 1e6).toFixed(2)} MB, painted in ${((Date.now() - t0) / 1000).toFixed(1)} s`,
);
