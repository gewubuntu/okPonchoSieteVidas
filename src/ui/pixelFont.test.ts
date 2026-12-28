// GDD-ART-07: the pixel font's widths, wrapping and runs, its cover of every text on screen, and the layers a text is drawn in.
import { describe, expect, it } from 'vitest';
import { CHAIN_TEXT } from '../chain/text';
import { SETTINGS_MENU, TIPS, VOLUME } from '../config/tuning';
import { LEVELS } from '../levels';
import type { Language } from '../sim/settings';
import { BOSS_NAMES } from './bossBar';
import { balancedText, GLYPHS, inkRuns, LINE_HEIGHT, textLayers, textLines, textOrigin, textSize, textWidth, wrapText, type TextLayers } from './pixelFont';
import { languageValueX, layoutSettingsMenu, volumeBars } from './settingsMenu';
import { LANGUAGE_NAMES, TEXT } from './text';

const LANGUAGES: readonly Language[] = ['en', 'es', 'de'];
const tips = () => LEVELS.flatMap((l) => l.tips ?? []);
const tipForms = (lang: Language) => tips().flatMap((t) => Object.values<string>(t.text[lang]));

describe('GDD-ART-07 pixel font', () => {
  it('GDD-ART-07 text widths are the glyphs and 1 px between them', () => {
    const widths: [string, number][] = [
      ['Start', 27],
      ['Continue', 44],
      ['Quit to title', 61],
      ['12/50', 31],
      ['Siete Vidas', 58],
      ['Level clear!', 60],
      ['¡Nivel superado!', 81],
      ['.', 2],
      [' ', 3],
      ['', 0],
      ['ll', 5],
    ];
    for (const [text, width] of widths) expect(textWidth(text), JSON.stringify(text)).toBe(width);
  });

  it('GDD-ART-07 an unknown character is as wide as a space and draws nothing', () => {
    expect(textWidth('€')).toBe(3);
    expect(textWidth('€.')).toBe(6);
    expect(inkRuns(['€.'], 'left')).toEqual([
      { x: 4, y: 6, w: 2 },
      { x: 4, y: 7, w: 2 },
    ]);
  });

  it('GDD-ART-07 wrapping at the tips width breaks greedily at spaces', () => {
    expect(wrapText('Ofrendas sind Kontrollpunkte. Die erste Berührung gibt ein Leben zurück', 280)).toEqual([
      'Ofrendas sind Kontrollpunkte. Die erste Berührung',
      'gibt ein Leben zurück',
    ]);
    expect(wrapText('Ofrendas are checkpoints. The first touch gives back a life', 280)).toEqual(['Ofrendas are checkpoints. The first touch gives back', 'a life']);
  });

  it('GDD-ART-07 a text as wide as the width is one line and 1 px less wraps it', () => {
    expect(wrapText('ll ll', 15)).toEqual(['ll ll']);
    expect(wrapText('ll ll', 14)).toEqual(['ll', 'll']);
    expect(wrapText('ll ll', 13)).toEqual(['ll', 'll']);
  });

  it('GDD-ART-07 a newline always breaks', () => {
    expect(wrapText('ll\nll ll', 280)).toEqual(['ll', 'll ll']);
  });

  it('GDD-ART-07 a word wider than the width stays on a line of its own', () => {
    expect(wrapText('Kontrollpunkte', 5)).toEqual(['Kontrollpunkte']);
    expect(wrapText('ll Kontrollpunkte ll', 13)).toEqual(['ll', 'Kontrollpunkte', 'll']);
  });

  it('GDD-ART-07 a wrapped text breaks into even lines, no more of them than it needs', () => {
    expect(balancedText('Ofrendas are checkpoints. The first touch gives back a life', 280)).toEqual(['Ofrendas are checkpoints. The', 'first touch gives back a life']);
    expect(balancedText('ll ll', 15)).toEqual(['ll ll']);
    expect(balancedText('ll ll ll ll', 25)).toEqual(['ll ll', 'll ll']); // greedily three on the first line and one on the second
    expect(balancedText('ll Kontrollpunkte ll', 13)).toEqual(['ll', 'Kontrollpunkte', 'll']);
  });

  it('GDD-ART-07 a full stop is two runs on rows 6 and 7', () => {
    expect(inkRuns(['.'], 'left')).toEqual([
      { x: 0, y: 6, w: 2 },
      { x: 0, y: 7, w: 2 },
    ]);
    expect(inkRuns(['l'], 'left')).toEqual(Array.from({ length: 8 }, (_, y) => ({ x: 0, y, w: 2 })));
  });

  it('GDD-ART-07 a row with two strokes is two runs', () => {
    expect(inkRuns(['H'], 'left').filter((r) => r.y === 0)).toEqual([
      { x: 0, y: 0, w: 2 },
      { x: 4, y: 0, w: 2 },
    ]);
  });

  it('GDD-ART-07 lines are 12 px apart and a centred line starts at the floor of half the room left', () => {
    expect(LINE_HEIGHT).toBe(12);
    const centred = inkRuns(['l', 'll'], 'center');
    expect(centred.slice(0, 8)).toEqual(Array.from({ length: 8 }, (_, y) => ({ x: 1, y, w: 2 })));
    expect(centred.slice(8, 10)).toEqual([
      { x: 0, y: 12, w: 2 },
      { x: 0, y: 13, w: 2 },
    ]);
    const left = inkRuns(['l', 'll'], 'left');
    expect(left.slice(0, 8)).toEqual(Array.from({ length: 8 }, (_, y) => ({ x: 0, y, w: 2 })));
    expect(left.slice(8, 10)).toEqual(centred.slice(8, 10));
    // The second glyph of the second line, a glyph and a gap along.
    expect(left.filter((r) => r.y === 12)).toEqual([
      { x: 0, y: 12, w: 2 },
      { x: 3, y: 12, w: 2 },
    ]);
  });

  it('GDD-ART-07 an accent reaches a row above the capitals', () => {
    expect(Math.min(...inkRuns(['á'], 'left').map((r) => r.y))).toBe(-1);
    expect(Math.max(...inkRuns(['g'], 'left').map((r) => r.y))).toBe(9);
  });

  it('GDD-ART-07 every character of every text on screen has a glyph', () => {
    const texts = [
      ...LANGUAGES.flatMap((l) => [...Object.values(TEXT[l]), ...Object.values(CHAIN_TEXT[l]), ...tipForms(l), ...Object.values(BOSS_NAMES).map((k) => TEXT[l][k])]),
      ...Object.values(LANGUAGE_NAMES),
      'Siete Vidas',
      'Siete vidas gastadas',
      'Hilos',
      'Poncho',
      '0123456789/:<>',
      '0123456789abcdefx\u2026',
    ];
    expect(tips().length).toBeGreaterThan(0);
    const missing = [...new Set(texts.join(''))].filter((c) => c !== '\n' && GLYPHS[c] === undefined);
    expect(missing).toEqual([]);
  });

  it('GDD-UI-05 every tip in every language and device form takes at most 2 lines', () => {
    for (const lang of LANGUAGES) {
      for (const text of tipForms(lang)) expect(wrapText(text, TIPS.wrapPx).length, text).toBeLessThanOrEqual(2);
    }
  });

  it('GDD-ART-07 every menu row and Back text fits inside its plate', () => {
    for (const lang of LANGUAGES) {
      const t = TEXT[lang];
      for (const text of [t.resume, t.settings, t.map, t.play, t.replay, t.continue, t.start, t.tutorial, t.next, t.retryLevel, t.back]) {
        // A row plate is 160 px wide, less 8 at each end.
        expect(textWidth(text), text).toBeLessThanOrEqual(144);
      }
    }
  });

  it('GDD-ART-07 every settings label and each value it can show fits its row', () => {
    for (const lang of LANGUAGES) {
      const t = TEXT[lang];
      const values: Record<string, readonly string[]> = {
        language: [LANGUAGE_NAMES[lang]],
        buttonOpacity: [t.low, t.medium, t.high],
        layout: [t.standard, t.mirrored],
        movement: [t.buttons, t.stick],
        shake: [t.on, t.off],
      };
      const labels = { master: t.master, effects: t.effects, language: t.language, buttonOpacity: t.buttonOpacity, layout: t.layout, movement: t.movement, shake: t.shake };
      for (const row of layoutSettingsMenu(10)) {
        if (row.item === 'back') continue;
        const labelRight = row.x + SETTINGS_MENU.labelInset + textWidth(labels[row.item]);
        const arrowLeft = row.x + row.w - SETTINGS_MENU.arrowInset - textWidth('>') / 2;
        const bars = volumeBars(row, VOLUME.steps);
        const boxes = values[row.item]?.map((v) => ({ v, left: languageValueX(row) - textWidth(v) / 2, right: languageValueX(row) + textWidth(v) / 2 })) ?? [
          { v: 'bars', left: bars[0]!.x, right: bars.at(-1)!.x + bars.at(-1)!.w },
        ];
        for (const box of boxes) {
          expect(box.left - labelRight, `${lang} ${row.item} ${box.v} after the label`).toBeGreaterThanOrEqual(4);
          expect(arrowLeft - box.right, `${lang} ${row.item} ${box.v} before the arrow`).toBeGreaterThanOrEqual(4);
        }
      }
    }
  });

  it('GDD-ART-07 every glyph is a tight grid of ink and space within rows -1 to 9', () => {
    for (const [c, glyph] of Object.entries(GLYPHS)) {
      const width = glyph.rows[0]!.length;
      expect(glyph.rows.every((r) => r.length === width && /^[#.]+$/.test(r)), c).toBe(true);
      expect(glyph.top, c).toBeGreaterThanOrEqual(-1);
      expect(glyph.top + glyph.rows.length - 1, c).toBeLessThanOrEqual(9);
      if (c === ' ') continue;
      expect(glyph.rows.some((r) => r[0] === '#'), `${c} first column`).toBe(true);
      expect(glyph.rows.some((r) => r.at(-1) === '#'), `${c} last column`).toBe(true);
    }
  });

  it("GDD-ART-07 the settings' arrows are mirrored chevrons, 6 by 7, and the ellipsis three dots 8 wide", () => {
    const [less, more] = [GLYPHS['<']!, GLYPHS['>']!];
    expect([more.rows[0]!.length, more.rows.length]).toEqual([6, 7]);
    expect(less.rows).toEqual(more.rows.map((r) => Array.from(r, (_, i) => r[r.length - 1 - i]).join('')));
    expect([less.top, more.top]).toEqual([1, 1]);
    expect(GLYPHS['\u2026']).toEqual({ top: 6, rows: ['##.##.##', '##.##.##'] });
  });

  it('GDD-ART-07 a text takes its lines from its newlines, and wraps at a width in game px', () => {
    expect(textLines('ll\nll', undefined, 1)).toEqual(['ll', 'll']);
    expect(textLines('ll ll', 15, 1)).toEqual(['ll ll']);
    expect(textLines('ll ll', 15, 2)).toEqual(['ll', 'll']);
    expect(textLines('ll ll', 30, 2)).toEqual(['ll ll']);
  });

  it("GDD-ART-07 a text's size is its glyphs' box in game px", () => {
    expect(textSize(['.'], 1)).toEqual({ w: 2, h: 8 });
    expect(textSize(['l', 'll'], 1)).toEqual({ w: 5, h: 20 });
    expect(textSize(['ll', 'l'], 2)).toEqual({ w: 10, h: 40 });
  });
});

/** The pixels a layer covers, as 'x,y'. */
const covered = (t: TextLayers, part: 'outline' | 'shadow' | 'fill') =>
  new Set(t.layers.filter((l) => l.part === part).flatMap((l) => l.rects.flatMap((r) => Array.from({ length: r.w * r.h }, (_, i) => `${r.x + (i % r.w)},${r.y + Math.floor(i / r.w)}`))));
/** Every pixel of the box with its top left at (x, y). */
const box = (x: number, y: number, w: number, h: number) => new Set(Array.from({ length: w * h }, (_, i) => `${x + (i % w)},${y + Math.floor(i / w)}`));

describe('GDD-ART-07 text layers', () => {
  it('GDD-ART-07 a text is cream in an ink outline 1 game px thick', () => {
    const t = textLayers(['.'], {});
    expect(t.box).toEqual({ w: 4, h: 16 });
    expect(t.layers.map((l) => [l.part, l.color])).toEqual([
      ['outline', '#070509'],
      ['fill', '#F1F3E3'],
    ]);
    expect(covered(t, 'fill')).toEqual(box(0, 12, 4, 4));
    expect(covered(t, 'outline')).toEqual(box(-2, 10, 8, 8));
  });

  it('GDD-ART-07 a shadow lies 1 game px lower, between the outline and the text, with the outline round it too', () => {
    const t = textLayers(['.'], { shadow: '#823241' });
    expect(t.layers.map((l) => [l.part, l.color])).toEqual([
      ['outline', '#070509'],
      ['shadow', '#823241'],
      ['fill', '#F1F3E3'],
    ]);
    expect(covered(t, 'fill')).toEqual(box(0, 12, 4, 4));
    expect(covered(t, 'shadow')).toEqual(box(0, 14, 4, 4));
    expect(covered(t, 'outline')).toEqual(box(-2, 10, 8, 10));
  });

  it('GDD-ART-07 with no outline there are no outline rects', () => {
    const t = textLayers(['.'], { outline: null, color: '#F9D24C' });
    expect(t.layers.map((l) => [l.part, l.color])).toEqual([['fill', '#F9D24C']]);
    expect(textLayers(['.'], { outline: null, shadow: '#823241' }).layers.map((l) => l.part)).toEqual(['shadow', 'fill']);
    expect(textLayers(['.'], { outline: '#2D1E39' }).layers[0]!.color).toBe('#2D1E39');
  });

  it('GDD-ART-07 at size 2 the text is twice as large and its outline 3 drawing px', () => {
    const t = textLayers(['.'], { size: 2, shadow: '#823241' });
    expect(t.box).toEqual({ w: 8, h: 32 });
    expect(covered(t, 'fill')).toEqual(box(0, 24, 8, 8));
    expect(covered(t, 'shadow')).toEqual(box(0, 26, 8, 8));
    expect(covered(t, 'outline')).toEqual(box(-3, 21, 14, 16));
  });

  it('GDD-ART-07 the texture holds the accents above, the descenders below and the outline and shadow', () => {
    for (const size of [1, 2] as const) {
      for (const look of [{ size }, { size, shadow: '#823241' }, { size, outline: null }]) {
        const t = textLayers(['ñg', 'll'], look);
        const rects = t.layers.flatMap((l) => l.rects);
        // The texture is as tight as the ink: the accent touches its top, the glyphs its sides.
        expect(Math.min(...rects.map((r) => r.y)) + t.pad.top, `top ${JSON.stringify(look)}`).toBe(0);
        expect(Math.min(...rects.map((r) => r.x)) + t.pad.left, `left ${JSON.stringify(look)}`).toBe(0);
        expect(Math.max(...rects.map((r) => r.x + r.w)) + t.pad.left, `right ${JSON.stringify(look)}`).toBe(t.width);
        // The bottom is checked on one line with a descender.
        const one = textLayers(['g'], look);
        const bottom = Math.max(...one.layers.flatMap((l) => l.rects).map((r) => r.y + r.h));
        expect(bottom + one.pad.top, `bottom ${JSON.stringify(look)}`).toBe(one.height);
      }
    }
  });

  it('GDD-ART-07 the second line is 12 font px down and a centred line is centred', () => {
    const t = textLayers(['l', 'll'], { align: 'center', outline: null });
    expect(t.box).toEqual({ w: 10, h: 40 });
    expect(covered(t, 'fill').has('2,0')).toBe(true);
    expect(covered(t, 'fill').has('0,0')).toBe(false);
    expect(covered(t, 'fill').has('0,24')).toBe(true);
    expect(covered(textLayers(['l', 'll'], { outline: null }), 'fill').has('0,0')).toBe(true);
  });

  it('GDD-ART-07 an empty text still has a texture', () => {
    const t = textLayers([''], { outline: null });
    expect(t.width).toBe(1);
    expect(t.height).toBeGreaterThan(0);
  });

  it("GDD-ART-07 the origin is taken on the glyphs' box, on whole texture px", () => {
    const t = textLayers(['.'], {});
    // The middle of the capitals, past the outline.
    expect(textOrigin(t, 0.5, 0.5)).toEqual({ x: t.pad.left + 2, y: t.pad.top + 8 });
    expect(textOrigin(t, 0, 0)).toEqual({ x: t.pad.left, y: t.pad.top });
    expect(textOrigin(t, 1, 1)).toEqual({ x: t.pad.left + 4, y: t.pad.top + 16 });
    // 0.3 of 4 is 1.2 and 0.3 of 16 is 4.8.
    expect(textOrigin(t, 0.3, 0.3)).toEqual({ x: t.pad.left + 1, y: t.pad.top + 5 });
  });
});
