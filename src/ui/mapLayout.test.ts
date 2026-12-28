import { describe, expect, it } from 'vitest';
import { BASE_HEIGHT, BASE_WIDTH, TOUCH, WORLD_MAP } from '../config/tuning';
import { LEVELS } from '../levels';
import type { Language } from '../sim/settings';
import { layoutStops, mapTapAt, pennantX, plateTapBox } from './mapLayout';
import { textWidth } from './pixelFont';
import { TEXT } from './text';

const WORLDS = WORLD_MAP.worlds.map((_, i) => i);
/** CSS px per game px on the smallest phone the playtests use (390 tall) and on a small desktop window. */
const PHONE = 390 / 270;

describe('GDD-UI-07 the places on the map', () => {
  it('GDD-UI-07 the stops stand in a row from margin to margin, none over another', () => {
    for (const w of WORLDS) {
      const row = layoutStops(w);
      const { margin } = WORLD_MAP.worlds[w]!;
      expect(row[0]!.x).toBe(margin);
      expect(Math.abs(row.at(-1)!.x + row.at(-1)!.w - (BASE_WIDTH - margin))).toBeLessThanOrEqual(1);
      for (let i = 1; i < row.length; i++) expect(row[i]!.x - (row[i - 1]!.x + row[i - 1]!.w), row[i]!.id).toBeGreaterThan(2 * WORLD_MAP.stop.tapSide);
      for (const s of row) expect(s.stand > s.x && s.stand < s.x + s.w, s.id).toBe(true);
    }
  });

  it('GDD-UI-07 a tap on a stop, over it, on its medal or just beside it, names it, and one between two stops nothing', () => {
    for (const w of WORLDS)
      for (const s of layoutStops(w)) {
        for (const [x, y] of [[s.x, s.top], [s.stand, s.top - 40], [s.x + s.w / 2, s.top + 40], [s.x - 5, s.top + 5], [s.x + s.w + 5, s.top + 5]] as const) expect(mapTapAt(w, x, y, PHONE), `${s.id} ${x},${y}`).toEqual({ stop: s.id });
        expect(mapTapAt(w, s.x + s.w + 8, s.top, PHONE)).not.toEqual({ stop: s.id });
        expect(mapTapAt(w, s.stand, s.top - 47, PHONE)).not.toEqual({ stop: s.id });
      }
  });

  it('GDD-UI-07 the pennants are centred, and a tap from the top edge to under one names its world', () => {
    expect(pennantX(0) + pennantX(6) + WORLD_MAP.pennant.w).toBe(BASE_WIDTH);
    for (let i = 0; i < 7; i++) {
      expect(mapTapAt(0, pennantX(i) + 15, 0, PHONE)).toEqual({ world: i });
      expect(mapTapAt(0, pennantX(i) + 15, 43, PHONE)).toEqual({ world: i });
      expect(mapTapAt(0, pennantX(i) + 15, 44, PHONE)).not.toEqual({ world: i });
    }
    expect(mapTapAt(0, pennantX(0) - 4, 20, PHONE)).toBeNull();
  });

  it('GDD-UI-07, GDD-CTL-03 Back and Play are at least 48 CSS px tall to a tap, on the screen and under the band', () => {
    for (const scale of [PHONE, 1, 1.2, 720 / 270])
      for (const [plate, event] of [[WORLD_MAP.back, 'back'], [WORLD_MAP.play, 'play']] as const) {
        const box = plateTapBox(plate, scale);
        expect(box.h * scale).toBeGreaterThanOrEqual(TOUCH.minCssPx);
        expect(box.y).toBeGreaterThan(WORLD_MAP.stageBottom);
        expect(box.y + box.h).toBeLessThanOrEqual(BASE_HEIGHT + 0.5 * box.h);
        expect(mapTapAt(0, box.x, box.y, scale)).toBe(event);
        expect(mapTapAt(0, box.x + box.w - 1, box.y + box.h - 1, scale)).toBe(event);
        expect(mapTapAt(0, box.x - 1, box.y, scale)).toBeNull();
      }
    // Between them, on the texts, a tap is on nothing.
    expect(mapTapAt(0, 200, 240, PHONE)).toBeNull();
    expect(mapTapAt(0, 200, WORLD_MAP.stageBottom, PHONE)).toBeNull();
  });

  it('GDD-UI-07 the panel texts at their widest end left of the Play plate, in every language', () => {
    const { left, icon, gap } = WORLD_MAP.text;
    const room = WORLD_MAP.play.x - left - 4;
    for (const lang of ['en', 'es', 'de'] as readonly Language[]) {
      const t = TEXT[lang];
      const longest = Math.max(...[t.bronze, t.silver, t.gold].map((m) => textWidth(m)));
      const line = icon + textWidth('50/50') + gap + icon + 4 + textWidth('59:59') + gap + longest;
      expect(line, lang).toBeLessThanOrEqual(room);
      for (const l of LEVELS.filter((e) => !e.test)) {
        const name = l.id === '0-1' ? `0-1  ${t.tutorial}` : l.name === undefined ? `${t.level} ${l.id}` : `${l.id}  ${l.name}`;
        expect(textWidth(name), name).toBeLessThanOrEqual(room);
      }
      for (const [text, w] of [[t.back, WORLD_MAP.back.w], [t.play, WORLD_MAP.play.w], [t.replay, WORLD_MAP.play.w]] as const) expect(textWidth(text), text).toBeLessThanOrEqual(w - 16);
    }
  });
});
