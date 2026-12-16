import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { defineConfig, type Connect, type Plugin } from 'vite';
import { logo } from './src/game/art/logo';

/**
 * Playtest run collector. While `npm run dev` (or `preview`) is serving the game, every finished
 * run is POSTed here and written to `runs/` in the project — including runs played on a phone
 * over Wi-Fi. `npm run replay` reads them. Nothing leaves the machine.
 *   POST /__run          save a recording, returns { file }
 *   GET  /__run          list saved files (newest first)
 *   GET  /__run?file=x   fetch one (used by ?replay=x)
 */
function runCollector(): Plugin {
  const dir = path.resolve(__dirname, 'runs');
  const handler: Connect.NextHandleFunction = (req, res) => {
    const send = (code: number, body: unknown) => {
      res.statusCode = code;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(body));
    };
    try {
      if (req.method === 'POST') {
        let raw = '';
        req.on('data', c => {
          raw += c;
          if (raw.length > 5e6) req.destroy();
        });
        req.on('end', () => {
          try {
            const rec = JSON.parse(raw);
            if (rec?.v !== 1 || !Array.isArray(rec.steps)) return send(400, { error: 'not a recording' });
            const safe = (s: unknown) =>
              String(s)
                .replace(/[^a-z0-9]/gi, '')
                .slice(0, 12);
            const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
            const file = `${stamp}_${safe(rec.skaterId)}_${safe(rec.result?.distance)}m_${safe(rec.result?.score)}pts.json`;
            fs.mkdirSync(dir, { recursive: true });
            fs.writeFileSync(path.join(dir, file), raw);
            send(200, { file });
          } catch {
            send(400, { error: 'bad json' });
          }
        });
        return;
      }
      const files = fs.existsSync(dir)
        ? fs
            .readdirSync(dir)
            .filter(f => f.endsWith('.json'))
            .sort()
            .reverse()
        : [];
      const want = new URL(req.url ?? '/', 'http://x').searchParams.get('file');
      if (!want) return send(200, { files });
      const file = want === 'latest' ? files[0] : files.find(f => f === want || f === want + '.json'); // only names we listed: no path tricks
      if (!file) return send(404, { error: 'no such run' });
      res.setHeader('Content-Type', 'application/json');
      res.end(fs.readFileSync(path.join(dir, file)));
    } catch (e) {
      send(500, { error: String(e) });
    }
  };
  return {
    name: 'sk8-run-collector',
    configureServer(s) {
      s.middlewares.use('/__run', handler);
    },
    configurePreviewServer(s) {
      s.middlewares.use('/__run', handler);
    },
  };
}

/**
 * UI-09: the loading screen is plain HTML shown before any script, so its logo is an image in the page itself. This writes
 * the picture from the game's own logo data (src/game/art/logo.ts) into index.html where it says %LOGO96%, as a PNG data URI,
 * so there is one logo and not a copy of it.
 */
function logoInPage(): Plugin {
  const png = (): string => {
    const p = logo(96),
      rgba = p.toRGBA(),
      raw = Buffer.alloc((p.w * 4 + 1) * p.h);
    for (let y = 0; y < p.h; y++) Buffer.from(rgba.buffer, y * p.w * 4, p.w * 4).copy(raw, y * (p.w * 4 + 1) + 1);
    const chunk = (type: string, data: Buffer): Buffer => {
      const len = Buffer.alloc(4),
        td = Buffer.concat([Buffer.from(type), data]),
        crc = Buffer.alloc(4);
      len.writeUInt32BE(data.length);
      crc.writeUInt32BE(zlib.crc32(td) >>> 0);
      return Buffer.concat([len, td, crc]);
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(p.w, 0);
    ihdr.writeUInt32BE(p.h, 4);
    ihdr[8] = 8; // bits a channel
    ihdr[9] = 6; // RGBA
    const file = Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', ihdr),
      chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
      chunk('IEND', Buffer.alloc(0)),
    ]);
    return `data:image/png;base64,${file.toString('base64')}`;
  };
  return { name: 'sk8-logo-in-page', transformIndexHtml: html => html.replaceAll('%LOGO96%', png()) };
}

// top-level await in main.ts (font loading) needs a modern target
const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf8')) as { version: string };
process.env.VITE_APP_VERSION = pkg.version;

// base './': the build works from any folder, e.g. GitHub Pages at /sk8scroller/
export default defineConfig({
  base: './',
  plugins: [runCollector(), logoInPage()],
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});
