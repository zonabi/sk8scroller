import { describe, expect, it } from 'vitest';
import { STAGES, stagesOf, CITIES } from '../src/core/stage';
import { CITY_ART, cityArt } from '../src/game/art/cities';
import { gradePix, grader, timeSky } from '../src/game/art/daytime';
import { Pix } from '../src/game/art/pixel';

describe('time of day (T-40)', () => {
  it("every city's three stages run day, dusk, night", () => {
    for (const c of CITIES) expect(stagesOf(c.id).map(s => s.time)).toEqual(['day', 'dusk', 'night']);
    expect(STAGES.every(s => s.time)).toBe(true);
  });

  it('dusk is the city as painted; day and night are the same city under their own keys, sky and light', () => {
    for (const id of Object.keys(CITY_ART) as (keyof typeof CITY_ART)[]) {
      const base = CITY_ART[id];
      expect(cityArt(id)).toBe(base);
      expect(cityArt(id, 'dusk')).toBe(base);
      expect(cityArt(id, 'noon')).toBe(base); // an hour nobody painted: the city as it is
      for (const t of ['day', 'night'] as const) {
        const art = cityArt(id, t);
        expect(art).toBe(cityArt(id, t)); // made once
        expect([art.id, art.name, art.time, art.sfx]).toEqual([base.id, base.name, t, `${base.sfx}-${t}`]);
        expect(art.look).toBe(base.look);
        expect(art.relight && art.relightFar).toBeTruthy();
        const sky = art.sky(64, 40, 8);
        expect([sky.w, sky.h]).toEqual([64, 48]);
        expect(sky.d.every(c => c >= 0)).toBe(true);
      }
      // night is darker than dusk is darker than day, for the same brick
      const brick = 0x6b3850,
        lum = (c: number) => 0.3 * (c >> 16) + 0.59 * ((c >> 8) & 255) + 0.11 * (c & 255);
      expect(lum(cityArt(id, 'night').relight!(brick))).toBeLessThan(lum(brick));
      expect(lum(cityArt(id, 'day').relight!(brick))).toBeGreaterThan(lum(brick));
    }
  });

  it('a lit window stays lit at night, turns to glass by day in the backdrop, and lane paint is never glass', () => {
    const lamp = 0xffd98a,
      g = { desat: 0.2, gain: [0.5, 0.5, 0.7] as [number, number, number], lift: [0, 0, 10] as [number, number, number] };
    expect(grader({ ...g, lights: 'keep' })(lamp)).toBe(lamp);
    expect(grader({ ...g, lights: 'glass' })(lamp)).not.toBe(lamp);
    expect(grader({ ...g, lights: 'glass' }, 'keep')(lamp)).toBe(lamp);
    const p = new Pix(2, 1);
    p.set(0, 0, 0x808080);
    gradePix(p, grader({ ...g, lights: 'keep' }));
    expect(p.get(0, 0)).toBe(0x404064);
    expect(p.get(1, 0)).toBe(-1); // see-through stays see-through
    expect(timeSky({ stops: [[0, 0], [1, 0xffffff]], horizon: 0, card: [0, 0, 0] }, 8, 8).get(0, 0)).toBe(0); // prettier-ignore
  });
});
