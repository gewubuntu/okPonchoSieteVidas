import { STEP } from '../config/tuning';

/**
 * GDD-TEC-02: runs the simulation at a fixed rate whatever the display rate is.
 * Long frames (tab switch, slow device) are capped so the game never spirals.
 */
export class FixedStepper {
  private accumulator = 0;

  constructor(
    private readonly step: number = STEP,
    private readonly maxStepsPerFrame = 5,
  ) {}

  /** Feeds one rendered frame. Returns the render interpolation factor in [0, 1). */
  advance(frameSeconds: number, tick: () => void): number {
    this.accumulator += Math.min(Math.max(frameSeconds, 0), this.step * this.maxStepsPerFrame);
    while (this.accumulator >= this.step) {
      tick();
      this.accumulator -= this.step;
    }
    return this.accumulator / this.step;
  }

  reset(): void {
    this.accumulator = 0;
  }

  /**
   * Puts the time left over since the last tick at `fraction` of a step (0 to below 1), so the frames after it are drawn that far between two
   * steps while they last a whole number of steps or longer than the cap: a frame over the cap adds exactly `maxStepsPerFrame` steps and
   * keeps it; a frame of part of a step moves it. Runs no tick. Any other value
   * (below 0, 1 or more, not a number) throws a RangeError and leaves the time as it was.
   */
  setRemainder(fraction: number): void {
    if (!(fraction >= 0 && fraction < 1)) throw new RangeError(`setRemainder: ${fraction} is not a fraction of a step from 0 to below 1`);
    this.accumulator = fraction * this.step;
  }
}
