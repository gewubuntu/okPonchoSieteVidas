// GDD-CTL-03 "Touch zones": the fingers on the game's page, each with what it claimed where it went down and where it is now. Pure, no
// Phaser and no DOM: the touch controls feed it the browser's pointer events.

/**
 * A finger: `key` tells it from a later finger on the same pointer id (L-036), `claim` is what it went down on, `x` and `y` are where it is
 * now and `downX` and `downY` where it went down (the slide stick is held under the landing, GDD-CTL-03).
 */
export interface Finger<C> {
  readonly key: string;
  readonly claim: C;
  x: number;
  y: number;
  readonly downX: number;
  readonly downY: number;
}

export class Fingers<C> {
  private fingers: { readonly pointerId: number; readonly finger: Finger<C> }[] = [];
  /** Every down so far, so each finger's key is new. */
  private downs = 0;

  /** A finger goes down. A pointer id still live lost its up: its finger is replaced, and the new one goes last. */
  down(pointerId: number, claim: C, x: number, y: number): Finger<C> {
    this.up(pointerId);
    const finger: Finger<C> = { key: `${pointerId}:${this.downs++}`, claim, x, y, downX: x, downY: y };
    this.fingers.push({ pointerId, finger });
    return finger;
  }

  /** A finger slides; its claim and where it went down stay. Nothing for a pointer id that is not down. */
  move(pointerId: number, x: number, y: number): void {
    const f = this.fingers.find((p) => p.pointerId === pointerId);
    if (!f) return;
    f.finger.x = x;
    f.finger.y = y;
  }

  /** A finger lifts or is cancelled. Nothing for a pointer id that is not down. */
  up(pointerId: number): void {
    this.fingers = this.fingers.filter((p) => p.pointerId !== pointerId);
  }

  /** Every finger is gone: the browser said that none is down (a first finger goes down), so one still here lost its up. */
  clear(): void {
    this.fingers = [];
  }

  /** The fingers down now, oldest first. */
  get live(): readonly Finger<C>[] {
    return this.fingers.map((p) => p.finger);
  }
}
