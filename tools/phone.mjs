// Screenshots on an emulated phone, for checking the mobile layout (T-33, T-34). Usage: npm run build && node tools/phone.mjs [outDir] [extra query, e.g. "&t=viewZoom:1"]
// Lands in shots/phone-*.png. Sizes are an iPhone's Safari: sideways with the bar hidden, sideways with it showing, and upright.
import puppeteer from 'puppeteer-core';
import { preview } from 'vite';
import fs from 'node:fs';

const out = process.argv[2] ?? 'shots',
  extra = process.argv[3] ?? '';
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
// name: [width, height, device pixels per point, extra query]. `z=3` where the emulated screen is shorter than the real phone's (Safari's bars), since Z comes from the screen
const SIZES = {
  land: [844, 390, 3, ''],
  'land-bar': [844, 340, 3, '&z=3'],
  'land-tabs': [852, 283, 3, '&z=3'],
  port: [390, 750, 3, ''],
  'tablet-port': [768, 1024, 2, ''],
  'tablet-land': [1024, 768, 2, ''],
};
const only = process.env.ONLY?.split(',');

for (const [name, [width, height, dsf, q]] of Object.entries(SIZES)) {
  if (only && !only.includes(name)) continue;
  const page = await browser.newPage();
  page.on('pageerror', e => errors.push(`${name}: ${e}`));
  page.on('console', m => {
    if (m.type() === 'error') errors.push(`${name}: ${m.text()}`);
  });
  await page.setViewport({ width, height, deviceScaleFactor: dsf, isMobile: true, hasTouch: true });
  const shot = async tag => {
    await page.screenshot({ path: `${out}/phone-${name}-${tag}.png` });
  };
  const start = async query => {
    await page.goto(`http://localhost:4177/?seed=7${query}${q}${extra}`);
    await page.waitForFunction(() => window.__sk8?.scene?.isActive('menu'), { timeout: 60000 });
    await wait(900);
  };
  const skate = async () => {
    await page.evaluate(() => window.__sk8.scene.getScene('menu').scene.start('game', { tutorial: false }));
  };
  await start('&bot&fps&course=street');
  await shot('menu');
  console.log(
    name,
    await page.evaluate(() => {
      const g = window.__sk8;
      return `canvas ${g.config.width}x${g.config.height} · game size ${g.scale.width}x${g.scale.height} · shown ${g.canvas.getBoundingClientRect().width}x${g.canvas.getBoundingClientRect().height} css`;
    }),
  );
  // T-18: the course sheet (tap the course sticker): cities, stages, stars
  await page.evaluate(() =>
    window.__sk8.scene
      .getScene('menu')
      .children.list.find(o => o.type === 'Graphics' && o.input)
      ?.emit('pointerdown'),
  );
  await wait(500);
  await shot('courses');
  await page.evaluate(() => document.querySelector('#courses [data-a="close"]')?.click());
  await wait(200);
  await skate();
  for (const [tag, ms] of [
    ['run-1', 2500],
    ['run-2', 3000],
    ['run-3', 6000],
  ]) {
    await wait(ms);
    await shot(tag);
  }
  // an Austin stage, through its title card (&card: a tool's URL gets none otherwise): the city is painted behind the card, then hills, planters and pick-ups
  // (&card=stay keeps the card up until a key is pressed, so the still does not catch it fading)
  await start('&bot&course=stage&stage=atx2&card=stay');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__sk8.scene.isActive('game') && window.__sk8.scene.getScene('game').cardReadyAt >= 0, {
    timeout: 60000,
  });
  await wait(700);
  await shot('card');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !window.__sk8.scene.getScene('game').card, { timeout: 60000 });
  for (const [tag, ms] of [
    ['austin-1', 3000],
    ['austin-2', 6500],
  ]) {
    await wait(ms);
    await shot(tag);
  }
  // the climbing bot on a third-floor fire escape: the highest the camera goes
  await start('&bot=climb&course=stacks');
  await skate();
  for (let i = 0; i < 3600; i++) {
    if (
      await page.evaluate(() => {
        const s = window.__sk8.scene.getScene('game').sim?.s;
        return !!s && s.mode === 'grind' && s.grind.skin === 'fireescape' && s.grind.h > 140 && s.grindTime > 0.45;
      })
    )
      break;
    await wait(25);
  }
  await shot('balcony');
  console.log(
    name,
    await page.evaluate(() => document.getElementById('fps')?.textContent || ''),
    '· audit:',
    JSON.stringify(await page.evaluate(() => window.__sk8.scene.getScene('game').audit())),
  );
  // turn the phone mid-run: the run pauses itself and is laid out for the new shape; turn it back and it carries on
  if (name === 'land') {
    await start('&course=street');
    await skate();
    await wait(1500);
    const at = () =>
      page.evaluate(() => {
        const g = window.__sk8.scene.getScene('game');
        return [Math.round(g.sim.s.x), g.sim.s.mode, !!document.querySelector('.panel')];
      });
    const before = await at();
    await page.setViewport({ width: 390, height: 750, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
    await wait(1200);
    const turned = await at();
    await page.screenshot({ path: `${out}/phone-turned-paused.png` });
    await page.evaluate(() => [...document.querySelectorAll('.panel button')].find(b => /resume|back|skate/i.test(b.textContent))?.click());
    await wait(700);
    await page.screenshot({ path: `${out}/phone-turned-resumed.png` });
    const after = await at();
    console.log(
      'turned mid-run: x, mode, sheet open — before',
      JSON.stringify(before),
      'turned',
      JSON.stringify(turned),
      'resumed',
      JSON.stringify(after),
      '· audit:',
      JSON.stringify(await page.evaluate(() => window.__sk8.scene.getScene('game').audit())),
    );
    await page.setViewport({ width, height, deviceScaleFactor: dsf, isMobile: true, hasTouch: true });
    await wait(1200);
    await page.screenshot({ path: `${out}/phone-turned-back.png` });
  }
  // the results screen
  await start('&bot&course=street');
  await skate();
  await wait(1500);
  await page.evaluate(() => window.__sk8.scene.getScene('game').finish());
  await wait(1600);
  await shot('over');
  await page.close();
}
await browser.close();
await server.close();
if (errors.length) {
  console.error('browser errors:\n' + errors.join('\n'));
  process.exit(1);
}
console.log(`ok — phone screenshots in ${out}/`);
