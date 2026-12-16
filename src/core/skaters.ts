export interface SkaterDef {
  id: string;
  name: string;
  blurb: string;
  /** Stat multipliers, 1 = baseline. */
  speed: number;
  air: number;
  balance: number;
  /** 0xRRGGBB. `hair` doubles as beanie/cap colour. `tag` is the colour of this skater's name tag on the menu and `tagLine` the darker line under its header (UI-09: looks only, the rules never read them). */
  colors: { skin: number; hair: number; top: number; pants: number; skate: number; wheel: number; tag: number; tagLine: number };
  look: { head: 'beanie' | 'mohawk' | 'puffs' | 'cap'; sleeves: 'long' | 'short'; legs: 'baggy' | 'shorts' };
}

/** Original characters. Add a skater by appending here; sprites are generated from `colors` + `look`. */
// prettier-ignore
export const SKATERS: SkaterDef[] = [
  { id: 'cruz', name: 'CRUZ', blurb: 'All-rounder', speed: 1.0, air: 1.0, balance: 1.0,
    colors: { skin: 0xc68642, hair: 0xff3d6e, top: 0xf5f5f5, pants: 0x3b4a8c, skate: 0x2b2d42, wheel: 0xffd23f, tag: 0xc2255c, tagLine: 0x8e1742 },
    look: { head: 'beanie', sleeves: 'short', legs: 'baggy' } },
  { id: 'rob', name: 'ROB', blurb: 'Fast, sketchy on rails', speed: 1.12, air: 0.97, balance: 0.85,
    colors: { skin: 0xf1c27d, hair: 0x3dff8f, top: 0x33333f, pants: 0x8a8fa3, skate: 0xffd23f, wheel: 0xf5f5f5, tag: 0x1c9a62, tagLine: 0x127045 },
    look: { head: 'mohawk', sleeves: 'long', legs: 'shorts' } },
  { id: 'maria', name: 'MARIA', blurb: 'Big air', speed: 0.97, air: 1.1, balance: 0.95,
    colors: { skin: 0x8d5524, hair: 0x2a1a3a, top: 0x00c2ee, pants: 0x7b2ff7, skate: 0xff3d6e, wheel: 0x3dff8f, tag: 0x7b2ff7, tagLine: 0x5a1fc0 },
    look: { head: 'puffs', sleeves: 'short', legs: 'baggy' } },
  { id: 'shea', name: 'SHEA', blurb: 'Locked-in grinds', speed: 0.95, air: 0.96, balance: 1.3,
    colors: { skin: 0xe0ac69, hair: 0xc2255c, top: 0xffb000, pants: 0x1f2a44, skate: 0xf5f5f5, wheel: 0xff7b00, tag: 0xe07a10, tagLine: 0xa8590a },
    look: { head: 'cap', sleeves: 'long', legs: 'baggy' } },
];
/** The crew's names until 2026-12-15 (0.29.0). Saves and recordings made before then carry these ids. */
const FORMER_IDS: Record<string, string> = { rio: 'cruz', dex: 'rob', nova: 'maria', tank: 'shea' };
/** A skater's id as it is today: an id from an older save or recording is carried over, anything else is returned as given. */
export const skaterIdNow = (id: string): string => FORMER_IDS[id] ?? id;
export const skaterById = (id: string): SkaterDef => SKATERS.find(s => s.id === skaterIdNow(id)) ?? SKATERS[0];
