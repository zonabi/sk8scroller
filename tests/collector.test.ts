import { describe, expect, it } from 'vitest';
import { MAX_BYTES, fileName, handle, type Env, type KV } from '../collector/src/worker';

/** A Map standing in for the KV namespace, with paging two keys at a time so the cursor loop is exercised. */
function fakeKV(): KV & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    async put(k, v) {
      map.set(k, v);
    },
    async get(k) {
      return map.get(k) ?? null;
    },
    async list({ prefix = '', cursor }) {
      const all = [...map.keys()].filter(k => k.startsWith(prefix)).sort(),
        from = Number(cursor ?? 0),
        to = from + 2;
      return { keys: all.slice(from, to).map(name => ({ name })), list_complete: to >= all.length, cursor: String(to) };
    },
  };
}
const GAME = 'https://zonabi.github.io';
const env = (): Env & { RUNS: ReturnType<typeof fakeKV> } => ({ RUNS: fakeKV(), READ_TOKEN: 'secret', ALLOW_ORIGIN: GAME });
const run = (over: object = {}) => ({
  v: 1,
  app: '0.27.1',
  skaterId: 'maria',
  steps: [3, 0, 0, 2, 1, 0],
  result: { distance: 823, score: 33937 },
  who: 'ab12cd',
  ...over,
});
const post = (body: unknown, origin: string | null = GAME) =>
  new Request('https://c.example/run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}) },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
const get = (path: string, token?: string) =>
  new Request('https://c.example' + path, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
const AT = new Date('2026-12-12T21:30:05Z');

describe('run collector (ER-D1)', () => {
  it('names a run the way the dev server does', () => {
    expect(fileName(run(), AT)).toBe('2026-12-12-21-30-05_maria_823m_33937pts.json');
    expect(fileName({ skaterId: '../../etc', result: { distance: '1;rm', score: null } }, AT)).toBe(
      '2026-12-12-21-30-05_etc_1rmm_nullpts.json',
    );
  });

  it('keeps a run posted by the game, and lets the game read the answer', async () => {
    const e = env(),
      r = await handle(post(run()), e, AT);
    expect(r.status).toBe(200);
    expect(r.headers.get('Access-Control-Allow-Origin')).toBe(GAME);
    const { file } = (await r.json()) as { file: string };
    expect(file).toBe('2026-12-12-21-30-05_maria_823m_33937pts.json');
    expect(JSON.parse(e.RUNS.map.get('run/' + file)!)).toEqual(run());
  });

  it("answers the browser's preflight for the game and for nobody else", async () => {
    const pre = (origin: string) =>
      handle(
        new Request('https://c.example/run', { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'POST' } }),
        env(),
      );
    const ok = await pre(GAME),
      no = await pre('https://elsewhere.example');
    expect(ok.status).toBe(204);
    expect(ok.headers.get('Access-Control-Allow-Origin')).toBe(GAME);
    expect(ok.headers.get('Access-Control-Allow-Headers')).toBe('Content-Type');
    expect(no.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('refuses what is not a recording', async () => {
    const e = env();
    expect((await handle(post('{nope'), e)).status).toBe(400);
    expect((await handle(post({ v: 2, steps: [] }), e)).status).toBe(400);
    expect((await handle(post({ v: 1, steps: 'x' }), e)).status).toBe(400);
    expect((await handle(post({ v: 1, steps: [1, 'a'] }), e)).status).toBe(400);
    expect((await handle(post(run({ pad: 'x'.repeat(MAX_BYTES) })), e)).status).toBe(413);
    expect((await handle(post(run(), 'https://elsewhere.example'), e)).status).toBe(403);
    expect((await handle(new Request('https://c.example/run'), e)).status).toBe(405);
    expect(e.RUNS.map.size).toBe(0);
  });

  it('lists and returns runs only with the read token', async () => {
    const e = env();
    for (const [i, s] of [5, 6, 7].entries())
      await handle(post(run({ result: { distance: 100 + i, score: 1 } })), e, new Date(`2026-12-12T21:30:0${s}Z`));
    expect((await handle(get('/runs'), e)).status).toBe(401);
    expect((await handle(get('/runs', 'wrong'), e)).status).toBe(401);
    const all = (await (await handle(get('/runs', 'secret'), e)).json()) as { files: string[] };
    expect(all.files).toEqual([
      '2026-12-12-21-30-05_maria_100m_1pts.json',
      '2026-12-12-21-30-06_maria_101m_1pts.json',
      '2026-12-12-21-30-07_maria_102m_1pts.json',
    ]);
    const later = (await (await handle(get('/runs?after=' + all.files[0], 'secret'), e)).json()) as { files: string[] };
    expect(later.files).toEqual(all.files.slice(1));
    const one = await handle(get('/runs/' + all.files[1], 'secret'), e);
    expect(((await one.json()) as { result: { distance: number } }).result.distance).toBe(101);
    expect((await handle(get('/runs/' + all.files[1]), e)).status).toBe(401);
    expect((await handle(get('/runs/nope.json', 'secret'), e)).status).toBe(404);
    expect((await handle(get('/runs/..%2Fsecret', 'secret'), e)).status).toBe(404);
  });

  it('gives nothing away when no read token is set', async () => {
    const e = { ...env(), READ_TOKEN: undefined };
    expect((await handle(get('/runs', 'undefined'), e)).status).toBe(401);
    expect((await handle(new Request('https://c.example/runs', { headers: { Authorization: 'Bearer ' } }), e)).status).toBe(401);
  });
});
