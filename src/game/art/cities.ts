import type { City } from '../../core/stage';
import { ATX_LOOK, atxFar, atxMid, atxNear, atxSky, atxWall } from './austin';
import { BCN_LOOK, bcnFar, bcnMid, bcnNear, bcnSky, bcnWall } from './barcelona';
import { timeSky, grader, type DayTime, type Grade, type SkyAt } from './daytime';
import type { Pix } from './pixel';
import { NYC_LOOK, backstreet, sky, skyline, wall, type CityLook, type WallSeg } from './world';

/**
 * T-18: a city's art, as data. The game's layers and their sizes are the same in every city (`backdrop.ts`); a city supplies
 * the painters for them and the paints for what stands on its street (`look`). Adding a city = one more entry here and its
 * painters in a file of their own (`austin.ts` is the model). Nothing else in the game names a city.
 */
export interface CityArt {
  id: City;
  /** As lettered on the menu and the results. */
  name: string;
  /** Suffix of this city's texture keys ('' for New York, whose keys are the ones the game always had). */
  sfx: string;
  /** The sky's colour at the horizon: what shows under the sky picture on a screen taller than it. */
  horizon: number;
  /** The stage title card (game/card.ts): its sky from top to bottom, and the fade and block shadow of the stage's name. The map's pin for the city on the menu takes its colour from the same sky. */
  card: { sky: [number, number, number]; title: [number, number]; block: number };
  sky(w: number, h: number, below: number): Pix;
  far(w: number, h: number, below: number): Pix;
  mid(w: number, h: number, below: number): Pix;
  near(w: number, h: number, roofs: number): Pix;
  wall(w: number, h: number): { pix: Pix; segs: WallSeg[] };
  /** Spray-painted pieces on the wall: the words, and how far the finished wall is knocked back so the play layer pops ([colour, at the top, more at the foot]). */
  tags: { words: string[]; every: number; knock: [number, number, number] };
  look: CityLook;
  /**
   * T-40: the city at its other hours. Every city is painted at dusk; `hours` says how that art is re-lit for the day and
   * the night, and what sky hangs over each (art/daytime.ts). A new city supplies the same two entries.
   */
  hours: Record<'day' | 'night', { grade: Grade; sky: SkyAt }>;
  /** Set on a city at an hour other than dusk (`cityArt(id, time)`): which hour, and the re-lighting everything painted for it goes through. */
  time?: DayTime;
  relight?: (c: number) => number;
  /** The same for the skylines and the block behind the street, where a warm bright pixel is a lit window. */
  relightFar?: (c: number) => number;
}

const NYC: CityArt = {
  id: 'nyc',
  name: 'NEW YORK',
  sfx: '',
  horizon: 0xffd98a,
  card: { sky: [0x26134c, 0x54206e, 0xa82c6c], title: [0xffd23f, 0xff3d6e], block: 0x00d9ff },
  sky,
  far: (w, h, below) => skyline(w, h, 11, false, below),
  mid: (w, h, below) => skyline(w, h, 29, true, below),
  near: (w, h, roofs) => backstreet(w, h, roofs, 47),
  wall,
  tags: {
    words: ['SOUL', 'GRIND', 'ROLL', 'FLOW', 'BLADE', 'MAKIO', 'SK8', 'ROYALE', 'STEEZ', 'LOCK IN'],
    every: 1,
    knock: [0x1e1238, 0.3, 0.12],
  },
  look: NYC_LOOK,
  // New York is painted dark (it was the game's night city before it had hours): its day needs the most light put back
  hours: {
    day: {
      grade: { desat: 0.4, gain: [1.42, 1.44, 1.3], lift: [44, 46, 52], lights: 'glass' },
      sky: {
        stops: [
          [0, 0x2f7fd8],
          [0.45, 0x74b8f0],
          [0.75, 0xbfe2fb],
          [1, 0xe8f5ff],
        ],
        clouds: 6,
        sun: [0.8, 0.16, 11, 0xfff8d8],
        horizon: 0xe8f5ff,
        card: [0x2f7fd8, 0x74b8f0, 0xbfe2fb],
      },
    },
    night: {
      grade: { desat: 0.1, gain: [0.6, 0.62, 0.82], lift: [2, 3, 14], lights: 'keep' },
      sky: {
        stops: [
          [0, 0x04030c],
          [0.4, 0x0c0a24],
          [0.75, 0x1a1440],
          [1, 0x2c1e58],
        ],
        stars: 170,
        moon: [0.78, 0.17, 12],
        horizon: 0x2c1e58,
        card: [0x04030c, 0x14103a, 0x2c1e58],
      },
    },
  },
};
const ATX: CityArt = {
  id: 'atx',
  name: 'AUSTIN',
  sfx: '-atx',
  horizon: 0xffe08a,
  card: { sky: [0x6a3486, 0xf0705a, 0xffc260], title: [0xf5f5f5, 0xffd23f], block: 0xc2255c },
  sky: atxSky,
  far: atxFar,
  mid: atxMid,
  near: (w, h, roofs) => atxNear(w, h, roofs, 53),
  wall: atxWall,
  tags: { words: ['HOWDY', 'FLOW', 'ROLL ON', 'SOUL', "Y'ALL", 'BLADE'], every: 2, knock: [0x6a3458, 0.13, 0.1] },
  look: ATX_LOOK,
  // Austin is painted bright and warm: its day only loses dusk's orange, its night loses most of the light
  hours: {
    day: {
      grade: { desat: 0.22, gain: [1.0, 1.06, 1.2], lift: [8, 12, 22], lights: 'glass' },
      sky: {
        stops: [
          [0, 0x2a84dc],
          [0.4, 0x6cb8f2],
          [0.7, 0xb4def8],
          [1, 0xe6f4ff],
        ],
        clouds: 5,
        sun: [0.72, 0.14, 13, 0xfffbe0],
        horizon: 0xe6f4ff,
        card: [0x2a84dc, 0x6cb8f2, 0xb4def8],
      },
    },
    night: {
      grade: { desat: 0.15, gain: [0.4, 0.43, 0.62], lift: [6, 8, 30], lights: 'keep' },
      sky: {
        stops: [
          [0, 0x05051a],
          [0.35, 0x10103c],
          [0.7, 0x221a54],
          [1, 0x3a2a66],
        ],
        stars: 210,
        moon: [0.3, 0.14, 13],
        horizon: 0x3a2a66,
        card: [0x05051a, 0x181444, 0x3a2a66],
      },
    },
  },
};

