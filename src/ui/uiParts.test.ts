import { describe, expect, it } from 'vitest';
import { bottomUnder, panelBox, plateAt, promptBox } from './uiParts';
import { textLines, textSize } from './pixelFont';
import { TEXT } from './text';
import { layoutPauseMenu, layoutResultsMenu } from './pauseMenu';
import { BASE_HEIGHT, UI_ART, UI_PANEL } from '../config/tuning';

describe('GDD-ART-07 panels and row plates', () => {
  it('GDD-ART-07 a panel is centred, from its top to the bottom given', () => {
    expect(panelBox({ w: 200, top: 85 }, 241)).toEqual({ x: 140, y: 85, w: 200, h: 156 });
    expect(panelBox({ w: 248, top: 36 }, 246, -20)).toEqual({ x: 96, y: 36, w: 248, h: 210 });
  });

  it('GDD-ART-07 the lower band starts right under the last row', () => {
    expect(bottomUnder([{ y: 136, h: 28 }, { y: 164, h: 28 }, { y: 192, h: 28 }])).toBe(241); // 220 + 14 + 7
    expect(bottomUnder([{ y: 192, h: 28 }, { y: 136, h: 28 }])).toBe(241);
  });

  it('GDD-ART-07 the upright pause panel ends under its prompt, on the screen, in every language', () => {
    const { top, wrap, gap } = UI_PANEL.pause.prompt;
    const lines = Object.entries(TEXT).map(([language, t]) => {
      const wrapped = textLines(t.sideways, wrap, 2);
      const { w, h } = textSize(wrapped, 2);
      expect(w, language).toBeLessThanOrEqual(wrap);
      const bottom = bottomUnder([promptBox(h)]);
      expect(bottom - UI_PANEL.band - UI_PANEL.fringe - (top + h), language).toBe(gap);
      expect(bottom, language).toBeLessThanOrEqual(BASE_HEIGHT);
      return [language, wrapped.length];
    });
    expect(Object.fromEntries(lines)).toEqual({ en: 2, es: 3, de: 2 });
  });

  it('GDD-ART-07 a plate is centred in its row', () => {
    expect(plateAt({ x: 160, y: 136, w: 160, h: 28 })).toEqual({ x: 160, y: 138 });
    expect(plateAt({ x: 160, y: 136, w: 160, h: 34 })).toEqual({ x: 160, y: 141 });
  });

  it('GDD-ART-07 the pause and level clear panels end on the screen, on a desktop and on landscape phones 390 and 360 px tall', () => {
    for (const height of [720, 390, 360]) {
      expect(bottomUnder(layoutPauseMenu(height / 270)), `pause ${height}`).toBeLessThanOrEqual(270);
      expect(bottomUnder(layoutResultsMenu(height / 270)), `clear ${height}`).toBeLessThanOrEqual(270);
    }
  });

  it('GDD-ART-07 the plates and the bands are as tall as their drawings (2 drawing px a game px)', () => {
    expect(UI_ART.row.h).toBe(UI_PANEL.plate * 2);
    expect(UI_ART['row-wide'].h).toBe(UI_PANEL.plate * 2);
    expect(UI_ART['band-top'].h).toBe((UI_PANEL.band + UI_PANEL.fringe) * 2);
    expect(UI_ART['band-bottom'].h).toBe((UI_PANEL.band + UI_PANEL.fringe) * 2);
    expect(UI_ART['band-bottom-plain'].h).toBe(UI_PANEL.band * 2);
  });
});
