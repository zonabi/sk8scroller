// Stage review, the visual half: a contact sheet of a WHOLE stage, start to finish, for eyeballing buildings that run into
// each other, art overlapping walls, things floating or cut off, ledges that do not read, seams in hills.
//
//   npx vite build && node tools/stageshots.mjs [stageId ...]      (default: every stage the build has)
//
// Writes shots/stage-<id>.png (camera on the street) and, where the stage has decks a storey or more up,
// shots/stage-<id>-high.png (camera raised to show them). A long stage is split: -1, -2, …
// Frames are side by side with no overlap, each 640×360 art px at 1:1, left to right then down; under each is the world x
// it covers and what stands in it (checkpoints, finish, pick-ups, hills). The skater is a half-transparent ghost standing on
// the ground near the left of every frame, for scale; nothing is played. Uses GameScene.review(). Options (env):
//   CITY=atx   dress the stages in another city's art      ROWS=8  rows per file      CAM=170  how high the high sheet looks
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
import { preview } from 'vite';

const chrome =
  process.env.CHROME ??
  ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const PORT = 4183,
  base = `http://localhost:${PORT}/`,
  K = 4 / 3,
  FW = 640,
  FH = 360,
  PER_ROW = 4,
  ROWS = Number(process.env.ROWS) || 8,
  HIGH = Number(process.env.CAM) || 170;
