import { describe, expect, it } from 'vitest';
import { SETTINGS_ROWS } from '../sim/settings';
import { demoPlays, NEW_LESSON, stickLearned, stickLesson, stickRests, type StickLesson } from './stickLesson';

type Look = { step: number; push?: number; held?: boolean; inPlay?: boolean };
/** The lesson after these looks, in order; a look is in play with no finger and no push unless said. */
const after = (looks: Look[], from: StickLesson = NEW_LESSON): StickLesson => looks.reduce((l, { step, push = 0, held = false, inPlay = true }) => stickLesson(l, { step, push, held, inPlay }), from);
const steered = (...looks: Look[]) => after(looks).steered;

describe('GDD-CTL-03 learning the slide stick', () => {
  it('GDD-CTL-03 steering counts from look to look while the stick pushes in play', () => {
    const looks: Look[] = [
      { step: 100, push: 0.5 },
      { step: 110, push: 0.5 },
      { step: 130, push: -1 },
      { step: 140 },
      { step: 150, push: 1 },
      { step: 160, push: 1 },
    ];
    // The first look only starts the count; one with no push ends it.
    expect(looks.map((_, i) => steered(...looks.slice(0, i + 1)))).toEqual([0, 10, 30, 30, 30, 40]);
    // A menu's time is not steering.
    const menu: Look[] = [
      { step: 100, push: 1 },
      { step: 110, push: 1 },
      { step: 120, push: 1, inPlay: false },
      { step: 130, push: 1 },
      { step: 140, push: 1 },
    ];
    expect(menu.map((_, i) => steered(...menu.slice(0, i + 1)))).toEqual([0, 10, 10, 10, 20]);
  });

  it('GDD-CTL-03 the stick is learned after 45 steps of steering in all', () => {
    expect(stickLearned(NEW_LESSON)).toBe(false);
    for (const [to, learned] of [[44, false], [45, true], [46, true]] as const) {
      expect(stickLearned(after([{ step: 0, push: 1 }, { step: to, push: 1 }])), `${to}`).toBe(learned);
    }
    const twice = after([{ step: 0, push: 1 }, { step: 20, push: 1 }, { step: 30 }, { step: 100, push: 1 }, { step: 125, push: 1 }]);
    expect(twice.steered).toBe(45);
    expect(stickLearned(twice)).toBe(true);
  });

  it('GDD-CTL-03 the idle stick fades 60 steps after a finger or a menu', () => {
    expect(stickRests(NEW_LESSON, 1000)).toBe(false); // before the first look
    const first = after([{ step: 500 }]);
    expect([stickRests(first, 559), stickRests(first, 560), stickRests(first, 561)]).toEqual([false, true, true]);
    // A look with no finger leaves the time where it was.
    const later = after([{ step: 520 }], first);
    expect([stickRests(later, 559), stickRests(later, 560)]).toEqual([false, true]);
    const touched = after([{ step: 600, held: true }], later);
    expect([stickRests(touched, 659), stickRests(touched, 660)]).toEqual([false, true]);
    const menu = after([{ step: 700, inPlay: false }], touched);
    expect([stickRests(menu, 759), stickRests(menu, 760)]).toEqual([false, true]);
  });

  it('GDD-CTL-03 the demonstration plays until the stick is learned, and on the Movement row', () => {
    // In play, with no settings screen.
    expect(demoPlays({ row: null, inPlay: true, taught: false, device: 'touch' })).toBe(true);
    expect(demoPlays({ row: null, inPlay: true, taught: true, device: 'touch' })).toBe(false);
    expect(demoPlays({ row: null, inPlay: true, taught: false, device: 'keyboard' })).toBe(false);
    expect(demoPlays({ row: null, inPlay: true, taught: false, device: 'pad' })).toBe(false);
    // The pause menu and the title.
    expect(demoPlays({ row: null, inPlay: false, taught: false, device: 'touch' })).toBe(false);
    expect(demoPlays({ row: 'movement', inPlay: false, taught: true, device: 'keyboard' })).toBe(true);
    const others = SETTINGS_ROWS.filter((row) => row !== 'movement');
    expect(others.length).toBeGreaterThan(0);
    for (const row of others) expect(demoPlays({ row, inPlay: false, taught: false, device: 'touch' }), row).toBe(false);
  });
});
