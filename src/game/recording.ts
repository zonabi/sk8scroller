import type { Recording } from '../core/replay';

/** A recording to play back instead of live input (set by ?replay=<file|latest>, loaded before the game starts). */
export let playback: Recording | null = null;

export async function loadPlayback(): Promise<void> {
  const name = new URLSearchParams(location.search).get('replay');
  if (!name) return;
  try {
    const r = await fetch(`__run?file=${encodeURIComponent(name)}`);
    if (r.ok) playback = (await r.json()) as Recording;
    else console.warn(`[sk8] replay "${name}" not found`);
  } catch {
    console.warn('[sk8] replay needs the dev server');
  }
}

const LAST = 'sk8scroller.lastRun',
  UNSENT = 'sk8scroller.unsent',
  WHO = 'sk8scroller.who';
/**
 * Where finished runs go (ER-D1).
 *  - A testers' build is built with VITE_RUN_COLLECTOR set (the Pages workflow does it): runs are posted to that collector
 *    (`collector/` in this repo), so a tester's recordings reach the developer without anyone tapping anything.
 *  - Otherwise the page's own server is asked: `npm run dev` and `npm run preview` answer `__run` and write to runs/.
 *    The path is relative on purpose (the build is served from /sk8scroller/ on GitHub Pages; see "Conventions").
 */
const COLLECTOR: string = (import.meta.env.VITE_RUN_COLLECTOR ?? '').replace(/\/+$/, '');
/** True in a build that sends runs to the collector: the how-to card tells the player so. */
export const sendsRuns = !!COLLECTOR;
const postUrl = COLLECTOR ? `${COLLECTOR}/run` : '__run';

/** A random name for this browser, so one tester's runs can be read together. Says nothing about who they are. */
function who(): string {
  try {
    let id = localStorage.getItem(WHO);
    if (!id) {
      id = Math.random().toString(36).slice(2, 8);
      localStorage.setItem(WHO, id);
    }
    return id;
  } catch {
    return '';
  }
}
async function post(body: string): Promise<string | null> {
  try {
    const r = await fetch(postUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    if (r.ok) return ((await r.json()) as { file: string }).file;
  } catch {
    /* offline, or no collector */
  }
  return null;
}
const unsent = (): string[] => {
  try {
    const a = JSON.parse(localStorage.getItem(UNSENT) ?? '[]');
    return Array.isArray(a) ? a.filter(x => typeof x === 'string') : [];
  } catch {
    return [];
  }
};
const keepUnsent = (a: string[]): void => {
  try {
    if (a.length) localStorage.setItem(UNSENT, JSON.stringify(a.slice(-5)));
    else localStorage.removeItem(UNSENT);
  } catch {
    /* full or private mode */
  }
};
/** Runs that could not be sent (the phone was offline) are kept, five at most, and sent the next time one gets through or the game loads. */
export async function flushUnsent(): Promise<void> {
  if (!COLLECTOR) return;
  const left = unsent();
  while (left.length && (await post(left[0]))) left.shift();
  keepUnsent(left);
}

/**
 * Hand a finished run to the collector (testers' build) or the dev server (it lands in runs/ on the dev machine). When
 * neither answers, keep the latest one locally so it can be downloaded, and in a testers' build queue it to be sent later.
 * Resolves to the saved file name, or null if it was only kept locally.
 */
export async function saveRun(rec: Recording): Promise<string | null> {
  const body = JSON.stringify(COLLECTOR ? { ...rec, who: who() } : rec);
  const file = await post(body);
  if (file) {
    void flushUnsent();
    return file;
  }
  try {
    localStorage.setItem(LAST, body);
  } catch {
    /* too big or private mode */
  }
  if (COLLECTOR) keepUnsent([...unsent(), body]);
  return null;
}
/** Download the locally kept run as a file (fallback when there is no collector). */
export function downloadLastRun(): void {
  const body = localStorage.getItem(LAST);
  if (!body) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
  a.download = `sk8-run-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/** The in-game "that felt wrong" flag button (HTML, top centre). */
let onFlag: (() => void) | null = null;
export function bindFlag(fn: (() => void) | null): void {
  onFlag = fn;
  document.body.classList.toggle('in-game', !!fn);
}
export function initFlag(): void {
  const b = document.getElementById('flag');
  if (!b) return;
  b.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    onFlag?.();
    b.classList.remove('hit');
    void b.offsetWidth;
    b.classList.add('hit');
  });
}
