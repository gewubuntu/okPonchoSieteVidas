import { describe, expect, it } from 'vitest';
import { STEP } from '../config/tuning';
import { FixedStepper } from './fixedStep';

/** Feeds `seconds` to the stepper, returning the alpha it gives and the ticks it ran. */
const feed = (stepper: FixedStepper, seconds: number) => {
  let ticks = 0;
  const alpha = stepper.advance(seconds, () => ticks++);
  return { alpha, ticks };
};

// GDD-TEC-02: a fixed 60 Hz step; the stepper's own cap runs at most 5 steps a frame. A step of 1/4 s keeps the sums exact in the first tests; STEP checks the game's own.
describe('GDD-TEC-02 the fixed step and its remainder', () => {
  it('GDD-TEC-02 after setRemainder(0.5) a frame of whole steps runs that many ticks and gives 0.5', () => {
    const stepper = new FixedStepper(0.25, 5);
    stepper.setRemainder(0.5);
    expect(feed(stepper, 0.5)).toEqual({ alpha: 0.5, ticks: 2 });
    expect(feed(stepper, 0.25)).toEqual({ alpha: 0.5, ticks: 1 });
    // Half a step more crosses the next tick: 0.5 + 0.5 is one step, run, and nothing left.
    expect(feed(stepper, 0.125)).toEqual({ alpha: 0, ticks: 1 });
  });

  it('GDD-TEC-02 a frame longer than the 5-step cap runs 5 ticks and keeps the remainder', () => {
    const stepper = new FixedStepper(0.25, 5);
    stepper.setRemainder(0.5);
    expect(feed(stepper, 3)).toEqual({ alpha: 0.5, ticks: 5 });
    expect(feed(stepper, 2)).toEqual({ alpha: 0.5, ticks: 5 });
    // Without it, capped frames keep a remainder of 0: the stepper starts with none.
    expect(feed(new FixedStepper(0.25, 5), 3)).toEqual({ alpha: 0, ticks: 5 });
  });

  it('GDD-TEC-02 setRemainder runs no tick, and replaces what was left over', () => {
    const stepper = new FixedStepper(0.25, 5);
    expect(feed(stepper, 0.125)).toEqual({ alpha: 0.5, ticks: 0 });
    stepper.setRemainder(0.25);
    expect(feed(stepper, 0)).toEqual({ alpha: 0.25, ticks: 0 });
    // A step on from a quarter: one tick, a quarter left.
    expect(feed(stepper, 0.25)).toEqual({ alpha: 0.25, ticks: 1 });
  });

  it('GDD-TEC-02 with the game\'s step, half a step stays half a step through capped and whole-step frames', () => {
    const stepper = new FixedStepper();
    stepper.setRemainder(0.5);
    for (const seconds of [0.2, 3 * STEP, 0.15, STEP]) {
      const { alpha, ticks } = feed(stepper, seconds);
      expect(alpha).toBeCloseTo(0.5, 9);
      expect(ticks).toBe(Math.min(5, Math.round(seconds / STEP)));
    }
  });

  it('GDD-TEC-02 setRemainder refuses a value outside 0 to below 1, and leaves the remainder as it was', () => {
    const stepper = new FixedStepper(0.25, 5);
    stepper.setRemainder(0.5);
    for (const bad of [-0.01, 1, 1.5, Number.NaN]) expect(() => stepper.setRemainder(bad), `${bad}`).toThrow(RangeError);
    expect(feed(stepper, 0)).toEqual({ alpha: 0.5, ticks: 0 });
    // The ends that are fractions: 0, and just below 1.
    stepper.setRemainder(0);
    expect(feed(stepper, 0).alpha).toBe(0);
    stepper.setRemainder(0.999);
    expect(feed(stepper, 0).alpha).toBeCloseTo(0.999, 9);
  });
});
