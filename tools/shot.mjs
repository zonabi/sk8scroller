// Headless screenshots for visual checks. Usage: npm run build && node tools/shot.mjs [outDir]
// Needs Chrome: set CHROME=/path/to/chrome (defaults work on Linux and macOS).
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
const page = await browser.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => {
  if (m.type() === 'error') errors.push(m.text());
});
await page.setViewport({ width: 1280, height: 720 });
const wait = ms => new Promise(r => setTimeout(r, ms));

await page.goto('http://localhost:4179/?bot&seed=7&course=street');
await wait(1500);
await page.screenshot({ path: `${out}/menu.png` });
await page.keyboard.press('Space');
for (const [name, ms] of [
  ['run-1', 2500],
  ['run-2', 3000],
  ['run-3', 4000],
  ['run-4', 6000],
  ['run-5', 2300],
  ['run-6', 3100],
]) {
  await wait(ms);
  await page.screenshot({ path: `${out}/${name}.png` });
}
// P-13: the touch button pads (?pads shows them without a touch screen)
await page.goto('http://localhost:4179/?bot&seed=7&course=street&pads');
await wait(1200);
await page.keyboard.press('Space');
await wait(2500);
await page.screenshot({ path: `${out}/pads.png` });
// T-16: the stacked-rails course
await page.goto('http://localhost:4179/?bot&seed=7&course=stacks');
await wait(1200);
await page.keyboard.press('Space');
for (const [name, ms] of [
  ['stacks-1', 5200],
  ['stacks-2', 3300],
  ['stacks-3', 4100],
]) {
  await wait(ms);
  await page.screenshot({ path: `${out}/${name}.png` });
}
// T-29: an apartment block on the street course
await page.goto('http://localhost:4179/?bot&seed=7&course=street');
await wait(1200);
await page.keyboard.press('Space');
for (let i = 0; i < 3000; i++) {
  if (
    await page.evaluate(() => {
      const g = window.__sk8.scene.getScene('game'),
        f = g.sim.level.features.find(f => f.skin === 'fireescape');
      return !!f && g.sim.s.x > f.x - 60;
    })
  )
    break;
  await wait(25);
}
await page.screenshot({ path: `${out}/apartments-street.png` });
// the climbing bot (?bot=climb) rides up to a third-floor fire escape by itself: a still of the look and of the camera following
await page.goto('http://localhost:4179/?bot=climb&seed=7&course=stacks');
await wait(1200);
await page.keyboard.press('Space');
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
await page.screenshot({ path: `${out}/apartments-balcony.png` });
// T-24: the slopes test course — a climb, the raised stretch, a drop
await page.goto('http://localhost:4179/?bot&seed=7&course=slopes');
await wait(1200);
await page.keyboard.press('Space');
const slopeAt = () =>
  page.evaluate(() => {
    const g = window.__sk8.scene.getScene('game');
    return g.sim ? [g.sim.s.x, g.sim.level.slopeAt(g.sim.s.x), g.sim.level.baseY(g.sim.s.x)] : [0, 0, 0];
  });
for (const [name, want] of [
  ['slopes-up', s => s[1] > 0],
  ['slopes-high', s => s[1] === 0 && s[2] > 0],
  ['slopes-down', s => s[1] < 0],
]) {
  for (let i = 0; i < 1500 && !want(await slopeAt()); i++) await wait(30);
  await wait(name === 'slopes-high' ? 900 : 350);
  await page.screenshot({ path: `${out}/${name}.png` });
}
// T-32: the two trial ledges on the STEPS test course — coming up to the raised one, rolling past the set-back one, grinding each
await page.goto('http://localhost:4179/?seed=7&course=steps');
await wait(1200);
await page.keyboard.press('Space');
const ledgeAt = () =>
  page.evaluate(() => {
    const g = window.__sk8.scene.getScene('game');
    if (!g.sim) return null;
    const s = g.sim.s,
      f = g.sim.level.features.find(f => f.kind === 'ledge' && f.x + f.w > s.x);
    return f ? [f.step, f.x - s.x, s.mode === 'grind' && s.grind === f && s.grindTime > 0.3] : null;
  });
for (const [name, want] of [
  ['steps-raised', l => l[0] === 'raised' && l[1] < 130],
  ['steps-setback', l => l[0] === 'setback' && l[1] < -40],
]) {
  for (let i = 0; i < 1500; i++) {
    const l = await ledgeAt();
    if (l && want(l)) break;
    await wait(25);
  }
  await page.screenshot({ path: `${out}/${name}.png` });
}
await page.goto('http://localhost:4179/?bot&seed=7&course=steps');
await wait(1200);
await page.keyboard.press('Space');
for (const [name, step] of [
  ['steps-raised-grind', 'raised'],
  ['steps-setback-grind', 'setback'],
]) {
  for (let i = 0; i < 1500; i++) {
    const l = await ledgeAt();
    if (l && l[0] === step && l[2]) break;
    await wait(25);
  }
  await page.screenshot({ path: `${out}/${name}.png` });
}
// T-23: a finite stage — the start, a checkpoint with its crew pal, the finish gate, the results
await page.goto('http://localhost:4179/?bot&seed=7&course=stage&stage=stage1');
await wait(1200);
await page.keyboard.press('Space');
const stageX = () =>
  page.evaluate(() => {
    const g = window.__sk8.scene.getScene('game');
    return g.sim?.stage ? g.sim.s.x : -1;
  });
