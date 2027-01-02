import { describe, expect, it } from 'vitest';
import { BALAM, TILE } from '../config/tuning';
import { LEVEL_4_4 } from '../levels/level4-4';
import { balamBox, balamStart, isOpen, type BalamAttack, type BalamMode, type BalamState } from '../sim/balam';
import { BALAM_COLOURS, BALAM_FRAME, BALAM_LOOKS, balamPose, chipBits, markBits, nicheBits, openBits, ringBits, roarBits, ROSETTES, rosetteBits, rubbleBits, stoneBits, vineDrop, type BalamBit } from './balamLook';

// GDD-BOS-05: Balam as drawn, over 4-4's real arena.
const DEF = LEVEL_4_4.balam!;
const LIANAS = LEVEL_4_4.lianas!;
const jaguar = (hits: number, o: Partial<BalamState> = {}): BalamState => ({ ...balamStart(DEF, hits), ...o });
const span = (bits: readonly BalamBit[]) => ({ x0: Math.min(...bits.map((b) => b.x)), x1: Math.max(...bits.map((b) => b.x + b.w)), y0: Math.min(...bits.map((b) => b.y)), y1: Math.max(...bits.map((b) => b.y + b.h)) });
const mark = (b: BalamState) => markBits(DEF, b, LIANAS);
/** A leap at a wall, a liana or the air from (300, the floor). */
const aimed = (mode: BalamMode, attack: BalamAttack, to: { x: number; y: number }, o: Partial<BalamState> = {}): BalamState => jaguar(0, { mode, attack, x: 300, from: { x: 300, y: 240 }, to, over: 130, ...o });
const SLASH = { x: 32, y: 190 };
const MODES: readonly BalamMode[] = ['wake', 'prowl', 'crouch', 'leap', 'stuck', 'free', 'hurt', 'defeated'];
const ATTACKS: readonly BalamAttack[] = ['slash', 'charge', 'roar', 'vine', 'air', 'spent'];

const drop = (o: Partial<BalamState>, hits = 1, i = 1): number => vineDrop(jaguar(hits, o), i);

