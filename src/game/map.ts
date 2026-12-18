import type Phaser from 'phaser';
import { PAL } from './view';

/**
 * The world map on the skater's screen (0.29.0): a simple map to pick a city on. Looks only — which cities have stages
 * comes from `core/stage.ts`; this file knows where to put a pin and how the continents are drawn.
 *
 * The outlines are a few dozen points each, by longitude and latitude: a sticker of a map, not an atlas.
 */
// prettier-ignore
const LAND: readonly (readonly [number, number])[][] = [
  // North and Central America
  [[-165,62],[-150,70],[-125,70],[-95,72],[-80,62],[-62,58],[-55,50],[-66,44],[-75,36],[-81,30],[-80,25],[-84,29],[-90,29],[-97,26],[-97,20],[-90,18],[-87,15],[-83,9],[-79,8],[-85,12],[-95,16],[-105,20],[-110,24],[-114,30],[-118,34],[-124,40],[-124,48],[-135,58],[-150,60],[-160,56]],
  // Greenland
  [[-52,61],[-42,60],[-22,70],[-20,80],[-45,82],[-66,78],[-55,70]],
  // South America
  [[-79,8],[-72,12],[-62,10],[-52,4],[-50,0],[-36,-6],[-39,-14],[-42,-22],[-48,-27],[-54,-34],[-62,-40],[-66,-46],[-70,-53],[-74,-50],[-72,-40],[-71,-30],[-70,-18],[-76,-13],[-81,-5],[-80,1]],
  // Europe and Asia
  [[-9,37],[-9,43],[-2,44],[-4,48],[3,51],[8,55],[6,60],[13,66],[25,71],[40,67],[60,69],[80,73],[105,77],[140,73],[170,69],[178,65],[160,60],[155,52],[142,54],[135,44],[128,38],[122,31],[120,24],[110,20],[107,12],[103,2],[99,8],[96,16],[90,22],[80,13],[77,8],[72,20],[66,25],[57,25],[52,16],[44,13],[39,21],[35,29],[36,36],[28,37],[23,38],[19,41],[13,45],[16,39],[12,38],[9,44],[3,43],[0,39],[-5,36]],
  // Great Britain
  [[-5,50],[1,51],[0,54],[-3,58],[-6,56]],
  // Africa
  [[-16,14],[-17,21],[-10,29],[-6,35],[10,37],[20,32],[31,31],[35,25],[43,12],[51,11],[42,-2],[40,-12],[35,-22],[32,-28],[26,-34],[19,-34],[15,-26],[12,-16],[13,-6],[9,3],[4,6],[-5,5],[-11,7]],
  // Japan
  [[130,32],[136,34],[141,37],[142,43],[140,41],[136,37]],
  // Australia
  [[114,-22],[122,-17],[131,-12],[137,-16],[142,-11],[146,-19],[153,-26],[150,-37],[144,-38],[137,-34],[130,-32],[116,-34]],
  // New Zealand
  [[173,-35],[178,-38],[174,-41],[171,-45],[167,-46],[171,-41]],
];
/** The window onto the world: west and east edges (longitude), north and south (latitude). Antarctica and the far north are left off. */
const W0 = -190,
  W1 = 182,
  N = 80,
  S = -55;
/** Longitude and latitude → a spot on a map w × h, measured from its top left corner. */
export const mapSpot = (lon: number, lat: number, w: number, h: number): [number, number] => [
  ((lon - W0) / (W1 - W0)) * w,
  ((N - lat) / (N - S)) * h,
];

export interface Place {
  /** a city id from core/stage.ts, or a name of our own for a city with no stages yet */ id: string;
  /** used for a city with no stages yet; the others take their name from their art (art/cities.ts) */ name: string;
  lon: number;
  lat: number;
  /** where its name goes: left or right of the pin, or above it */ side: 'l' | 'r' | 'u';
  /** its name moved down by this share of the map's height (a name that would otherwise sit on something) */ drop?: number;
}
/**
 * Where each city is, in the order the tour visits them. Barcelona has its stages since T-41; Mexico City and Sydney are
 * planned in docs/CITIES.md and are on the map as "soon" until `core/stage.ts` has stages for them. Mexico City sits a little south of where it is,
 * so its dot is clear of Austin's pin.
 */
// prettier-ignore
export const PLACES: readonly Place[] = [
  { id: 'nyc', name: 'NEW YORK',    lon: -74,   lat: 40.7,  side: 'u' },
  { id: 'atx', name: 'AUSTIN',      lon: -97.7, lat: 30.3,  side: 'l' },
  { id: 'mex', name: 'MEXICO CITY', lon: -99.1, lat: 14,    side: 'l', drop: 0.05 },
  { id: 'bcn', name: 'BARCELONA',   lon: 2.2,   lat: 41.4,  side: 'r', drop: -0.06 },
  { id: 'syd', name: 'SYDNEY',      lon: 151.2, lat: -33.9, side: 'l', drop: 0.08 },
];

/** Paint the map's paper, sea lines and land into `g`, whose origin is the map's top left corner. */
export function paintWorld(g: Phaser.GameObjects.Graphics, w: number, h: number): void {
  g.fillStyle(PAL.ink, 0.45).fillRoundedRect(3, 4, w, h, 6);
  g.fillStyle(0xbfe6ee, 1).fillRoundedRect(0, 0, w, h, 6);
  // a few lines of latitude and longitude, faint, so the sea is not a flat field
  g.lineStyle(1, 0xffffff, 0.55);
  for (let lat = 60; lat >= -40; lat -= 20) {
    const y = mapSpot(0, lat, w, h)[1];
    g.lineBetween(4, y, w - 4, y);
  }
  for (let lon = -140; lon <= 160; lon += 30) {
    const x = mapSpot(lon, 0, w, h)[0];
    g.lineBetween(x, 4, x, h - 4);
  }
  const trace = (shape: readonly (readonly [number, number])[], dx: number, dy: number): void => {
    g.beginPath();
    shape.forEach(([lon, lat], i) => {
      const [x, y] = mapSpot(lon, lat, w, h);
      if (i) g.lineTo(x + dx, y + dy);
      else g.moveTo(x + dx, y + dy);
    });
    g.closePath();
  };
  for (const shape of LAND) {
    // a block shadow under the land, then the land, then its ink line: the same three layers as the lettering
    trace(shape, 1.5, 2);
    g.fillStyle(0x6fb3c4, 1).fillPath();
    trace(shape, 0, 0);
    g.fillStyle(PAL.paper, 1).fillPath();
    g.lineStyle(1.25, PAL.ink, 1).strokePath();
  }
  g.lineStyle(1.5, PAL.ink, 1).strokeRoundedRect(0, 0, w, h, 6);
}
/** A strip of masking tape across a corner or an edge, as on the menu's other stickers. */
export function tape(g: Phaser.GameObjects.Graphics, x: number, y: number, len: number, angle: number): void {
  const c = Math.cos((angle * Math.PI) / 180),
    s = Math.sin((angle * Math.PI) / 180),
    hw = len / 2,
    hh = 5;
  const p = (dx: number, dy: number): [number, number] => [x + dx * c - dy * s, y + dx * s + dy * c];
  g.fillStyle(0xf6e7a1, 0.92).beginPath();
  g.moveTo(...p(-hw, -hh));
  g.lineTo(...p(hw, -hh));
  g.lineTo(...p(hw, hh));
  g.lineTo(...p(-hw, hh));
  g.closePath();
  g.fillPath();
}