for (const [name, x] of [
  ['stage-1', 600],
  ['stage-checkpoint-before', 3880],
  ['stage-checkpoint', 4010],
  ['stage-finish-before', 11880],
]) {
  for (let i = 0; i < 1200 && (await stageX()) < x; i++) await wait(50);
  await page.screenshot({ path: `${out}/${name}.png` });
}
for (let i = 0; i < 200 && !(await page.evaluate(() => window.__sk8.scene.getScene('game').sim?.s.finished)); i++) await wait(50);
await wait(1200);
await page.screenshot({ path: `${out}/stage-clear.png` });
// the skater's screen: their card, what they have earned, the map and the stages (0.29.0; `npm run menu` shows it on every kind of screen)
await page.goto('http://localhost:4179/?bot&seed=7&course=stage&stage=atx2');
await wait(1500);
await page.evaluate(() => window.__sk8.scene.getScene('menu').showSkater());
await wait(500);
await page.screenshot({ path: `${out}/skater.png` });
// an Austin stage (hills, planters, pick-ups)
await page.goto('http://localhost:4179/?bot&seed=7&course=stage&stage=atx2');
await wait(1500);
await page.keyboard.press('Space');
for (const [name, x] of [
  ['austin-1', 700],
  ['austin-hill', 1150],
  ['austin-2', 3000],
  ['austin-3', 5500],
]) {
  for (let i = 0; i < 1200 && (await stageX()) < x; i++) await wait(50);
  await page.screenshot({ path: `${out}/${name}.png` });
}
// the stage title card. The tools' URLs get none unless they ask with &card (&card=stay keeps it up until a key, &card=hold stops it part-way
// through the painting): New York (painted at boot), then Austin — being painted behind the card, standing ready, and the first moment of the run
const cardReady = () => page.waitForFunction(() => window.__sk8.scene.getScene('game').cardReadyAt >= 0, { timeout: 60000 });
await page.goto('http://localhost:4179/?bot&seed=7&course=stage&stage=nyc2&card=stay');
await wait(1500);
await page.keyboard.press('Space');
await cardReady();
await wait(600);
await page.screenshot({ path: `${out}/card-newyork.png` });
await page.goto('http://localhost:4179/?bot&seed=7&course=stage&stage=atx2&card=hold');
await wait(1500);
await page.keyboard.press('Space');
await page.waitForFunction(
  () => {
    const g = window.__sk8.scene.getScene('game');
    return !!g.card && g.prep.length === g.prepN - 3;
  },
  { timeout: 60000 },
);
await wait(300);
await page.screenshot({ path: `${out}/card-austin-painting.png` });
await page.goto('http://localhost:4179/?bot&seed=7&course=stage&stage=atx2&card=stay');
await wait(1500);
await page.keyboard.press('Space');
await cardReady();
await wait(600);
await page.screenshot({ path: `${out}/card-austin.png` });
await page.keyboard.press('Enter');
await page.waitForFunction(() => !window.__sk8.scene.getScene('game').card, { timeout: 60000 });
await wait(250);
await page.screenshot({ path: `${out}/card-go.png` });
// no input on a stage: slams until the lives run out, and is sent back to the start instead of ending
await page.goto('http://localhost:4179/?seed=7&course=stage&stage=stage1');
await wait(1200);
await page.keyboard.press('Space');
for (let i = 0; i < 400 && !(await page.evaluate(() => window.__sk8.scene.getScene('game').sim?.s.continues > 0)); i++) await wait(100);
await wait(150);
await page.screenshot({ path: `${out}/stage-respawn.png` });
// no-input run: the skater slams until the run ends, to capture the results screen
await page.goto('http://localhost:4179/?seed=7&course=street');
await wait(1200);
await page.keyboard.press('Space');
for (let i = 0; i < 80; i++) {
  await wait(500);
  if (await page.evaluate(() => window.__sk8.scene.getScene('game').sim?.s.mode === 'over')) break;
}
await wait(900);
await page.screenshot({ path: `${out}/over.png` });
await browser.close();
await server.close();
if (errors.length) {
  console.error('PAGE ERRORS:\n' + errors.join('\n'));
  process.exit(1);
}
console.log(`ok — screenshots in ${out}/`);
