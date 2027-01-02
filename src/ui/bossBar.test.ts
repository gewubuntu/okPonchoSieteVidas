import { describe, expect, it } from 'vitest';
import { LEVEL_1_1 } from '../levels/level1-1';
import { LEVEL_1_4 } from '../levels/level1-4';
import { LEVEL_2_4 } from '../levels/level2-4';
import { LEVEL_3_4 } from '../levels/level3-4';
import { LEVEL_4_4 } from '../levels/level4-4';
import { LEVEL_5_4 } from '../levels/level5-4';
import { bossStart } from '../sim/boss';
import { catorceStart } from '../sim/catorce';
import { estrellaStart } from '../sim/estrella';
import { balamStart } from '../sim/balam';
import { roncaStart } from '../sim/ronca';
import { startRun } from '../sim/run';
import { BOSS_NAMES, bossBar, hasLowBar } from './bossBar';
import { TEXT } from './text';

describe('GDD-UI-01 boss bar per boss', () => {
  it('GDD-UI-01 bossbar in 1-4: Don Zopilote, three pips, all filled at the start', () => {
    expect(bossBar(LEVEL_1_4, startRun(LEVEL_1_4))).toEqual({ name: 'zopilote', pips: 3, left: 3 });
  });

  it('GDD-UI-01 bossbar after hits: one pip fewer filled per hit taken, the pips drawn stay three', () => {
    const run = startRun(LEVEL_1_4);
    expect(bossBar(LEVEL_1_4, { ...run, boss: bossStart(LEVEL_1_4.boss!, 1) })).toEqual({ name: 'zopilote', pips: 3, left: 2 });
    expect(bossBar(LEVEL_1_4, { ...run, boss: bossStart(LEVEL_1_4.boss!, 3) })).toEqual({ name: 'zopilote', pips: 3, left: 0 });
  });

  it('GDD-UI-01 bossbar in 2-4: La Estrella, three pips, one fewer filled per hit she has taken', () => {
    const run = startRun(LEVEL_2_4);
    expect(bossBar(LEVEL_2_4, run)).toEqual({ name: 'estrella', pips: 3, left: 3 });
    expect(bossBar(LEVEL_2_4, { ...run, estrella: estrellaStart(LEVEL_2_4.estrella!, 1) })).toEqual({ name: 'estrella', pips: 3, left: 2 });
    expect(bossBar(LEVEL_2_4, { ...run, estrella: { ...estrellaStart(LEVEL_2_4.estrella!, 2), hits: 3, mode: 'defeated' } })).toEqual({ name: 'estrella', pips: 3, left: 0 });
  });

  it('GDD-UI-01 GDD-BOS-04 bossbar in 3-4: La Catorce, three pips, one fewer filled per hit she has taken', () => {
    const run = startRun(LEVEL_3_4);
    expect(bossBar(LEVEL_3_4, run)).toEqual({ name: 'catorce', pips: 3, left: 3 });
    expect(bossBar(LEVEL_3_4, { ...run, catorce: catorceStart(LEVEL_3_4.catorce!, 1) })).toEqual({ name: 'catorce', pips: 3, left: 2 });
    expect(bossBar(LEVEL_3_4, { ...run, catorce: { ...catorceStart(LEVEL_3_4.catorce!, 2), hits: 3, mode: 'defeated' } })).toEqual({ name: 'catorce', pips: 3, left: 0 });
  });

  it('GDD-UI-01 GDD-BOS-05 bossbar in 4-4: Balam, three pips, one fewer filled per hit, at the top', () => {
    const run = startRun(LEVEL_4_4);
    expect([0, 1, 2, 3].map((hits) => bossBar(LEVEL_4_4, { ...run, balam: balamStart(LEVEL_4_4.balam!, hits) }))).toEqual([3, 2, 1, 0].map((left) => ({ name: 'balam', pips: 3, left })));
    expect(hasLowBar('balam')).toBe(false);
  });

  it('GDD-UI-01 GDD-BOS-06 bossbar in 5-4: La Ronca, three pips, one fewer filled per phase he has rung, the peal of the last not counted', () => {
    const run = startRun(LEVEL_5_4);
    const left = (hits: number, peal = 0) => bossBar(LEVEL_5_4, { ...run, ronca: { ...roncaStart(LEVEL_5_4.ronca!, hits), peal } });
    expect([left(0), left(1), left(2, 2), left(3, 3)]).toEqual([3, 2, 1, 0].map((n) => ({ name: 'ronca', pips: 3, left: n })));
  });

  it('GDD-UI-01 bossbar: none in a level without a boss', () => {
    expect(bossBar(LEVEL_1_1, startRun(LEVEL_1_1))).toBeNull();
  });

  it('GDD-UI-02 bossbar names: Don Zopilote in every language', () => {
    for (const lang of ['en', 'es', 'de'] as const) expect(TEXT[lang][BOSS_NAMES.zopilote], lang).toBe('Don Zopilote');
    for (const lang of ['en', 'es', 'de'] as const) expect(TEXT[lang][BOSS_NAMES.estrella], lang).toBe('La Estrella');
    for (const lang of ['en', 'es', 'de'] as const) expect(TEXT[lang][BOSS_NAMES.catorce], lang).toBe('La Catorce');
    for (const lang of ['en', 'es', 'de'] as const) expect(TEXT[lang][BOSS_NAMES.balam], lang).toBe('Balam');
    for (const lang of ['en', 'es', 'de'] as const) expect(TEXT[lang][BOSS_NAMES.ronca], lang).toBe('La Ronca');
  });
});