const BCN: CityArt = {
  id: 'bcn',
  name: 'BARCELONA',
  sfx: '-bcn',
  horizon: 0xffe0b0,
  card: { sky: [0x5a3f92, 0xf0806e, 0xffc890], title: [0xffd23f, 0xe63946], block: 0x1c4a9a },
  sky: bcnSky,
  far: bcnFar,
  mid: bcnMid,
  near: (w, h, roofs) => bcnNear(w, h, roofs, 59),
  wall: bcnWall,
  // plain capitals only: the spray fonts have no cedilla
  tags: { words: ['VINGA', 'HOLA', 'ROLL', 'PLACA', 'SOUL', 'BCN', 'GRIND'], every: 1, knock: [0x7a4a72, 0.12, 0.1] },
  look: BCN_LOOK,
  // Barcelona is painted warm and bright, like Austin: its day loses dusk's rose for a Mediterranean blue, its night keeps the arches lit
  hours: {
    day: {
      grade: { desat: 0.18, gain: [1.08, 1.1, 1.18], lift: [10, 14, 22], lights: 'glass' },
      sky: {
        stops: [
          [0, 0x1c78e0],
          [0.4, 0x4eaef4],
          [0.72, 0x9ed8fc],
          [1, 0xfff0dc],
        ],
        clouds: 3,
        sun: [0.24, 0.15, 13, 0xfffbe0],
        horizon: 0xfff0dc,
        card: [0x1c78e0, 0x6ebcf6, 0xffd8b0],
      },
    },
    night: {
      grade: { desat: 0.15, gain: [0.42, 0.45, 0.66], lift: [6, 8, 32], lights: 'keep' },
      sky: {
        stops: [
          [0, 0x040618],
          [0.35, 0x0c1240],
          [0.7, 0x1c2060],
          [1, 0x3a2c6e],
        ],
        stars: 240,
        moon: [0.7, 0.15, 12],
        horizon: 0x3a2c6e,
        card: [0x040618, 0x141a50, 0x3a2c6e],
      },
    },
  },
};

export const CITY_ART: Record<City, CityArt> = { nyc: NYC, atx: ATX, bcn: BCN };
/** A city's art; New York's for anything unknown (an endless course, a stage from a newer build). */
const AT_HOUR = new Map<string, CityArt>();
export function cityArt(id: string | undefined | null, time?: string | null): CityArt {
  const base = (id && (CITY_ART as Record<string, CityArt>)[id]) || NYC;
  if (time !== 'day' && time !== 'night') return base; // dusk, or a course with no hour of its own: the city as painted
  const key = `${base.id}-${time}`;
  let art = AT_HOUR.get(key);
  if (!art) {
    const h = base.hours[time],
      relight = grader(h.grade, 'keep');
    art = {
      ...base,
      sfx: `${base.sfx}-${time}`,
      time,
      relight,
      relightFar: grader(h.grade),
      horizon: h.sky.horizon,
      card: { ...base.card, sky: h.sky.card },
      sky: (w, hh, below) => timeSky(h.sky, w, hh, below, base.id.length * 13 + (time === 'day' ? 1 : 2)),
    };
    AT_HOUR.set(key, art);
  }
  return art;
}
