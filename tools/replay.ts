/**
 * Playtest report. Usage:
 *   npm run replay                 newest run in runs/
 *   npm run replay -- <file>       a specific run (name or path)
 *   npm run replay -- --all [dir]  one line per run + totals (default runs/; try tests/golden-runs)
 *   npm run replay -- --verify     exit 1 unless every run still replays exactly (run after any rule change)
 *   npm run replay -- --perf [dir] [--who name] [--since 2026-12-14]   every run against the bar for smoothness, and a line per device and build
 */
import fs from 'node:fs';
import path from 'node:path';
import { RULESET } from '../src/core/config';
import { analyse, perfBar, replayable, report, unevenFrames, type Recording } from '../src/core/replay';

const dir = path.resolve('runs'),
  arg = process.argv[2];
const golden = path.resolve('tests/golden-runs');
const list = (d: string) =>
  fs.existsSync(d)
    ? fs
        .readdirSync(d)
        .filter(f => f.endsWith('.json'))
        .sort()
        .map(f => path.join(d, f))
    : [];
const files = list(dir);
const load = (f: string): Recording =>
  JSON.parse(fs.readFileSync(fs.existsSync(f) ? f : path.join(dir, f.endsWith('.json') ? f : f + '.json'), 'utf8'));

if (arg === '--verify') {
  // golden runs are the committed reference set of this ruleset (bot runs from `npm run golden`, and human runs kept from playtests);
  // runs/ is whatever has been played on this machine. A local run from another ruleset cannot be replayed here and is only counted.
  const local = files.map(f => ({ f, rec: load(f) })),
    old = local.filter(r => !replayable(r.rec)),
    all = [...list(golden), ...local.filter(r => replayable(r.rec)).map(r => r.f)];
  const bad = all.filter(f => !analyse(load(f)).exact);
  console.log(
    bad.length
      ? `REPLAY MISMATCH in ${bad.length} of ${all.length} runs:\n  ${bad.join('\n  ')}\nA change is not fully behind its switch (see TRIAL_OFF in src/core/config.ts), or a golden run is from another ruleset.`
      : `all ${all.length} recorded runs still replay exactly (${list(golden).length} golden, ${all.length - list(golden).length} local)`,
  );
  if (old.length)
    console.log(
      `${old.length} local run${old.length === 1 ? ' is' : 's are'} from before ruleset ${RULESET} and not checked: they replay on the tag v0.30.0`,
    );
  process.exit(bad.length ? 1 : 0);
} else if (arg === '--perf') {
  // T-35c: every run against the bar for smoothness (CLAUDE.md, Performance), without replaying anything: it reads only what
  // the device measured as it played. A run the device itself held back (Low Power Mode, heat) is named as that, not as a failure.
  const rest = process.argv.slice(3),
    val = (n: string): string | undefined => (rest.includes(n) ? rest[rest.indexOf(n) + 1] : undefined),
    who = val('--who'),
    since = val('--since'),
    where = rest.find((a, i) => !a.startsWith('--') && !['--who', '--since'].includes(rest[i - 1] ?? ''));
  const kind = (rec: Recording): string => {
    const d = rec.device,
      size = / · (\d+)x(\d+)@/.exec(d),
      small = size ? Math.min(+size[1], +size[2]) : 0;
    const what = /iPhone/.test(d)
      ? 'iPhone'
      : /Android/.test(d)
        ? 'Android'
        : /Macintosh/.test(d) && small && small <= 1100 && /upright|Mobile/.test(d + (rec.perf?.view ?? ''))
          ? 'iPad'
          : /Macintosh/.test(d)
            ? 'Mac'
            : /Windows/.test(d)
              ? 'Windows'
              : 'other';
    return `${what} ${/Chrome\//.test(d) ? 'Chrome' : /Firefox\//.test(d) ? 'Firefox' : 'Safari'}`;
  };
  const mark = { pass: 'ok  ', fail: 'FAIL', held: 'held', partial: 'ok? ', 'no data': '-   ' } as const;
  const groups = new Map<string, Record<string, number>>();
  let failed = 0,
    n = 0;
  for (const f of where ? list(path.resolve(where)) : files) {
    const rec = load(f);
    if (path.basename(f).startsWith('bot-') || (who && rec.who !== who) || (since && rec.at < since)) continue;
    const b = perfBar(rec),
      p = rec.perf,
      key = `${rec.who ?? '-'.padEnd(6)}  ${kind(rec).padEnd(14)} ${rec.app.padEnd(7)} ${(p?.view ?? '').padEnd(28)}`,
      g = groups.get(key) ?? groups.set(key, {}).get(key)!;
    g[b.verdict] = (g[b.verdict] ?? 0) + 1;
    n++;
    if (b.verdict === 'fail') failed++;
    console.log(
      `${mark[b.verdict]} ${path.basename(f).slice(0, 19)}  ${(rec.who ?? '-').padEnd(6)} ${kind(rec).padEnd(14)} ${rec.app.padEnd(7)}` +
        (p
          ? ` ${String(p.fps).padStart(3)} fps  slow ${String(p.slowPct).padStart(4)}%  code ${p.cpuMs.toFixed(1)} ms  ${p.raw ? `clock ${p.raw.avgMs.toFixed(2)}  uneven ${String(unevenFrames(rec)).padStart(4)} / late ${String(p.raw.late).padStart(3)} of ${p.raw.frames}` : 'no frame clock (before 0.27.3)'}  ${p.view}`
          : ' no performance recorded') +
        (b.verdict === 'held'
          ? `  ← the device held the run back (Low Power Mode, heat?): boot ${p?.bootMs} ms`
          : b.why.length
            ? `  ← ${b.why.join('; ')}`
            : ''),
    );
  }
  console.log(`\n${n} runs against the bar · by browser, device, build and picture:`);
  for (const [k, g] of [...groups].sort((x, y) => x[0].localeCompare(y[0])))
    console.log(
      `  ${k} ${Object.entries(g)
        .map(([v, c]) => `${c} ${v}`)
        .join(' · ')}`,
    );
  console.log(
    `\nok = all four hold · ok? = what was recorded holds (no frame clock before 0.27.3) · held = the device's state, not a regression · FAIL = explain it${failed ? `\n${failed} run${failed === 1 ? '' : 's'} failed the bar` : ''}`,
  );
  process.exit(failed ? 1 : 0);
} else if (arg === '--all') {
  const files = process.argv[3] ? list(path.resolve(process.argv[3])) : list(dir); // e.g. --all tests/golden-runs
  if (!files.length) {
    console.log('no runs in runs/ yet — play with the dev server running');
    process.exit(0);
  }
  const tot: Record<string, number> = {};
  let secs = 0,
    buffer = 0,
    coyote = 0,
    ignoredJ = 0;
  const add = (k: string, n = 1) => {
    tot[k] = (tot[k] ?? 0) + n;
  };
  for (const f of files) {
    const rec = load(f),
      a = analyse(rec);
    secs += a.seconds;
    for (const b of a.bails) add(`bail: ${b.kind}`);
    for (const j of a.ignoredJumps) {
      ignoredJ++;
      if (j.detail.includes('jump buffer')) buffer++;
      if (j.detail.includes('coyote')) coyote++;
    }
    add('ignored trick swipes', a.ignoredTricks.length);
    add('player flags', a.marks.length);
    add('grinds', a.grinds.length);
    add('grinds ended by bail', a.grinds.filter(g => g.end === 'bail').length);
    console.log(
      `${path.basename(f)}  ${a.seconds.toFixed(0).padStart(4)}s ${String(a.distance).padStart(5)}m ${String(a.score).padStart(7)}pts  bails ${a.bails.map(b => b.kind[0]).join('') || '-'}  flags ${a.marks.length}${rec.perf ? `  ${rec.perf.fps} fps p95 ${rec.perf.p95Ms} ms${rec.perf.hitches.length ? ` ${rec.perf.hitches.length / 2} hitches` : ''}${unevenFrames(rec) >= 0 ? ` ${unevenFrames(rec)} uneven` : ''} ${rec.perf.view}` : ''}${a.exact ? '' : a.foreign ? '  (another ruleset: replay it on v0.30.0)' : '  (INEXACT replay)'}`,
    );
  }
  console.log(`\n${files.length} runs, ${(secs / 60).toFixed(1)} minutes of play`);
  console.log(
    Object.entries(tot)
      .sort((x, y) => y[1] - x[1])
      .map(([k, v]) => `  ${String(v).padStart(4)}  ${k}`)
      .join('\n'),
  );
  console.log(
    `  ${String(ignoredJ).padStart(4)}  jump presses that did nothing — ${buffer} a jump buffer would catch, ${coyote} coyote time would catch`,
  );
} else {
  if (!arg && !files.length) {
    console.log('no runs in runs/ yet — play with the dev server running');
    process.exit(0);
  }
  console.log(report(load(arg ?? files[files.length - 1])));
}
