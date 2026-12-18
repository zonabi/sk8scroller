import { CFG } from '../core/config';
import { sendsRuns } from './recording';
import { TRICK_LETTERS, padsActive, padsLefty } from './pads';
import { actionOf, openPanel } from './panels';
import { loadSave } from './storage';

/**
 * The "how to play" card: what every button does, plus the handful of things worth knowing before a first run.
 * Plain HTML like the tuning panel — it is only ever open on the menu, never mid-run.
 * It draws the controls the player actually has: the touch pads, the keyboard, or (touch layout 0) thumb zones.
 */
type View = 'pads' | 'keys' | 'zones';
const touchScreen = (): boolean => navigator.maxTouchPoints > 0;
const firstView = (): View => (padsActive() ? 'pads' : touchScreen() ? 'zones' : 'keys');

/** First launch shows the card once before the first run. Test and replay URLs skip it so tools are never blocked. */
export function howToIsDue(seen: boolean): boolean {
  if (seen) return false;
  const q = new URLSearchParams(location.search);
  return !(q.has('bot') || q.has('seed') || q.has('replay'));
}

const pad = (
  cls: string,
  title: string,
  glyph: [string, string, string, string],
  label: [string, string, string, string],
  foot: string,
): string => `
  <div class="pad ${cls}"><h3>${title}</h3><div class="d">
    <b class="u">${glyph[0]}</b><b class="r">${glyph[1]}</b><b class="dn">${glyph[2]}</b><b class="l">${glyph[3]}</b>
    <span class="u">${label[0]}</span><span class="r">${label[1]}</span><span class="dn">${label[2]}</span><span class="l">${label[3]}</span>
  </div><p>${foot}</p></div>`;

function body(v: View): string {
  if (v === 'zones')
    return `<div class="zones">
    <div><h3>LEFT THUMB</h3><p>Press to jump, hold for more height.<br>On a rail: hold and drag sideways to balance, quick tap to hop off.</p></div>
    <div><h3>RIGHT THUMB</h3><p>Swipe up, down, left or right for a trick; keep the finger down to hold a grab.<br>On a rail: swipe to switch stance.<br>On the ground: tap to push, swipe left to turn fakie.</p></div></div>`;
  const keys = v === 'keys';
  const move: [string, string, string, string] = [
    'JUMP<i>hold = higher</i>',
    'PUSH<i>on a rail: lean</i>',
    'DROP OFF<i>on a rail</i>',
    'FAKIE<i>on a rail: lean</i>',
  ];
  const trick: [string, string, string, string] = ['trick', 'trick', 'trick', 'trick'];
  const swap = !keys && (padsLefty() || loadSave().lefty); // left-handed pads: tricks on the left
  const mv = pad(
    'mv',
    keys ? 'ARROW KEYS' : swap ? 'RIGHT THUMB' : 'LEFT THUMB',
    ['▲', '▶', '▼', '◀'],
    move,
    keys ? 'SPACE also jumps' : 'slide between ◀ ▶ to balance',
  );
  const tr = pad(
    'tr',
    keys ? 'W A S D' : swap ? 'LEFT THUMB' : 'RIGHT THUMB',
    keys ? ['W', 'D', 'S', 'A'] : [TRICK_LETTERS[0], TRICK_LETTERS[1], TRICK_LETTERS[2], TRICK_LETTERS[3]],
    trick,
    'in the air: a trick, hold for a grab · on a rail: switch stance',
  );
  return `<div class="pads">${swap ? tr + mv : mv + tr}</div>`;
}

