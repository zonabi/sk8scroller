// The menu's two screens on every kind of screen, for looking at (0.29.0). Usage: npm run build && node tools/menu.mjs [outDir]
// Lands in shots/menu-<screen>-<what>.png: the crew, a skater's screen (New York picked, then the lab), the slide between
// them part way through, and the how-to-play card. The save it starts from has two skaters with progress, so the best
// scores, the number one and the stars have something to show.
import puppeteer from 'puppeteer-core';
import { preview } from 'vite';
import fs from 'node:fs';

const out = process.argv[2] ?? 'shots';
fs.mkdirSync(out, { recursive: true });
const chrome =
  process.env.CHROME ??
  ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const server = await preview({ preview: { port: 4176 } });
const browser = await puppeteer.launch({
  executablePath: chrome,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const errors = [];
const wait = ms => new Promise(r => setTimeout(r, ms));
// name: [width, height, device pixels per point, touch]
const SIZES = {
  desktop: [1280, 720, 1, false],
  land: [844, 390, 3, true],
  'land-tabs': [852, 283, 3, true],
  port: [390, 750, 3, true],
  'port-short': [375, 600, 3, true],
  'tablet-port': [768, 1024, 2, true],
  'tablet-land': [1024, 768, 2, true],
};
const SAVE = {
  v: 3,
  stageSet: 2,
  skaterId: 'maria',
  seenHow: true,
  course: 'stage',
  stage: 'nyc2',
  skaters: {
    maria: {
      xp: 1310,
      best: 48250,
      stages: {
        nyc1: { stars: 3, best: 31200, got: [true, true, true] },
        nyc2: { stars: 1, best: 48250, got: [false, true, false] },
        atx1: { stars: 2, best: 22400, got: [true, false, true] },
      },
    },
    cruz: { xp: 520, best: 22305, stages: { atx1: { stars: 1, best: 22305, got: [true, false, false] } } },
  },
};
const only = process.env.ONLY?.split(',');
for (const [name, [width, height, dsf, touch]] of Object.entries(SIZES)) {
  if (only && !only.includes(name)) continue;
  const page = await browser.newPage();
  page.on('pageerror', e => errors.push(`${name}: ${e}`));
  page.on('console', m => {
    if (m.type() === 'error') errors.push(`${name}: ${m.text()}`);
  });
  await page.setViewport({ width, height, deviceScaleFactor: dsf, isMobile: touch, hasTouch: touch });
  await page.evaluateOnNewDocument(sv => localStorage.setItem('sk8scroller.save.v1', sv), JSON.stringify(SAVE));
  const shot = tag => page.screenshot({ path: `${out}/menu-${name}-${tag}.png` });
  const menu = fn => page.evaluate(fn);
  await page.goto('http://localhost:4176/?nointro');
  await page.waitForFunction(() => window.__sk8?.scene?.isActive('menu'), { timeout: 60000 });
  await wait(900);
  await shot('1-crew');
  await page.keyboard.press('Enter'); // the slide to the skater's screen
  await wait(230);
  await shot('2-slide');
  await wait(900);
  await shot('3-skater');
  await page.keyboard.press('ArrowRight'); // the next skater: no progress yet
  await wait(500);
  for (let i = 0; i < 5; i++) await page.keyboard.press('c'); // from the second New York stage on round to the lab's courses
  await wait(500);
  await shot('4-lab');
  await page.keyboard.press('h');
  await wait(500);
  await shot('5-how');
  await page.keyboard.press('Escape');
  await wait(200);
  // and by hand: every tap lands on what it is aimed at, on this screen's layout (a finger on a touch screen, the mouse otherwise)
  const state = () =>
    menu(() => {
      const m = window.__sk8.scene.getScene('menu'),
        sv = JSON.parse(localStorage.getItem('sk8scroller.save.v1'));
      return { screen: m.screen, skater: sv.skaterId, course: sv.course, stage: sv.stage };
    });
  const tap = async what => {
    const at = await page.evaluate(w => {
      const g = window.__sk8,
        m = g.scene.getScene('menu'),
        r = g.canvas.getBoundingClientRect(),
        [x, y] = m.spots[w] ?? [NaN, NaN],
        k = r.width / (g.scale.width / m.cameras.main.zoom);
      return [r.left + x * k, r.top + y * k];
    }, what);
    if (!(at[0] >= 0)) throw new Error(`${name}: nothing to tap called ${what}`);
    if (touch) await page.touchscreen.tap(at[0], at[1]);
    else await page.mouse.click(at[0], at[1]);
    await wait(650);
  };
  const expect = async (what, want) => {
    const got = await state();
    for (const [k, v] of Object.entries(want)) if (got[k] !== v) errors.push(`${name}: after ${what}, ${k} is ${got[k]}, not ${v}`);
  };
  await tap('back');
  await expect('back', { screen: 'crew' });
  await tap('card:rob');
  await expect("a tap on ROB's tag in the row", { screen: 'skater', skater: 'rob' });
  await tap('card:shea');
  await expect("a tap on SHEA's tag in the fan (the way back: it picks nobody)", { screen: 'crew', skater: 'rob' });
  await tap('card:shea');
  await expect("a tap on SHEA's tag in the row", { screen: 'skater', skater: 'shea' });
  await tap('pin:atx');
  await tap('chip:3');
  await expect("Austin's pin, then its third ticket", { course: 'stage', stage: 'atx3' });
  await tap('pin:bcn');
  await tap('chip:2');
  await expect("Barcelona's pin, then its second ticket", { course: 'stage', stage: 'bcn2' });
  await tap('pin:lab');
  await tap('chip:2');
  await expect("the lab's cone, then its second ticket", { course: 'stacks' });
  await tap('pin:nyc');
  await tap('chip:1');
  await expect("New York's pin, then its first ticket", { course: 'stage', stage: 'stage1' });
  await shot('6-taps');
  await page.close();
}
await browser.close();
await server.close();
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`menu screenshots in ${out}/`);