describe('GDD-BOS-05 Balam drawn', () => {
  it('GDD-BOS-05 every mode and attack has a frame of his sheet, and every shape is in whole px and his colours', () => {
    for (const mode of MODES) {
      for (const attack of ATTACKS) {
        for (const age of [0, 7, 18, 40, 100]) {
          const b = jaguar(mode === 'defeated' ? 3 : 2, { mode, attack, age, vine: 0, to: SLASH });
          expect(BALAM_LOOKS).toContain(balamPose(b).look);
          for (const bit of [...mark(b), ...openBits(b, age), ...rosetteBits(b, age), ...roarBits(b), ...stoneBits(DEF, b), ...chipBits(b), ...rubbleBits(DEF.pillars, age, DEF.floor)]) {
            expect(Object.hasOwn(BALAM_COLOURS, bit.tone) && bit.w > 0 && bit.h > 0 && [bit.x, bit.y, bit.w, bit.h].every(Number.isInteger), `${mode} ${attack} ${age} ${JSON.stringify(bit)}`).toBe(true);
          }
        }
      }
    }
    for (const bit of [...nicheBits(DEF), ...LIANAS.flatMap(ringBits)]) expect([bit.x, bit.y, bit.w, bit.h].every(Number.isInteger), JSON.stringify(bit)).toBe(true);
  });

  it('GDD-BOS-05 faces the way he goes and the wall he is stuck in', () => {
    expect([balamPose(jaguar(0, { mode: 'prowl', dir: 1 })).flip, balamPose(jaguar(0, { mode: 'prowl', dir: -1 })).flip]).toEqual([false, true]);
    expect(([-1, 1] as const).map((face) => balamPose(jaguar(0, { mode: 'stuck', attack: 'slash', face })))).toMatchObject([{ look: 'wall', flip: true }, { look: 'wall', flip: false }]);
    // Down on the floor, his claws still in the wall, he pulls at them before they come free; from the vine, the roar or with nothing left he lies there.
    const low = (attack: BalamAttack, age: number): string => balamPose(jaguar(attack === 'vine' ? 1 : 0, { mode: 'stuck', attack, age, x: 44, face: -1 })).look;
    expect([low('slash', 64), low('slash', BALAM.stuckSteps.slash - 10), low('charge', 4), low('vine', 64), low('roar', 4), low('roar', BALAM.roarSteps), low('spent', 4), low('rush', 4)]).toEqual(['dig', 'digPull', 'dig', 'spent', 'roarPull', 'spent', 'spent', 'crouch']);
    // Under a pillar there is no wall for his claws to be in.
    expect(([[68, 1], [140, -1], [340, 1], [412, -1], [436, 1]] as const).map(([x, face]) => balamPose(jaguar(0, { mode: 'stuck', attack: 'slash', age: 64, x, face })).look)).toEqual(['spent', 'spent', 'spent', 'spent', 'dig']);
    expect([balamPose(jaguar(0)).look, balamPose(jaguar(0, { age: 50 })).look, balamPose(jaguar(3, { mode: 'defeated', age: 60 })).look]).toEqual(['stone', 'sit', 'calm']);
  });

  it('GDD-BOS-05, GDD-ENM-01 the mark is where his claws will land, from the growl until they do, and grows brighter', () => {
    const up = (bits: readonly BalamBit[]): BalamBit[] => bits.filter((b) => b.y < DEF.floor - 20);
    const at = span(up(mark(aimed('crouch', 'slash', SLASH))));
    expect([at.x1 <= 22, at.y0 > 190 - BALAM.tall.height - 8, at.y1 < 190]).toEqual([true, true, true]);
    const red = (age: number): number => mark(aimed('crouch', 'slash', SLASH, { age })).filter((b) => b.tone !== 'outline').length;
    expect([red(0) < red(10), red(10) <= red(29), red(29) <= mark(aimed('leap', 'slash', SLASH)).filter((b) => b.tone !== 'outline').length]).toEqual([true, true, true]);
    expect(span(mark(aimed('crouch', 'charge', { x: 32, y: 240 }))).y1).toBeLessThanOrEqual(DEF.floor);
    const grip = span(up(mark(aimed('crouch', 'vine', { x: 240, y: 218 }, { vine: 1 }))));
    expect([(grip.x0 + grip.x1) / 2, (grip.y0 + grip.y1) / 2]).toEqual([expect.closeTo(240, -1), expect.closeTo(160, -1)]);
    // The roar's are on all four walls of the chimneys: none of them is a place to stay.
    for (const x of [16, 96, 384, 464]) expect(mark(aimed('crouch', 'roar', { x: 240, y: 240 })).some((b) => Math.abs(b.x - x) < 18), `${x}`).toBe(true);
    // And where he comes down on the floor, in the roar and through the air, as wide as he lands.
    for (const [attack, x] of [['roar', 240], ['air', 120]] as const) for (const mode of ['crouch', 'leap'] as const) {
      const floor = span(mark(aimed(mode, attack, { x, y: 240 })).filter((b) => b.y > DEF.floor - 20));
      expect([Math.abs((floor.x0 + floor.x1) / 2 - x) < 3, floor.x1 - floor.x0 > 36, floor.y1 <= DEF.floor + 1], `${attack} ${mode}`).toEqual([true, true, true]);
    }
    for (const mode of ['wake', 'prowl', 'free', 'hurt'] as const) expect(mark(aimed(mode, 'slash', SLASH)), mode).toEqual([]);
    // Under a wall or a liana it is on the floor too, where he comes down, until he is there; in phase 3 he does not come down.
    for (const [attack, to, x] of [['slash', SLASH, 44], ['vine', { x: 240, y: 218 }, 240]] as const) {
      for (const [mode, age] of [['crouch', 0], ['leap', 4], ['stuck', 0], ['stuck', BALAM.hangSteps + BALAM.dropSteps - 1]] as const) {
        const low = (hits: number): BalamBit[] => mark(aimed(mode, attack, to, { face: -1, vine: 1, age, hits })).filter((b) => b.y >= DEF.floor - 20);
        const under = span(low(0));
        expect([Math.abs((under.x0 + under.x1) / 2 - x) < 3, under.y1 <= DEF.floor + 1, low(2)], `${attack} ${mode}`).toEqual([true, true, []]);
      }
      expect(mark(aimed('stuck', attack, to, { face: -1, age: BALAM.hangSteps + BALAM.dropSteps })), attack).toEqual([]);
    }
  });

  it('GDD-BOS-05 phase 3: three streaks across the breath where he will pass, and the mark at the vent\'s edge once he has nothing left', () => {
    const air = span(mark(aimed('leap', 'air', { x: 120, y: 240 }, { hits: 2 })).filter((b) => b.y < DEF.floor - 20));
    expect([air.x0 <= 13 * TILE, air.x1 >= 17 * TILE, air.y1 < 130]).toEqual([true, true, true]);
    const done = mark(jaguar(2, { mode: 'stuck', attack: 'air', x: 120, missed: ['wall', 'vine', 'air'] }));
    expect(Math.abs((span(done).x0 + span(done).x1) / 2 - 184)).toBeLessThan(4);
  });

  it('GDD-BOS-05 the crack and its arrow show over his top exactly while a stomp hits him', () => {
    for (const mode of MODES) for (const attack of ATTACKS) for (const hits of [0, 2]) {
      const b = jaguar(hits, { mode, attack });
      expect(openBits(b, 5).length > 0, `${mode} ${attack} ${hits}`).toBe(isOpen(b));
    }
    const b = jaguar(0, { mode: 'stuck', attack: 'slash', x: 32, y: 190 });
    const at = span(openBits(b, 5));
    expect([at.y0 > 190 - BALAM.tall.height - 30, at.y1 <= balamBox(b).y0 + 8, Math.abs((at.x0 + at.x1) / 2 - 32) < 4]).toEqual([true, true, true]);
  });

  it('GDD-BOS-05 phase 3: one rosette is lit on his back for each kind of hold he has not missed, in every frame', () => {
    const lit = (missed: BalamState['missed']): number => rosetteBits(jaguar(2, { mode: 'prowl', missed }), 0).filter((b) => b.tone === 'hot').length;
    expect([lit([]), lit(['wall']), lit(['wall', 'air']), lit(['wall', 'air', 'vine']), rosetteBits(jaguar(1, { mode: 'prowl' }), 0).length]).toEqual([3, 2, 1, 0, 0]);
    for (const look of BALAM_LOOKS) {
      expect(ROSETTES[look], look).toHaveLength(3);
      for (const [x, y] of ROSETTES[look]) expect(Math.abs(x) < BALAM_FRAME.w / 2 && y < 0 && y > -BALAM_FRAME.h, look).toBe(true);
    }
  });

  it('GDD-BOS-05 the lianas come down out of their rings after the pillars, and the middle one goes with the floor', () => {
    expect([drop({ mode: 'hurt', age: 30 }), drop({ mode: 'hurt', age: 42 }), drop({ mode: 'hurt', age: 54 }), drop({ mode: 'prowl' }), drop({}, 0), drop({}, 2), drop({}, 2, 0)]).toEqual([0, 0.5, 1, 1, 0, 0, 1]);
  });

  it('GDD-BOS-05 what breaks falls from where it stood and is gone in a second; the roar sheds dust before its stones', () => {
    const from = span(rubbleBits(DEF.pillars, 0, DEF.floor));
    expect([from.x0, from.x1, from.y0]).toEqual([97, 383, 33]);
    expect([rubbleBits(DEF.pillars, -1, DEF.floor), rubbleBits(DEF.pillars, 61, DEF.floor)]).toEqual([[], []]);
    expect(stoneBits(DEF, aimed('crouch', 'roar', { x: 240, y: 240 })).every((b) => b.tone === 'dust')).toBe(true);
    expect([roarBits(jaguar(0, { mode: 'stuck', attack: 'roar' })).length > 0, roarBits(jaguar(0, { mode: 'stuck', attack: 'slash' }))]).toEqual([true, []]);
  });
});
