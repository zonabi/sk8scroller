/**
 * Animatic player (browser). Dev only: open /cine.html while `npm run dev` is running.
 *   ?scene=intro   which scene        ?t=12.5   start paused at that second
 * Keys: space play/pause · ←/→ one frame · [ / ] previous/next shot · L loop the current shot ·
 *       1/2/3 speed ¼ ½ 1 · B beat click · N copy a note stamp ("intro S09 @ 21.4s: ") for feedback.
 */
import { Pix } from '../game/art/pixel';
import { SH, SW, duration, renderFrame, shotAt } from './engine';
import { SCENES } from './scenes';

const q = new URLSearchParams(location.search);
const scene = SCENES[q.get('scene') ?? 'intro'] ?? SCENES.intro,
  total = duration(scene);
const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('screen'),
  ctx = canvas.getContext('2d')!;
const bar = $<HTMLInputElement>('bar'),
  info = $('info'),
  note = $('note'),
  chips = $('chips'),
  playBtn = $('play');
canvas.width = SW;
canvas.height = SH;
const frame = new Pix(SW, SH),
  img = ctx.createImageData(SW, SH),
  px = new Uint32Array(img.data.buffer);

let time = Math.min(total - 0.001, Number(q.get('t')) || 0),
  playing = !q.has('t'),
  speed = 1,
  loop = false,
  beat = false,
  last = 0,
  lastBeat = -1;
let audio: AudioContext | undefined;

function tick(strong: boolean): void {
  audio ??= new AudioContext();
  const o = audio.createOscillator(),
    g = audio.createGain();
  o.frequency.value = strong ? 1200 : 800;
  g.gain.setValueAtTime(0.12, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.05);
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + 0.06);
}
function draw(): void {
  renderFrame(scene, time, frame);
  const d = frame.d;
  for (let i = 0; i < d.length; i++) {
    const c = d[i];
    px[i] = 0xff000000 | ((c & 255) << 16) | (c & 0xff00) | ((c >> 16) & 255);
  }
  ctx.putImageData(img, 0, 0);
  const { shot, index } = shotAt(scene, time);
  info.textContent = `${scene.id} ${shot.id} @ ${time.toFixed(2)}s   ·   shot ${index + 1}/${scene.shots.length}   ·   ${shot.type}   ·   ${speed}×${loop ? '   ·   LOOP' : ''}${beat ? '   ·   BEAT' : ''}`;
  note.textContent = `${shot.note}\nCamera: ${shot.move}${shot.sound ? `\nSound: ${shot.sound}` : ''}`;
  bar.value = String(time);
  Array.from(chips.children).forEach((c, i) => c.classList.toggle('on', i === index));
  playBtn.textContent = playing ? 'Pause' : 'Play';
}
function seek(t: number): void {
  time = Math.max(0, Math.min(total - 0.001, t));
  lastBeat = -1;
  draw();
}
function shotStart(i: number): number {
  let s = 0;
  for (let k = 0; k < i; k++) s += scene.shots[k].dur;
  return s;
}
function loopFrame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (playing) {
    const cur = shotAt(scene, time);
    time += dt * speed;
    if (loop && time >= cur.start + cur.shot.dur) time = cur.start;
    if (time >= total) time = 0;
    if (beat && scene.bpm) {
      const b = Math.floor((time * scene.bpm) / 60);
      if (b !== lastBeat) {
        lastBeat = b;
        tick(b % 4 === 0);
      }
    }
    draw();
  }
  requestAnimationFrame(loopFrame);
}

bar.max = String(total);
bar.step = '0.01';
bar.addEventListener('input', () => {
  playing = false;
  seek(Number(bar.value));
});
scene.shots.forEach((s, i) => {
  const b = document.createElement('button');
  b.textContent = s.id;
  b.title = s.note;
  b.style.flexGrow = String(s.dur);
  b.addEventListener('click', () => seek(shotStart(i)));
  chips.appendChild(b);
});
playBtn.addEventListener('click', () => {
  playing = !playing;
  draw();
});
canvas.addEventListener('click', () => {
  playing = !playing;
  draw();
});
addEventListener('keydown', e => {
  const { index } = shotAt(scene, time);
  if (e.key === ' ') {
    playing = !playing;
    e.preventDefault();
  } else if (e.key === 'ArrowRight') {
    playing = false;
    seek(time + 1 / 30);
  } else if (e.key === 'ArrowLeft') {
    playing = false;
    seek(time - 1 / 30);
  } else if (e.key === ']') seek(shotStart(Math.min(scene.shots.length - 1, index + 1)));
  else if (e.key === '[') seek(shotStart(Math.max(0, time - shotStart(index) > 0.4 ? index : index - 1)));
  else if (e.key === 'l' || e.key === 'L') loop = !loop;
  else if (e.key === 'b' || e.key === 'B') beat = !beat;
  else if (e.key === '1') speed = 0.25;
  else if (e.key === '2') speed = 0.5;
  else if (e.key === '3') speed = 1;
  else if (e.key === 'n' || e.key === 'N')
    void navigator.clipboard?.writeText(`${scene.id} ${scene.shots[index].id} @ ${time.toFixed(1)}s: `);
  else return;
  draw();
});
draw();
requestAnimationFrame(t => {
  last = t;
  requestAnimationFrame(loopFrame);
});
