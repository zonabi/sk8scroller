/**
 * Copies testers' runs from the collector into runs/ (ER-D1). Usage:
 *   npm run pull            everything not yet in runs/
 *   npm run pull -- --all   look at every run on the collector, not only those newer than the newest one here
 * Needs two values, from the environment or from .env.local (git-ignored) in the project folder:
 *   SK8_COLLECTOR=https://sk8scroller-runs.<you>.workers.dev
 *   SK8_READ_TOKEN=<the secret set with `wrangler secret put READ_TOKEN`>
 * Then `npm run replay -- --all` reads them like any other run.
 */
import fs from 'node:fs';
import path from 'node:path';

const envFile = path.resolve('.env.local');
const fromFile: Record<string, string> = {};
if (fs.existsSync(envFile))
  for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m) fromFile[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
const conf = (k: string): string => process.env[k] ?? fromFile[k] ?? '';
const base = conf('SK8_COLLECTOR').replace(/\/+$/, ''),
  token = conf('SK8_READ_TOKEN');
if (!base || !token) {
  console.error('pull: set SK8_COLLECTOR and SK8_READ_TOKEN (in the environment or in .env.local). See collector/README.md.');
  process.exit(1);
}

const dir = path.resolve('runs');
fs.mkdirSync(dir, { recursive: true });
const have = new Set(fs.readdirSync(dir));
const get = async (p: string): Promise<Response> => {
  const r = await fetch(base + p, { headers: { Authorization: `Bearer ${token}` } });
  if (r.status === 401) {
    console.error('pull: the collector refused the read token');
    process.exit(1);
  }
  if (!r.ok) {
    console.error(`pull: ${p} answered ${r.status}`);
    process.exit(1);
  }
  return r;
};
const { files } = (await (await get('/runs')).json()) as { files: string[] };
const want = files.filter(f => /^[\w.-]+\.json$/.test(f) && !have.has(f));
for (const f of want) {
  const body = await (await get('/runs/' + encodeURIComponent(f))).text();
  JSON.parse(body); // a run that is not JSON is not written
  fs.writeFileSync(path.join(dir, f), body);
  console.log('  ' + f);
}
console.log(
  want.length
    ? `pulled ${want.length} new run${want.length > 1 ? 's' : ''} into runs/ (${files.length} on the collector). npm run replay -- --all reads them.`
    : `nothing new: all ${files.length} runs on the collector are already in runs/.`,
);