const wait = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync('shots', { recursive: true });
const server = await preview({ preview: { port: PORT } });
const browser = await puppeteer.launch({
  executablePath: chrome,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const errors = [];
const page = await browser.newPage();
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => {
  if (m.type() === 'error') errors.push(m.text());
});
// a 640×360 window at 1 device pixel per point: the canvas is drawn at 2× and shown at half, so one art pixel is one pixel of the screenshot
await page.setViewport({ width: FW, height: FH, deviceScaleFactor: 1 });

const open = async id => {
  await page.goto(`${base}?course=stage&stage=${id}&seed=1${process.env.CITY ? `&city=${process.env.CITY}` : ''}`);
  await page.waitForFunction(() => window.__sk8?.scene?.isActive('menu'), { timeout: 60000 });
  await wait(500);
  await page.addStyleTag({ content: '#pause, #flag, #fs, #fps, #rotate { display: none !important; }' });
  await page.evaluate(() => window.__sk8.scene.getScene('menu').scene.start('game', { tutorial: false }));
  await page.waitForFunction(() => window.__sk8.scene.isActive('game') && window.__sk8.scene.getScene('game').sim, { timeout: 60000 });
  await wait(300);
};
await page.goto(base + '?seed=1');
await page.waitForFunction(() => window.__sk8stages, { timeout: 60000 });
const all = await page.evaluate(() => window.__sk8stages.map(s => s.id));
const want = process.argv.slice(2).length ? process.argv.slice(2) : all;

for (const id of want) {
  if (!all.includes(id)) {
    console.error(`no stage '${id}' (this build has: ${all.join(', ')})`);
    process.exitCode = 1;
    continue;
  }
  await open(id);
  const st = await page.evaluate(() => {
    const g = window.__sk8.scene.getScene('game'),
      lv = g.sim.level,
      s = g.sim.stage;
    return {
      id: s.id,
      name: s.name,
      city: g.city.id,
      length: s.length,
      checkpoints: s.checkpoints,
      pickups: lv.pickups.map(p => ({ kind: p.kind, x: p.x, y: p.y })),
      terrain: lv.terrain.map(t => ({ x: t.x, w: t.w, y0: t.y0, y1: t.y1 })),
      tallest: lv.features.reduce((m, f) => Math.max(m, (f.base ?? 0) + Math.max(f.h, f.h2 ?? f.h)), 0),
      features: lv.features.length,
      looks: lv.features.filter(f => f.look).map(f => ({ look: f.look, x: f.x })),
    };
  });
  const frames = Math.ceil((st.length * K + 260) / FW);
  for (const [tag, cam] of [['', 0], ...(st.tallest >= 100 ? [['-high', HIGH]] : [])]) {
    const shots = [],
      findings = new Set();
    for (let i = 0; i < frames; i++) {
      await page.evaluate((x, cam) => window.__sk8.scene.getScene('game').review(x, cam), i * FW, cam);
      // two frames: one to make and place the sprites that just came into view, one to be sure it is the picture on screen
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
      shots.push(await page.screenshot({ encoding: 'base64' }));
      for (const b of await page.evaluate(() => window.__sk8.scene.getScene('game').audit()))
        if (!(cam && b.includes("skater's feet"))) findings.add(`frame ${i + 1}: ${b}`);
    }
    // what stands in each frame, in words, for the caption
    const note = i => {
      const a = (i * FW) / K,
        b = ((i + 1) * FW) / K,
        out = [];
      st.checkpoints.forEach((c, n) => {
        if (c >= a && c < b) out.push(`CHECKPOINT ${n + 1}`);
      });
      if (st.length >= a && st.length < b) out.push('FINISH');
      for (const p of st.pickups) if (p.x >= a && p.x < b) out.push(`${p.kind} pick-up @${Math.round(p.x)}, ${Math.round(p.y)} up`);
      const hills = st.terrain.filter(t => t.x + t.w > a && t.x < b && t.y0 !== t.y1);
      if (hills.length) out.push(`hill ${hills.map(t => `${t.y0}→${t.y1}/${t.w}`).join(' ')}`);
      const looks = [...new Set(st.looks.filter(l => l.x >= a && l.x < b).map(l => l.look))];
      if (looks.length) out.push(looks.join(', '));
      return out.join(' · ');
    };
    // the sheet is laid out as a web page of its own and photographed. (A tab in the background stops drawing, so the game's
    // tab is brought back to the front before it is asked for another frame.)
    const sheet = await browser.newPage();
    // a long stage is split into files of equal height (never a last file with a row or two in it)
    const rows = Math.ceil(frames / PER_ROW),
      files = Math.ceil(rows / ROWS),
      per = Math.ceil(rows / files) * PER_ROW;
    for (let f = 0; f < files; f++) {
      const from = f * per,
        part = shots.slice(from, from + per);
      const cells = part
        .map((png, k) => {
          const i = from + k;
          return `<figure><img src="data:image/png;base64,${png}"><figcaption><b>${i + 1}</b> x ${Math.round((i * FW) / K)}–${Math.round(((i + 1) * FW) / K)} <i>${note(i)}</i></figcaption></figure>`;
        })
        .join('');
      await sheet.setViewport({ width: PER_ROW * (FW + 4) + 12, height: 400, deviceScaleFactor: 1 });
      await sheet.setContent(`<style>body{margin:0;padding:6px;background:#1c1230;color:#d8d4e8;font:12px/1.2 monospace}h1{font:700 15px monospace;color:#ffd23f;margin:2px 2px 6px}
        .g{display:grid;grid-template-columns:repeat(${PER_ROW},${FW}px);gap:6px 4px}figure{margin:0}img{display:block;width:${FW}px;height:${FH}px;image-rendering:pixelated}
        figcaption{height:16px;overflow:hidden;white-space:nowrap;padding:1px 2px}b{color:#ffd23f}i{color:#3dff8f;font-style:normal}</style>
        <h1>${st.name} (${st.id}, ${st.city}) · ${st.length} world px · ${st.features} features · ${st.pickups.length} pick-ups · ${st.terrain.length} slopes · camera ${cam ? `raised ${cam} art px` : 'on the street'}${files > 1 ? ` · sheet ${f + 1} of ${files}` : ''} · world x under each frame, 1 art px = 0.75 world px</h1><div class="g">${cells}</div>`);
      await sheet.evaluate(() => Promise.all([...document.images].map(im => im.decode())));
      const file = `shots/stage-${st.id}${tag}${files > 1 ? `-${f + 1}` : ''}.png`;
      await sheet.screenshot({ path: file, fullPage: true });
      console.log(`${file}  frames ${from + 1}–${from + part.length} of ${frames}`);
    }
    await sheet.close();
    await page.bringToFront();
    for (const b of findings) console.log(`   audit: ${b}`);
    if (findings.size) process.exitCode = 1;
  }
}
await browser.close();
await new Promise(r => server.httpServer.close(r));
if (errors.length) {
  console.error('browser errors:\n' + [...new Set(errors)].slice(0, 8).join('\n'));
  process.exitCode = 1;
}
