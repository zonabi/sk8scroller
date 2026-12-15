/**
 * The run collector for testers' builds (ER-D1): a Cloudflare Worker with one KV namespace.
 *
 *   POST /run          a recording from the game (open to the game's origin). Returns { file }.
 *   GET  /runs         the saved file names, oldest first. Needs the read token.   ?after=<name> lists only later ones.
 *   GET  /runs/<name>  one recording. Needs the read token.
 *
 * Writing is open because the game has no login: anyone who can load the game can send a run. So a run is checked for
 * shape and size and nothing else is accepted. Reading is not open: recordings carry what device a tester plays on.
 * `npm run pull` (tools/pull-runs.ts) copies new runs into runs/ on the dev machine, where `npm run replay` reads them.
 *
 * Deploying is in collector/README.md. No Cloudflare types are imported: the three KV calls used are declared here, which
 * keeps the worker testable in vitest with a Map behind it (tests/collector.test.ts).
 */
export interface KV {
  put(key: string, value: string): Promise<void>;
  get(key: string): Promise<string | null>;
  list(opts: {
    prefix?: string;
    cursor?: string;
    limit?: number;
  }): Promise<{ keys: { name: string }[]; list_complete: boolean; cursor?: string }>;
}
export interface Env {
  RUNS: KV;
  /** Secret. Whoever has it can read the runs. */
  READ_TOKEN?: string;
  /** Comma-separated origins the game is served from, e.g. "https://zonabi.github.io". */
  ALLOW_ORIGIN?: string;
}

/** A recording is about 5 KB; a very long run a few times that. */
export const MAX_BYTES = 256 * 1024;
const PREFIX = 'run/';

const origins = (env: Env): string[] =>
  (env.ALLOW_ORIGIN ?? '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
function cors(req: Request, env: Env): Record<string, string> {
  const o = req.headers.get('Origin');
  return o && origins(env).includes(o)
    ? {
        'Access-Control-Allow-Origin': o,
        Vary: 'Origin',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '86400',
      }
    : {};
}
const json = (status: number, body: unknown, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

/** Same shape of name as the dev server's collector (vite.config.ts), so the tools read both alike. */
export function fileName(rec: { skaterId?: unknown; result?: { distance?: unknown; score?: unknown } }, now: Date): string {
  const safe = (s: unknown) =>
    String(s)
      .replace(/[^a-z0-9]/gi, '')
      .slice(0, 12);
  const stamp = now.toISOString().replace(/[:T]/g, '-').slice(0, 19);
  return `${stamp}_${safe(rec.skaterId)}_${safe(rec.result?.distance)}m_${safe(rec.result?.score)}pts.json`;
}
const authorised = (req: Request, env: Env): boolean => !!env.READ_TOKEN && req.headers.get('Authorization') === `Bearer ${env.READ_TOKEN}`;

export async function handle(req: Request, env: Env, now: Date = new Date()): Promise<Response> {
  const url = new URL(req.url),
    path = url.pathname.replace(/\/+$/, '') || '/';

  if (path === '/run') {
    const c = cors(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: c });
    if (req.method !== 'POST') return json(405, { error: 'POST a recording' }, c);
    // a browser always sends its origin on a cross-site POST: one that is not the game's is not the game
    const o = req.headers.get('Origin');
    if (o && !origins(env).includes(o)) return json(403, { error: 'not from the game' });
    const raw = await req.text();
    if (raw.length > MAX_BYTES) return json(413, { error: 'too big' }, c);
    let rec: { v?: unknown; steps?: unknown; skaterId?: unknown; result?: { distance?: unknown; score?: unknown } };
    try {
      rec = JSON.parse(raw);
    } catch {
      return json(400, { error: 'bad json' }, c);
    }
    if (rec?.v !== 1 || !Array.isArray(rec.steps) || !rec.steps.every(n => typeof n === 'number'))
      return json(400, { error: 'not a recording' }, c);
    const file = fileName(rec, now);
    await env.RUNS.put(PREFIX + file, raw);
    return json(200, { file }, c);
  }

  if (path === '/runs' || path.startsWith('/runs/')) {
    if (req.method !== 'GET') return json(405, { error: 'GET' });
    if (!authorised(req, env)) return json(401, { error: 'needs the read token' });
    if (path === '/runs') {
      const after = url.searchParams.get('after') ?? '',
        files: string[] = [];
      let cursor: string | undefined;
      do {
        const page = await env.RUNS.list({ prefix: PREFIX, cursor, limit: 1000 });
        for (const k of page.keys) {
          const f = k.name.slice(PREFIX.length);
          if (f > after) files.push(f);
        }
        cursor = page.list_complete ? undefined : page.cursor;
      } while (cursor);
      return json(200, { files: files.sort() });
    }
    const name = decodeURIComponent(path.slice('/runs/'.length));
    const body = /^[\w.-]+\.json$/.test(name) ? await env.RUNS.get(PREFIX + name) : null;
    return body === null ? json(404, { error: 'no such run' }) : new Response(body, { headers: { 'Content-Type': 'application/json' } });
  }

  return json(404, { error: 'sk8scroller run collector: POST /run' });
}

export default { fetch: (req: Request, env: Env): Promise<Response> => handle(req, env) };
