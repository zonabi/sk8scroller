/**
 * Storyboard sheet for a cutscene, painted from the same data the animatic plays.
 *   npm run board -- intro              → docs/story/boards/intro.png  +  docs/story/boards/intro.shots.md
 *   npm run board -- intro --at 12.5    → docs/story/boards/intro@12.50.png   (one full-size frame, for checking a note)
 *   npm run board -- intro --shot S09   → docs/story/boards/intro-S09.png     (8 frames across one shot)
<<<<<<< Updated upstream
=======
 *   npm run board -- intro --shot S09 --every 0.25 → docs/story/boards/intro-S09-strip-1.png, -2, …  (a frame every 0.25 s, 20 to a page:
 *                                          for what eight frames cannot show — a pass, a weave, a turn. `--from 2 --to 9` (seconds into the shot) narrows it,
 *                                          `--full` paints the frames full size, 6 to a page)
 *   npm run board -- intro --dir /tmp/x → write anywhere else than docs/story/boards (throwaway checks)
>>>>>>> Stashed changes
 *   npm run board -- intro --midlayer → docs/story/boards/intro-midlayer-review.png  (before / after the block behind the street, for review)
 *   npm run board -- --skates           → docs/story/boards/skates.png        (every skater's skate, side by side)
 */
import fs from 'node:fs';
import { INK, Pix } from '../src/game/art/pixel';
import { SH, SW, duration, renderFrame, type Scene } from '../src/cine/engine';
import { text, textW } from '../src/cine/font';
import { SCENES } from '../src/cine/scenes';
import { SKATERS } from '../src/core/skaters';
import { RIDES, SETUP_NAME, SKATE_H, SKATE_W, bigSkate, cityBlock } from '../src/cine/art';
import { writePng } from './sprites';

const args = process.argv.slice(2),
  id = args.find(a => !a.startsWith('--')) ?? 'intro';
const opt = (k: string): string | undefined => {
  const i = args.indexOf(`--${k}`);
  return i < 0 ? undefined : args[i + 1];
};
const scene: Scene | undefined = SCENES[id];
if (!scene) {
  console.error(`No scene "${id}". Have: ${Object.keys(SCENES).join(', ')}`);
  process.exit(1);
}
const dir = opt('dir') ?? 'docs/story/boards';
fs.mkdirSync(dir, { recursive: true });

const full = new Pix(SW, SH);
const grab = (time: number): Pix => {
  renderFrame(scene, time, full);
  const p = new Pix(SW, SH);
  p.d.set(full.d);
  return p;
};
function thumb(dst: Pix, src: Pix, x: number, y: number): void {
  for (let j = 0; j < SH / 2; j++) for (let i = 0; i < SW / 2; i++) dst.set(x + i, y + j, src.d[j * 2 * SW + i * 2]);
}
function wrap(s: string, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of s.split(' ')) {
    if (textW(`${line} ${w}`.trim()) > max) {
      out.push(line);
      line = w;
    } else line = `${line} ${w}`.trim();
  }
  if (line) out.push(line);
  return out;
}
const tc = (s: number): string => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

