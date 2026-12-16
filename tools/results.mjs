// The end of a run on every kind of screen, for looking at (UI-06). Usage: npm run build && node tools/results.mjs [outDir]
// Lands in shots/results-<screen>-<what>.png: a stage cleared with two stars and a new best (clear), the same a moment in while
// the stars are landing (landing), a stage cleared that takes the skater up a level (levelup), and an endless run slammed (slam).
// The bot starts the run and it is cut short: the scene is told the stage is finished with a score, so the sheet is what is looked at, not the skating.
import puppeteer from 'puppeteer-core';
import { preview } from 'vite';
import fs from 'node:fs';

const out = process.argv[2] ?? 'shots';
fs.mkdirSync(out, { recursive: true });
const chrome =
  process.env.CHROME ??
  ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const server = await preview({ preview: { port: 4177 } });
const browser = await puppeteer.launch({
  executablePath: chrome,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const errors = [];
const wait = ms => new Promise(r => setTimeout(r, ms));
const SIZES = {
  desktop: [1280, 720, 1, false],
  land: [844, 390, 3, true],
  port: [390, 750, 3, true],
  'tablet-port': [768, 1024, 2, true],
};
const save = xp => ({
  v: 3,
  stageSet: 2,
  skaterId: 'maria',
  seenHow: true,
  course: 'stage',
  stage: 'nyc2',
  skaters: { maria: { xp, best: 48250, stages: { nyc2: { stars: 1, best: 21400, got: [true, false, false] } } } },
});
const only = process.env.ONLY?.split(',');
for (const [name, [width, height, dsf, touch]] of Object.entries(SIZES)) {
  if (only && !only.includes(name)) continue;
  for (const [what, url, xp, score] of [
    ['clear', '?bot&course=stage&seed=7', 1310, 28350],
    ['levelup', '?bot&course=stage&seed=7', 1490, 31200],
    ['slam', '?bot&course=street&seed=7', 1310, 9120],
  ]) {
    const page = await browser.newPage();
    page.on('pageerror', e => errors.push(`${name}: ${e}`));
    page.on('console', m => {
      if (m.type() === 'error') errors.push(`${name}: ${m.text()}`);
    });
    await page.setViewport({ width, height, deviceScaleFactor: dsf, isMobile: touch, hasTouch: touch });
    await page.evaluateOnNewDocument(sv => localStorage.setItem('sk8scroller.save.v1', sv), JSON.stringify(save(xp)));
    await page.goto(`http://localhost:4177/${url}`);
    await wait(1200);
    await page.keyboard.press('Space');
    await page.waitForFunction(() => window.__sk8?.scene?.isActive('game') && window.__sk8.scene.getScene('game').sim, { timeout: 60000 });
    await wait(1200);
    await page.evaluate(
      (score, stage) => {
        const g = window.__sk8.scene.getScene('game'),
          s = g.sim.s;
        g.bot = false; // so the run counts: xp, the level, the stage's best
        s.score = score;
        s.t = 104;
        if (stage) {
          s.finished = true;
          s.bails = 2;
          s.picked = 5;
          g.sim.level.pickups.forEach((p, i) => (p.taken = i < 5));
        }
        g.finish();
      },
      score,
      what !== 'slam',
    );
    if (what === 'clear') {
      await wait(560);
      await page.screenshot({ path: `${out}/results-${name}-landing.png` });
    }
    await wait(2600);
    await page.screenshot({ path: `${out}/results-${name}-${what}.png` });
    await page.close();
  }
}
await browser.close();
await server.close();
if (errors.length) {
  console.error('browser errors:\n' + errors.join('\n'));
  process.exit(1);
}
console.log(`results screenshots in ${out}/`);
