// Glitch hunt (T-28). Plays scenarios in headless Chrome and, many times a second, asks the game scene whether anything
// in the picture is somewhere it should not be (GameScene.audit). Fails on the first scenario with a finding, a console
// error, or a world sprite that ignores being hidden. Usage: npm run qa
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
import { preview } from 'vite';

const chrome =
  process.env.CHROME ??
  ['/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const wait = ms => new Promise(r => setTimeout(r, ms));
const PORT = 4181,
  base = `http://localhost:${PORT}/`;
const server = await preview({ preview: { port: PORT } });
const browser = await puppeteer.launch({
  executablePath: chrome,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

const PHONE = { width: 844, height: 390, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  UPRIGHT = { ...PHONE, width: 390, height: 750 };
/** The stage title card must be up, with the run not yet under way; resolves once it has gone and the run has begun. */
const throughCard = async (page, stage) => {
  const up = await page.evaluate(() => {
    const g = window.__sk8.scene.getScene('game');
    return [!!g.card, g.sim.s.t, g.sim.stage?.id, document.body.classList.contains('can-pause')];
  });
  if (!up[0] || up[1] !== 0 || up[2] !== stage || up[3])
    throw new Error(`expected the title card for ${stage} with the run not started (card up, run time, stage, pause button: ${up})`);
  await page.waitForFunction(
    () => {
      const g = window.__sk8.scene.getScene('game');
      return !g.card && g.sim.s.t > 0;
    },
    { timeout: 30000 },
  );
};
/** With the title card up: leave it by its "back" sticker (a real tap or click on it) or by ESC, and check that the menu is back and no run was begun, recorded or left bound. */
const backFromCard = async (page, how) => {
  const before = await page.evaluate(() => {
    const g = window.__sk8.scene.getScene('game'),
      z = g.card?.root?.list.find(o => o.type === 'Zone'),
      r = window.__sk8.canvas.getBoundingClientRect(),
      wv = g.cameras.main.worldView;
    return {
      card: !!g.card,
      x: z ? r.left + (z.x / wv.width) * r.width : -1,
      y: z ? r.top + (z.y / wv.height) * r.height : -1,
      pads: g.children.list.filter(o => o.texture?.key?.startsWith('pad-') && o.visible).length,
    };
  });
  if (!before.card || before.x < 0) throw new Error(`expected the title card with its back sticker (${JSON.stringify(before)})`);
  if (before.pads) throw new Error(`${before.pads} touch pads are showing behind the title card`);
  if (how === 'esc') await page.keyboard.press('Escape');
  else if (how === 'tap') await page.touchscreen.tap(before.x, before.y);
  else await page.mouse.click(before.x, before.y);
  await page.waitForFunction(() => window.__sk8.scene.isActive('menu') && !window.__sk8.scene.isActive('game'), { timeout: 10000 });
  await wait(400);
  const after = await page.evaluate(() => {
    const g = window.__sk8.scene.getScene('game');
    return {
      t: g.sim.s.t,
      card: !!g.card,
      rec: g.rec?.length ?? 0,
      bound: document.body.classList.contains('can-pause') || document.body.classList.contains('in-game'),
      kept: !!localStorage.getItem('sk8scroller.lastRun'),
      sheet: !!document.querySelector('.panel'),
    };
  });
  if (after.t !== 0 || after.card || after.rec || after.bound || after.kept || after.sheet)
    throw new Error(
      `back from the title card left something behind (run time, card, steps recorded, pause or flag button, a kept run, a sheet open: ${JSON.stringify(after)})`,
    );
};
/** name, url query, seconds to watch, optional driver run once the game scene is up, optional viewport (default: a 1280×720 desktop), optional save to start from (localStorage, cleared afterwards) */
const SCENARIOS = [
  ['street, bot', '?bot&seed=7&course=street', 25],
  ['street, no input (slams, game over)', '?seed=7&course=street', 14],
  ['stacks, bot', '?bot&seed=7&course=stacks', 25],
  ['stacks, no input', '?seed=3&course=stacks', 14],
  ['slopes, bot', '?bot&seed=7&course=slopes', 30],
  // T-32: the two trial ledges — hit the raised one, roll past the set-back one, grind both
  ['steps, bot', '?bot&seed=7&course=steps', 25],
  ['steps, no input', '?seed=7&course=steps', 20],
  // T-41: plazas and stairs — the ground stepping down under the camera, the handrail on the steps, and a slam on them
  ['plaza, bot', '?bot&seed=7&course=plaza', 40],
  ['plaza, no input (rolls down a stair)', '?seed=7&course=plaza', 20],
  ['plaza, bot, phone upright', '?bot&seed=7&course=plaza', 30, null, UPRIGHT],
  // the climbing bot goes up every apartment block: tall sprites, three decks, the camera climbing and coming back
  ['street, climbing bot', '?bot=climb&seed=7&course=street', 40],
  ['stacks, climbing bot', '?bot=climb&seed=7&course=stacks', 40],
  ['stage, bot to the finish', '?bot&seed=7&course=stage&stage=stage1', 75],
  ['stage, no input (sent back to the start)', '?seed=7&course=stage&stage=stage1', 30],
  // the bug this tool was written for: out of lives on a rail far down the stage, sent back with that rail still on screen
  [
    'stage, last life lost on a rail after a checkpoint',
    '?bot&seed=7&course=stage&stage=stage1',
    45,
    async page => {
      for (let i = 0; i < 900; i++) {
        const on = await page.evaluate(() => {
          const g = window.__sk8.scene.getScene('game'),
            s = g.sim.s;
          if (s.mode === 'grind' && s.checkpoint >= 0) {
            s.lives = 1;
            s.balance = 0.99;
            s.balanceVel = 3;
            return true;
          }
          return false;
        });
        if (on) break;
        await wait(40);
        if (i === 899) throw new Error('never reached a rail after the first checkpoint');
      }
      for (let i = 0; i < 200; i++) {
        if (await page.evaluate(() => window.__sk8.scene.getScene('game').sim.s.continues > 0)) return;
        await wait(40);
      }
      throw new Error('the skater was never sent back to the checkpoint');
    },
  ],
  // T-18 / T-24d / T-26 / T-32c: the Austin stages — another city's art, hills with bends, planters, pick-ups (taken, and still there after being sent back)
  ['austin 2, bot to the first checkpoint and on', '?bot&seed=7&course=stage&stage=atx2', 45],
  ['austin 3, climbing bot', '?bot=climb&seed=7&course=stage&stage=atx3', 40],
  ['austin 1, no input (sent back to the start)', '?seed=7&course=stage&stage=atx1', 25],
  ['new york 3, climbing bot', '?bot=climb&seed=7&course=stage&stage=nyc3', 40],
  ['phone sideways: austin 2, bot', '?bot&seed=7&course=stage&stage=atx2', 30, null, PHONE],
  ['phone upright: austin 3, climbing bot', '?bot=climb&seed=7&course=stage&stage=atx3', 30, null, UPRIGHT],
  // T-33 / T-34: a phone's picture is wider, zoomed and (upright) taller, so "on screen" is a different window onto the world
  ['phone sideways: stacks, climbing bot', '?bot=climb&seed=7&course=stacks', 30, null, PHONE],
  ['phone sideways: slopes, bot', '?bot&seed=7&course=slopes', 25, null, PHONE],
  ['phone upright: stacks, climbing bot', '?bot=climb&seed=7&course=stacks', 30, null, UPRIGHT],
  ['phone upright: stage, no input (sent back to the start)', '?seed=7&course=stage&stage=stage1', 25, null, UPRIGHT],
  // T-33c: Safari sideways with both bars showing (the widest picture); T-34a: a tablet upright
  ['phone sideways, squat window: slopes, bot', '?bot&seed=7&course=slopes&z=3', 25, null, { ...PHONE, width: 852, height: 283 }],
  [
    'tablet upright: stacks, climbing bot',
    '?bot=climb&seed=7&course=stacks',
    30,
    null,
    { width: 768, height: 1024, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  ],
  // the stage title card: a stage started through it (the city painted behind the card), and NEXT on the results into the next city's first stage
  ['title card: austin 1 from the menu, bot', '?bot&seed=7&course=stage&stage=atx1&card', 22, page => throughCard(page, 'atx1')],
  [
    'title card: phone upright, austin 2, climbing bot',
    '?bot=climb&seed=7&course=stage&stage=atx2&card',
    22,
    page => throughCard(page, 'atx2'),
    UPRIGHT,
  ],
  [
    'title card: NEXT from new york 3 into austin 1 (no input)',
    '?nointro',
    26,
    async page => {
      await throughCard(page, 'nyc3');
      // tools only: put the skater just short of the finish line, so the results and their NEXT come up. Not recorded: a run that was moved by hand does not replay, and must not land in runs/
      await page.evaluate(() => {
        const g = window.__sk8.scene.getScene('game');
        g.rec = null;
        g.sim.s.x = g.sim.stage.length - 40;
      });
      await page.waitForFunction(() => window.__sk8.scene.getScene('game').sim.s.finished, { timeout: 20000 });
      let n = 0;
      for (let i = 0; i < 150 && n !== 3; i++) {
        await wait(100);
        n = await page.evaluate(() => {
          const g = window.__sk8.scene.getScene('game'),
            b = g.children.list.filter(o => o.type === 'Image' && o.input?.enabled).sort((a, b) => a.x - b.x);
          if (b.length === 3) b[1].emit('pointerdown');
          return b.length;
        });
      }
      if (n !== 3) throw new Error(`the results show ${n} buttons, not AGAIN · NEXT · menu`);
      await page.waitForFunction(() => !!window.__sk8.scene.getScene('game').card, { timeout: 10000 });
      await throughCard(page, 'atx1');
    },
    PHONE,
    { v: 2, xp: 0, best: 0, skaterId: 'cruz', seenHow: true, course: 'stage', stage: 'nyc3', stages: {} },
  ],
  // "back" on the title card (his note, 2026-12-10): the menu again, no run started, nothing recorded, nothing stale — then the same stage
  // started again plays as if it had never been left. Once by ESC before the run was even built, once by a tap on the sticker with the street standing ready
  [
    'title card: ESC while the city is still being painted, back to the menu',
    '?seed=7&course=stage&stage=atx1&card=hold&nointro',
    8,
    async page => {
      await page.waitForFunction(
        () => {
          const g = window.__sk8.scene.getScene('game');
          return !!g.card && g.prep.length === g.prepN - 3;
        },
        { timeout: 30000 },
      );
      if (await page.evaluate(() => window.__sk8.scene.getScene('game').built))
        throw new Error('the run was built already: this was meant to leave the card before that');
      await backFromCard(page, 'esc');
    },
  ],
  [
    'title card: phone sideways, tap back, then start the stage again',
    '?seed=7&course=stage&stage=atx2&card=stay&nointro',
    24,
    async page => {
      await page.waitForFunction(() => window.__sk8.scene.getScene('game').cardReadyAt >= 0, { timeout: 30000 });
      await wait(500);
      await backFromCard(page, 'tap');
      await page.keyboard.press('Space');
      await page.waitForFunction(() => window.__sk8.scene.isActive('game') && window.__sk8.scene.getScene('game').cardReadyAt >= 0, {
        timeout: 30000,
      });
      await wait(500);
      await page.touchscreen.tap(422, 220); // "tap to skate"
      await page.waitForFunction(
        () => {
          const g = window.__sk8.scene.getScene('game');
          return !g.card && g.sim.s.t > 0;
        },
        { timeout: 10000 },
      );
      // not recorded: a tool's run must not land in runs/
      const pads = await page.evaluate(() => {
        const g = window.__sk8.scene.getScene('game');
        g.rec = null;
        return g.children.list.filter(o => o.texture?.key?.startsWith('pad-') && o.visible).length;
      });
      if (pads !== 2) throw new Error(`${pads} touch pads are showing once the run has started, not 2`);
    },
    PHONE,
  ],
  // turning the phone mid-run lays the picture out again; nothing may be left where the old layout had it
  [
    'phone turned upright and back mid-run',
    '?bot&seed=7&course=street',
    20,
    async page => {
      await wait(4000);
      await page.setViewport(UPRIGHT);
      await wait(5000);
      await page.setViewport(PHONE);
      await wait(4000);
      const v = await page.evaluate(() => {
        const g = window.__sk8;
        return [g.scale.width / g.canvas.getBoundingClientRect().width, innerWidth > innerHeight];
      });
      if (!v[1] || Math.abs(v[0] - 2340 / 844) > 0.05)
        throw new Error(`after turning back the canvas is not laid out for a sideways phone (${v})`);
    },
    PHONE,
  ],
];

let failed = 0;
// QA_SHARD=k/n plays every n-th scenario starting at the k-th (k from 0): CI plays the list as n jobs side by side, since a
// scenario takes the seconds it watches for, however fast the machine is.
const [shard, shards] = (process.env.QA_SHARD ?? '0/1').split('/').map(Number);
for (const [index, [name, query, secs, drive, view, save]] of SCENARIOS.entries()) {
  if (index % shards !== shard) continue;
  if (process.env.ONLY && !name.includes(process.env.ONLY)) continue; // ONLY="phone turned" npm run qa plays just the scenarios whose name has that in it
  const page = await browser.newPage();
  await page.setViewport(view ?? { width: 1280, height: 720 });
  const errors = [],
    found = new Map();
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text());
  });
  if (save)
    await page.evaluateOnNewDocument(sv => {
      if (!sessionStorage.getItem('qa-save')) {
        sessionStorage.setItem('qa-save', '1');
        localStorage.setItem('sk8scroller.save.v1', sv);
      }
    }, JSON.stringify(save));
  await page.goto(base + query);
  await wait(1200);
  await page.keyboard.press('Space');
  await wait(400);
  let frames = 0;
  const end = Date.now() + secs * 1000;
  const driving = drive
    ? drive(page).catch(e => {
        errors.push(String(e));
      })
    : null;
  while (Date.now() < end) {
    const r = await page.evaluate(() => {
      const g = window.__sk8.scene.getScene('game');
      return g?.sim && g.audit ? { bad: g.audit(), t: g.sim.s.t } : null;
    });
    if (r) {
      frames++;
      for (const b of r.bad) {
        const key = b.replace(/-?\d+/g, 'N');
        if (!found.has(key)) found.set(key, `${b}  (first at ${r.t.toFixed(2)} s into the run)`);
      }
    }
    await wait(16);
  }
  if (driving) await driving;
  if (found.size && !fs.existsSync('shots')) fs.mkdirSync('shots');
  const ok = !found.size && !errors.length && frames > 50;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}  (${frames} checks)`);
  for (const f of found.values()) console.log(`        ${f}`);
  for (const e of errors.slice(0, 5)) console.log(`        console: ${e}`);
  if (!ok) failed++;
  if (save) await page.evaluate(() => localStorage.removeItem('sk8scroller.save.v1'));
  await page.close();
}

// does the world layer honour "hidden"? Everything that hides a world sprite relies on the answer.
{
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 720 });
  await page.goto(base + '?bot&seed=7&course=street');
  await wait(1200);
  await page.keyboard.press('Space');
  await wait(1500);
  const count = async () => {
    const png = await page.screenshot({ clip: { x: 230, y: 420, width: 140, height: 190 }, encoding: 'binary' });
    return png.length;
  };
  await page.evaluate(() => {
    const g = window.__sk8.scene.getScene('game');
    g.scene.pause();
  });
  await wait(200);
  const before = await count();
  await page.evaluate(() => {
    const g = window.__sk8.scene.getScene('game');
    g.player.setVisible(false);
    g.shadow.setVisible(false);
    g.bg.flush();
  });
  await wait(200);
  const after = await count();
  console.log(
    `${before !== after ? 'ok  ' : 'FAIL'}  hiding a world sprite ${before !== after ? 'removes it from the picture' : 'does NOT remove it from the picture'}`,
  );
  if (before === after) failed++;
  await page.close();
}

await browser.close();
await new Promise(r => server.httpServer.close(r));
if (failed) {
  console.error(`\nqa: ${failed} scenario(s) with findings`);
  process.exit(1);
}
console.log('\nqa: no findings');