// the numbers are the live tuning, so the card never disagrees with the game (or with the tuning panel)
const tips = (): [title: string, lines: string[]][] => [
  [
    'THE BASICS',
    [
      'Jump onto a rail or ledge to <b>grind</b>. Keep the needle in the green with ◀ ▶.',
      'Press a trick button just before you touch a rail to <b>pick your grind</b>; press another on the rail to <b>switch up</b>.',
      'Tricks need air: land before one finishes and you <b>slam</b>. Jam trick buttons on a rail and you fall.',
      ...(CFG.pushJump ? ['<b>Push</b> just before a ramp or a hill and the jump off it goes higher.'] : []),
    ],
  ],
  [
    'SCORE BIG',
    [
      '<b>Hold a grab</b>: keep the trick button down and it scores more the longer you hold. Let go before you land, or you slam.',
      `String <b>different</b> tricks together: each new one raises the <b>combo</b> multiplier, up to ×${CFG.comboMultCap || 8}; repeats add points but not the multiplier. It banks ${CFG.comboGrace < 0.6 ? 'a moment' : 'about a second'} after you land.`,
      `<b>Fakie</b> (rolling backwards) scores ${Math.round(CFG.fakieBonus * 100)}% more, and a trick done fakie counts as a different trick.`,
    ],
  ],
  [
    'STAGES',
    [
      `Skate to the <b>finish line</b>. You start with ${CFG.lives} lives; a crew pal waits at each <b>checkpoint</b>${CFG.checkpointLives ? ' and hands one back' : ''}. Out of lives, you start again from the last one you passed.`,
      CFG.starSet
        ? `Every stage has three <b>stars</b>: finish without running out of lives, ${CFG.starPickupsNeed ? `collect ${CFG.starPickupsNeed} pick-ups` : 'collect every pick-up'}, and beat its score. Finish without a single slam for the <b>crown</b>.`
        : `Every stage has three <b>stars</b>: finish without a bail, beat its score, and ${CFG.starPickupsNeed ? `collect ${CFG.starPickupsNeed} pick-ups` : 'collect every pick-up'}.`,
      '<b>Pick-ups</b> float over the harder lines: steadier balance, a bigger jump or an extra life. They last until the stage ends.',
    ],
  ],
  [
    'YOUR SKATER',
    [
      'Each skater <b>levels up</b> on their own and keeps their own best scores and stars. A new level can unlock a new trick.',
      'Tap a skater on the menu for their card and the <b>map</b>: pick a city, then a stage. The <b>skate lab</b> on the map has the endless streets and the test courses.',
    ],
  ],
];

/**
 * Opens the card. `first` = the first-launch flow: the buttons offer the tutorial or a straight run.
 * `tutorial` = also offer the tutorial (menu). onClose gets 'tutorial' when the player chose it.
 */
export function openHowTo(onClose: (choice?: 'tutorial') => void, opts: { first?: boolean; tutorial?: boolean } = {}): void {
  let view = firstView();
  const other = (): View => (view === 'keys' ? (CFG.touchLayout === 1 ? 'pads' : 'zones') : 'keys');
  const name = (v: View) => (v === 'keys' ? 'keyboard' : 'touch');
  const close = (choice?: 'tutorial') => {
    p.close();
    onClose(choice);
  };
  const p = openPanel('how', e => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      close(opts.first ? 'tutorial' : undefined);
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  });
  const draw = () => {
    const buttons = opts.first
      ? '<button data-a="close">just skate</button><button data-a="tutorial" class="x">PLAY TUTORIAL</button>'
      : `<button data-a="swap">show ${name(other())}</button>${opts.tutorial ? '<button data-a="tutorial">play tutorial</button>' : ''}<button data-a="close" class="x">got it</button>`;
    const foot = opts.first
      ? 'The whole card is on the menu: <b>how to play</b>.'
      : view === 'keys'
        ? 'Keyboard: <b>H</b> opens this card · <b>P</b> or <b>ESC</b> pauses · <b>M</b> mutes. On the menu: <b>◀ ▶</b> change skater · <b>ENTER</b> opens their screen · <b>C</b> steps through the stages · <b>SPACE</b> skates.'
        : 'Find this again on the menu: <b>how to play</b> · the ❙❙ button at the top pauses.';
    p.root.innerHTML = `<div class="box"><header><h2>HOW TO PLAY</h2>${buttons}</header>
      ${opts.first ? '<p class="lead">New here? The tutorial takes a minute and lets you try every button.</p>' : ''}
      ${body(view)}<div class="tips">${tips()
        .slice(0, opts.first ? 1 : undefined) // a first launch gets the controls and the basics: the rest is on the menu's card, after a run or two
        .map(([title, lines]) => `<section><h3>${title}</h3>${lines.map(t => `<p>${t}</p>`).join('')}</section>`)
        .join('')}</div>
      <p class="foot">${foot}</p>
      ${sendsRuns ? '<p class="foot">Testers\' build: each run you play (button presses, score, frame rate, device type) is sent to the developer to tune the game. Nothing that says who you are.</p>' : ''}</div>`;
  };
  p.root.addEventListener('click', e => {
    const a = actionOf(e);
    if (a === 'swap') {
      view = other();
      draw();
    }
    if (a === 'close') close();
    if (a === 'tutorial') close('tutorial');
  });
  draw();
}
