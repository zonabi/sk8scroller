// The sheets over the game on every kind of screen, for looking at: the pause sheet, settings (from the menu, with a softened
// picture so its row shows) and the how-to card as a new player first meets it. Usage: npm run build && node tools/panels.mjs [outDir]
// Lands in shots/panels-<screen>-<what>.png. The menu's own how-to card is in `npm run menu`.
import puppeteer from 'puppeteer-core';
import { preview } from 'vite';
import fs from 'node:fs';

const out = process.argv[2] ?? 'shots';
fs.mkdirSync(out, { recursive: true });
const chrome =
  process.env.CHROME ??
  ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const server = await preview({ preview: { port: 4179 } });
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
  'port-short': [375, 600, 3, true],
  'tablet-port': [768, 1024, 2, true],
};
const save = seenHow => ({ v: 3, stageSet: 2, skaterId: 'maria', seenHow, course: 'stage', stage: 'atx1', skaters: {} });
const only = process.env.ONLY?.split(',');
for (const [name, [width, height, dsf, touch]] of Object.entries(SIZES)) {
  if (only && !only.includes(name)) continue;
  const open = async (url, seenHow, zcap) => {
    const page = await browser.newPage();
    page.on('pageerror', e => errors.push(`${name}: ${e}`));
    page.on('console', m => {
      if (m.type() === 'error') errors.push(`${name}: ${m.text()}`);
    });
    await page.setViewport({ width, height, deviceScaleFactor: dsf, isMobile: touch, hasTouch: touch });
    await page.evaluateOnNewDocument(
      (sv, z) => {
        localStorage.setItem('sk8scroller.save.v1', sv);
        if (z) localStorage.setItem('sk8scroller.zcap', z);
      },
      JSON.stringify(save(seenHow)),
      zcap,
    );
    await page.goto(`http://localhost:4179/${url}`);
    return page;
  };
  const shot = (page, tag) => page.screenshot({ path: `${out}/panels-${name}-${tag}.png` });
  const tapMenu = async (page, what) => {
    const at = await page.evaluate(w => {
      const g = window.__sk8,
        m = g.scene.getScene('menu'),
        r = g.canvas.getBoundingClientRect(),
        [x, y] = m.spots[w],
        k = r.width / (g.scale.width / m.cameras.main.zoom);
      return [r.left + x * k, r.top + y * k];
    }, what);
    if (touch) await page.touchscreen.tap(at[0], at[1]);
    else await page.mouse.click(at[0], at[1]);
  };

  // the menu: settings with every row, then the card a new player gets on their first SKATE!
  let page = await open('?nointro', false, JSON.stringify({ z: 2, clean: 1, fails: 1 }));
  await page.waitForFunction(() => window.__sk8?.scene?.isActive('menu'), { timeout: 60000 });
  await wait(900);
  await tapMenu(page, 'settings');
  await wait(400);
  await shot(page, 'settings');
  await page.keyboard.press('Escape');
  await wait(200);
  await page.keyboard.press('Space');
  await wait(500);
  await shot(page, 'first');
  await page.close();

  // a run, paused
  page = await open('?seed=7&course=stage&stage=atx1', true, null);
  await page.waitForFunction(() => window.__sk8?.scene?.isActive('menu'), { timeout: 60000 });
  await wait(600);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__sk8?.scene?.isActive('game') && window.__sk8.scene.getScene('game').sim, { timeout: 60000 });
  await wait(1500);
  await page.keyboard.press('p');
  await wait(400);
  await shot(page, 'pause');
  await page.close();
}
await browser.close();
await server.close();
console.log(`panel screenshots in ${out}/`);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