if (args.includes('--skates')) {
  const sheet = new Pix((SKATE_W + 16) * 2 + 16, (SKATE_H + 30) * 2 + 16);
  sheet.d.fill(0x26134c);
  SKATERS.forEach((sk, i) => {
    const x = 16 + (i % 2) * (SKATE_W + 16),
      y = 12 + Math.floor(i / 2) * (SKATE_H + 30);
    sheet.blit(bigSkate(sk, RIDES[sk.id]), x, y);
    text(sheet, x + 4, y + SKATE_H + 4, `${sk.name} - ${SETUP_NAME[RIDES[sk.id]]}`, 2, 0xffd23f);
  });
  writePng(`${dir}/skates.png`, sheet, 2);
  console.log(`${dir}/skates.png`);
} else if (args.includes('--midlayer')) {
  // Review sheet for the middle background layer (the block behind the street, T-31): each shot that has it, at a few
  // moments, without it on the left and with it on the right. "Without" is the same scene with that one layer left out.
  const block = cityBlock();
  const bare: Scene = { ...scene, shots: scene.shots.map(s => ({ ...s, layers: () => s.layers().filter(l => l.pix !== block) })) };
  const rows: { id: string; time: number }[] = [];
  let start = 0;
  for (const s of scene.shots) {
    if (s.layers().some(l => l.pix === block))
      for (const u of s.dur > 5 ? [0.03, 0.16, 0.3, 0.43, 0.58, 0.66, 0.8, 0.93, 0.99] : [0.1, 0.5, 0.8, 0.98])
        rows.push({ id: s.id, time: start + s.dur * u });
    start += s.dur;
  }
  const ROW = SH + 30,
    sheet = new Pix(SW * 2 + 24, 30 + rows.length * ROW);
  sheet.d.fill(0x26134c);
  text(sheet, 8, 8, `${scene.title} - middle background layer - BEFORE (left) / AFTER (right)`, 2, 0xffd23f);
  rows.forEach((r, n) => {
    const y = 30 + n * ROW;
    renderFrame(bare, r.time, full);
    sheet.blit(full, 8, y + 22);
    renderFrame(scene, r.time, full);
    sheet.blit(full, 16 + SW, y + 22);
    text(sheet, 8, y + 4, `${r.id} @ ${tc(r.time)}  BEFORE`, 2, 0x00d9ff);
    text(sheet, 16 + SW, y + 4, `${r.id} @ ${tc(r.time)}  AFTER`, 2, 0x3dff8f);
  });
  const file = `${dir}/${id}-midlayer-review.png`;
  writePng(file, sheet, 1);
  console.log(`${file} — ${rows.length} moments`);
} else if (opt('at') !== undefined) {
  const t = Number(opt('at')),
    file = `${dir}/${id}@${t.toFixed(2)}.png`;
  writePng(file, grab(t), 2);
  console.log(file);
} else if (opt('shot')) {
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
  if (opt('every')) {
    // dense strip: one frame every so often, in pages a person (or a model) can read at a glance
    const step = Number(opt('every')),
      big = args.includes('--full'),
      k = big ? 1 : 2,
      cols = big ? 2 : 4,
      per = big ? 6 : 20;
    const a = Number(opt('from') ?? 0),
      b = Math.min(shot.dur - 0.001, Number(opt('to') ?? shot.dur));
    const times: number[] = [];
    for (let s = a; s <= b + 1e-6; s += step) times.push(s);
    for (let page = 0; page * per < times.length; page++) {
      const part = times.slice(page * per, (page + 1) * per),
        rows = Math.ceil(part.length / cols);
      const sheet = new Pix((SW / k + 4) * cols + 4, (SH / k + 14) * rows + 4);
      sheet.d.fill(INK);
      part.forEach((s, i) => {
        const x = 4 + (i % cols) * (SW / k + 4),
          y = 4 + Math.floor(i / cols) * (SH / k + 14),
          f = grab(start + s);
        if (big) sheet.blit(f, x, y);
        else thumb(sheet, f, x, y);
        text(sheet, x + 2, y + SH / k + 3, `${shot.id} +${s.toFixed(2)}S  @ ${tc(start + s)}`, 1, 0xffd23f);
      });
      const file = `${dir}/${id}-${shot.id}-strip-${page + 1}.png`;
      writePng(file, sheet, 1);
      console.log(file);
    }
    process.exit(0);
  }
  const N = 8,
    sheet = new Pix((SW / 2 + 4) * 4 + 4, (SH / 2 + 14) * 2 + 4);
  sheet.d.fill(INK);
  for (let i = 0; i < N; i++) {
    const t = start + ((shot.dur * (i + 0.02)) / (N - 1)) * 0.995,
      x = 4 + (i % 4) * (SW / 2 + 4),
      y = 4 + Math.floor(i / 4) * (SH / 2 + 14);
    thumb(sheet, grab(t), x, y);
    text(sheet, x + 2, y + SH / 2 + 3, `${shot.id} @ ${tc(t)}`, 1, 0xffd23f);
  }
  const file = `${dir}/${id}-${shot.id}.png`;
  writePng(file, sheet, 2);
  console.log(file);
} else {
  const TW = SW / 2,
    TH = SH / 2,
    ROW = TH + 10,
    TEXT = 330,
    sheet = new Pix(12 + (TW + 4) * 3 + TEXT, 26 + scene.shots.length * ROW);
  sheet.d.fill(0x26134c);
  text(
    sheet,
    8,
    8,
    `${scene.title} - ${scene.shots.length} shots - ${tc(duration(scene))}${scene.bpm ? ` - ${scene.bpm} BPM` : ''}`,
    1,
    0xffd23f,
  );
  let start = 0,
    md = `<!-- GENERATED by \`npm run board -- ${id}\` from src/cine/scenes/${id}.ts. Edit the scene file, not this. -->\n\n| Shot | In | Dur | Framing | Camera | What it says | Sound |\n|---|---|---|---|---|---|---|\n`;
  scene.shots.forEach((s, n) => {
    const y = 24 + n * ROW;
    [0.03, 0.5, 0.97].forEach((u, k) => thumb(sheet, grab(start + s.dur * u), 8 + k * (TW + 4), y));
    const tx = 12 + (TW + 4) * 3;
    text(sheet, tx, y + 2, s.id, 2, 0xffd23f);
    text(sheet, tx + textW(s.id, 2) + 10, y + 2, `${tc(start)}  ${s.dur.toFixed(1)}S  ${s.in === 'wipe' ? 'WIPE' : 'CUT'}`, 1, 0x00d9ff);
    text(sheet, tx + textW(s.id, 2) + 10, y + 11, s.type, 1, 0x3dff8f);
    let ly = y + 24;
    for (const l of wrap(`CAM: ${s.move}`, TEXT - 12)) {
      text(sheet, tx, ly, l, 1, 0xff3d6e);
      ly += 9;
    }
    ly += 3;
    for (const l of wrap(s.note, TEXT - 12)) {
      text(sheet, tx, ly, l, 1, 0xf5f5f5);
      ly += 9;
    }
    ly += 3;
    if (s.sound)
      for (const l of wrap(`SND: ${s.sound}`, TEXT - 12)) {
        if (ly < y + TH - 6) text(sheet, tx, ly, l, 1, 0xb8c2d8);
        ly += 9;
      }
    md += `| **${s.id}** | ${tc(start)} | ${s.dur.toFixed(1)}s | ${s.type.replace(/>/g, '→')} | ${s.in === 'wipe' ? 'wipe in; ' : ''}${s.move} | ${s.note} | ${s.sound ?? ''} |\n`;
    start += s.dur;
  });
  writePng(`${dir}/${id}.png`, sheet, 1);
  fs.writeFileSync(`${dir}/${id}.shots.md`, md + `\nTotal: ${tc(start)}\n`);
  console.log(`${dir}/${id}.png, ${dir}/${id}.shots.md — ${scene.shots.length} shots, ${tc(start)}`);
}
