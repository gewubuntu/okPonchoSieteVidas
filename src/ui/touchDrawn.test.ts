import { describe, expect, it } from 'vitest';
import { SETTINGS_ROWS, type SettingsRow } from '../sim/settings';
import { isDrawn, touchDrawn, type TouchDrawn } from './touchDrawn';
import type { TouchButtonId } from './touchLayout';

// GDD-CTL-03 "In the menus": the title closed and no pause, then each menu over them.
const T = { shown: false, settings: null, portrait: false };
const P = { paused: false, settings: null, portrait: false };

/** GDD-CTL-03 "Preview": the rows that change the buttons, Button opacity, Layout and Movement, preview them; the others do not. */
const PREVIEWS: Record<SettingsRow, TouchDrawn['controls']> = {
  master: 'none',
  effects: 'none',
  language: 'none',
  buttonOpacity: 'preview',
  layout: 'preview',
  movement: 'preview',
  shake: 'none',
  back: 'none',
};

describe('GDD-CTL-03 in the menus: touchDrawn', () => {
  it('in play every button is drawn live', () => {
    expect(touchDrawn(T, P, false)).toEqual({ pause: true, controls: 'live' });
  });

  it('paused, the pause button alone', () => {
    expect(touchDrawn(T, { ...P, paused: true }, false)).toEqual({ pause: true, controls: 'none' });
  });

  it.each(SETTINGS_ROWS)('paused on the settings row %s', (row) => {
    expect(touchDrawn(T, { paused: true, settings: row, portrait: false }, false)).toEqual({ pause: true, controls: PREVIEWS[row] });
  });

  it('an upright phone shows no preview', () => {
    expect(touchDrawn(T, { paused: true, settings: 'layout', portrait: true }, false)).toEqual({ pause: true, controls: 'none' });
  });

  it('the results menu leaves the pause button alone', () => {
    expect(touchDrawn(T, P, true)).toEqual({ pause: true, controls: 'none' });
  });

  it('a pause over the results menu on a button row previews', () => {
    expect(touchDrawn(T, { paused: true, settings: 'movement', portrait: false }, true)).toEqual({ pause: true, controls: 'preview' });
  });

  it('on the title nothing is drawn', () => {
    expect(touchDrawn({ ...T, shown: true }, P, false)).toEqual({ pause: false, controls: 'none' });
    expect(touchDrawn({ ...T, shown: true }, P, true)).toEqual({ pause: false, controls: 'none' });
  });

  it.each(SETTINGS_ROWS)("the title's settings row %s", (row) => {
    expect(touchDrawn({ shown: true, settings: row, portrait: false }, P, false)).toEqual({ pause: false, controls: PREVIEWS[row] });
  });

  it("the title's upright screen shows no preview", () => {
    expect(touchDrawn({ shown: true, settings: 'layout', portrait: true }, P, false)).toEqual({ pause: false, controls: 'none' });
  });

  it('the title wins over a pause', () => {
    expect(touchDrawn({ shown: true, settings: null, portrait: false }, { paused: true, settings: 'layout', portrait: false }, false)).toEqual({ pause: false, controls: 'none' });
  });

  it('the title reads its own row and its own upright', () => {
    expect(touchDrawn({ shown: true, settings: 'layout', portrait: false }, { paused: false, settings: null, portrait: true }, false).controls).toBe('preview');
    expect(touchDrawn({ shown: true, settings: 'layout', portrait: true }, { paused: false, settings: 'layout', portrait: false }, false).controls).toBe('none');
  });

  it('the pause reads its own upright', () => {
    expect(touchDrawn({ shown: false, settings: null, portrait: true }, { paused: true, settings: 'layout', portrait: false }, false).controls).toBe('preview');
  });
});

describe('GDD-CTL-03 in the menus: isDrawn', () => {
  const DRAWNS: readonly TouchDrawn[] = [
    { pause: true, controls: 'live' },
    { pause: true, controls: 'none' },
    { pause: false, controls: 'preview' },
    { pause: false, controls: 'none' },
  ];
  const cases = (['left', 'right', 'stick', 'jump', 'claw', 'fuego', 'pause'] as const satisfies readonly TouchButtonId[]).flatMap((id) =>
    DRAWNS.map((drawn) => ({ id, drawn, name: `${id} under pause ${drawn.pause} controls ${drawn.controls}` })),
  );

  it.each(cases)('$name', ({ id, drawn }) => {
    // The pause button follows `pause`; the move and action buttons are drawn live and as a preview, not for 'none'.
    const expected = id === 'pause' ? drawn.pause : drawn.controls === 'live' || drawn.controls === 'preview';
    expect(isDrawn(id, drawn)).toBe(expected);
  });
});
