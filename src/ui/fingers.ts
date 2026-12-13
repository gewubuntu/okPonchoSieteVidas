// GDD-CTL-03 "Touch zones": the fingers on the game's page, each with what it claimed where it went down and where it is now. Pure, no
// Phaser and no DOM: the touch controls feed it the browser's pointer events.

/**
 * A finger: `key` tells it from a later finger on the same pointer id (L-036), `claim` is what it went down on, `x` and `y` are where it is
 * now, `downY` the height it went down at and `anchorX` the slide stick's centre for it (GDD-CTL-03): where it went down, then wherever the
 * follow moves it.
 */
export interface Finger<C> {
  readonly key: string;
  readonly claim: C;
  x: number;
  y: number;
  anchorX: number;
  downY: number;
}

export class Fingers<C> {
  private fingers: { readonly pointerId: number; readonly finger: Finger<C> }[] = [];
  /** Every down so far, so each finger's key is new. */
  private downs = 0;

  /** A finger goes down. A pointer id still live lost its up: its finger is replaced, and the new one goes last. */
  down(pointerId: number, claim: C, x: number, y: number): Finger<C> {
    this.up(pointerId);
    const finger: Finger<C> = { key: `${pointerId}:${this.downs++}`, claim, x, y, anchorX: x, downY: y };
    this.fingers.push({ pointerId, finger });
    return finger;
  }

  /**
   * A finger slides; its claim and the height it went down at stay. With `anchor`, its centre is then set to what that returns: the slide
   * stick's follow runs on every move of a finger, not once a frame (GDD-CTL-03), so a fast stroke drags the centre as far as it went.
   * Nothing for a pointer id that is not down.
   */
  move(pointerId: number, x: number, y: number, anchor?: (finger: Finger<C>) => number): void {
    const f = this.fingers.find((p) => p.pointerId === pointerId);
    if (!f) return;
    f.finger.x = x;
    f.finger.y = y;
    if (anchor) f.finger.anchorX = anchor(f.finger);
  }

  /**
   * Every finger's place moves to another frame of game px (the picture was resized or moved on the glass): its place and its centre
   * through `fx`, its place and the height it went down at through `fy`. Keys, claims and order stay.
   */
  remap(fx: (x: number) => number, fy: (y: number) => number): void {
    for (const { finger } of this.fingers) {
      finger.x = fx(finger.x);
      finger.anchorX = fx(finger.anchorX);
      finger.y = fy(finger.y);
      finger.downY = fy(finger.downY);
    }
  }

  /** The finger with that key gets its centre where it is now. Nothing for a key that is not down. */
  reanchor(key: string): void {
    const f = this.fingers.find((p) => p.finger.key === key);
    if (f) f.finger.anchorX = f.finger.x;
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
