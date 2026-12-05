import puppeteer from 'puppeteer-core';
import { preview } from 'vite';
const wait = ms => new Promise(r => setTimeout(r, ms));
const server = await preview({ preview: { port: 4183 } });
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 720 });
await page.goto(`http://localhost:4183/?bot&seed=7&course=${process.argv[2] ?? 'stacks'}`); await wait(1200); await page.keyboard.press('Space');
const skin = process.argv[3] ?? 'awning';
for (let i = 0; i < 2000; i++) { const ok = await page.evaluate(k => { const g = window.__sk8.scene.getScene('game'); const f = g.sim.level.features.find(f => f.skin === k); return f && g.sim.s.x > f.x - 40 && g.sim.s.x < f.x + 150; }, skin); if (ok) break; await wait(30); }
await page.screenshot({ path: process.argv[4] ?? '/tmp/shop.png' });
await browser.close(); await server.close();
