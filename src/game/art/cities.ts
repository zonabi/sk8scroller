import type { City } from '../../core/stage';
import { ATX_LOOK, atxFar, atxMid, atxNear, atxSky, atxWall } from './austin';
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
};

export const CITY_ART: Record<City, CityArt> = { nyc: NYC, atx: ATX };
/** A city's art; New York's for anything unknown (an endless course, a stage from a newer build). */
export const cityArt = (id: string | undefined | null): CityArt => (id && (CITY_ART as Record<string, CityArt>)[id]) || NYC;
