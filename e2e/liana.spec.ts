// GDD-WLD-19: the liana drawn in the game, and its catch and let-go played with each source of jump, in its lab lab-4l. Where each liana
// hangs comes from `src/levels/lab4l.ts` (L-062). Time is counted in simulation steps (L-042).
import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { HITBOX, LIANA, LIANA_ART, TILE } from '../src/config/tuning';
import { LAB_4L_FLOOR_ROW, LAB_4L_LIANAS, LAB_4L_ROWS } from '../src/levels/lab4l';
import { gripAt } from '../src/sim/liana';
import { start } from './helpers';

const api = <T>(page: Page, fn: () => T) => page.evaluate(fn);
const FLOOR_Y = LAB_4L_FLOOR_ROW * TILE;
/** The 4-tile station, its grip at rest 64 px over the floor: a standing jump with jump held catches it (`lab4l.test.ts` D1). */
const STATION = 1;

/** Starts lab-4l the device's way and waits for some steps; returns the console errors seen. */
const open = async (page: Page, isMobile: boolean) => {
  const errors = await start(page, isMobile, '/?level=lab-4l');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  return errors;
};

/**
 * Poncho on the floor under the 4-tile station, then jump held (by `press`) until he hangs from it, released, and pressed again: he lets go
 * with a jump (rising) and the liana settles, free again 60 steps (`LIANA.settleSteps`) after the let-go.
 */
async function catchAndLetGo(page: Page, press: (down: boolean) => Promise<unknown>): Promise<void> {
  await page.evaluate(([x, y]) => window.__PONCHO__!.teleport(x!, y!), [LAB_4L_LIANAS[STATION]!.x, FLOOR_Y]);
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  await press(true);
  await page.waitForFunction((i) => window.__PONCHO__!.state().liana === i, STATION);
  await press(false);
  // L-021: the game's own frames draw the swing: the vine is seen turned well off straight down while he hangs.
  await page.waitForFunction((i) => Math.abs(window.__PONCHO__!.lianas()[i]!.drawn.rotation) > 0.1, STATION);
  // L-022: a step has seen the release before the next press.
  await page.waitForFunction(() => !window.__PONCHO__!.state().jumpWasHeld);
  expect(await api(page, () => window.__PONCHO__!.state().liana)).toBe(STATION);
  // The rise after the let-go is short-lived, so the wait polls from before the press (L-042).
  const left = page.waitForFunction(() => window.__PONCHO__!.state().liana === undefined && window.__PONCHO__!.state().vy < 0);
  await press(true);
  await left;
  // The steps since the let-go, read with the step count, so the settle is timed in steps.
  const settling = await page.evaluate((i) => {
    const d = window.__PONCHO__!;
    const l = d.lianas()[i]!;
    return { phase: l.phase, s: l.s ?? -1, ticks: d.ticks() };
  }, STATION);
  await press(false);
  expect(settling.phase).toBe('settling');
  const letGoTick = settling.ticks - settling.s;
  const freed = await page.waitForFunction((i) => (window.__PONCHO__!.lianas()[i]!.phase === 'free' ? window.__PONCHO__!.ticks() : 0), STATION);
  const at = await freed.jsonValue();
  // Free not before 60 steps after the let-go; the frame that first shows it may be a few steps later (a frame runs up to 5).
  expect(at - letGoTick).toBeGreaterThanOrEqual(LIANA.settleSteps);
  expect(at - letGoTick).toBeLessThan(LIANA.settleSteps + 30);
}

test('GDD-WLD-19 GDD-TEC-03 the liana\'s images load only in a level with lianas', async ({ page, isMobile }) => {
  const errors = await open(page, isMobile);
  expect(await api(page, () => window.__PONCHO__!.lianaTexturesLoaded())).toEqual(['selva:liana-vine', 'selva:liana-grip']);
  // A new page for the level without lianas: the texture manager is the game's, shared by its scenes, so a level that replaced lab-4l in this
  // page would still find both.
  await page.goto('/?level=lab-4r');
  await page.waitForFunction(() => window.__PONCHO__ !== undefined);
  expect(await api(page, () => window.__PONCHO__!.lianaTexturesLoaded())).toEqual([]);
  expect(errors).toEqual([]);
});

test('GDD-WLD-19 the drawn liana follows the simulation\'s grip', async ({ page, isMobile }) => {
  await open(page, isMobile);
  const read = await page.evaluate((i) => {
    const d = window.__PONCHO__!;
    d.pause(true);
    // Hung as by a teleport: drawn there at once, not slid from where he stood.
    d.hangOn(i, 9, 1);
    d.drawAt(0.5);
    const hung = { grip: d.lianas()[i]!.grip, drawn: d.lianas()[i]!.drawn.grip, body: d.bodyPose() };
    d.step(1);
    const before = d.lianas()[i]!.grip;
    d.step(1);
    const after = d.lianas()[i]!;
    d.drawAt(0.5);
    const half = d.lianas()[i]!.drawn;
    const body = d.bodyPose();
    const hanging = d.state().liana;
    // And on the left: the next station hung near its turn on the left, a step on.
    d.hangOn(i + 1, 29, -1);
    d.step(1);
    const left = d.lianas()[i + 1]!;
    return { hung, before, after, half, body, hanging, left };
  }, STATION);
  const { hung, before, after, half, body } = read;
  expect(read.hanging).toBe(STATION);
  expect(Math.abs(hung.drawn.x - hung.grip.x)).toBeLessThan(0.01);
  expect(Math.abs(hung.drawn.y - hung.grip.y)).toBeLessThan(0.01);
  expect(Math.abs(hung.body.x - hung.grip.x)).toBeLessThan(0.5);
  expect(Math.abs(hung.body.y - HITBOX.height - hung.grip.y)).toBeLessThan(0.5);
  expect(after).toMatchObject({ phase: 'held', k: 11, dir: 1 });
  // Right after the step, the drawn grip is the simulation's and the vine points at it.
  expect(Math.abs(after.drawn.grip.x - after.grip.x)).toBeLessThan(0.01);
  expect(Math.abs(after.drawn.grip.y - after.grip.y)).toBeLessThan(0.01);
  expect(Math.abs(after.drawn.rotation - -Math.atan2(after.grip.x - after.anchor.x, after.grip.y - after.anchor.y))).toBeLessThan(1e-4);
  // The vine's drawn end is at the drawn grip, on the right and on the left.
  expect(read.left).toMatchObject({ phase: 'held', k: 30, dir: -1 });
  expect(read.left.grip.x).toBeLessThan(read.left.anchor.x - 50);
  for (const l of [after, read.left]) {
    expect(Math.abs(l.drawn.vineEnd.x - l.drawn.grip.x)).toBeLessThan(0.01);
    expect(Math.abs(l.drawn.vineEnd.y - l.drawn.grip.y)).toBeLessThan(0.01);
  }
  // Half way between the two steps, the grip is drawn half way between the two grips, and Poncho's top middle with it.
  const mid = { x: (before.x + after.grip.x) / 2, y: (before.y + after.grip.y) / 2 };
  expect(Math.abs(half.grip.x - mid.x)).toBeLessThan(0.01);
  expect(Math.abs(half.grip.y - mid.y)).toBeLessThan(0.01);
  expect(Math.abs(body.x - half.grip.x)).toBeLessThan(0.5);
  expect(Math.abs(body.y - HITBOX.height - half.grip.y)).toBeLessThan(0.5);
});

test('GDD-WLD-19 at rest the vine hangs straight down and the grip at its end', async ({ page, isMobile }) => {
  const errors = await open(page, isMobile);
  const { lianas, plants, body } = await api(page, () => ({ lianas: window.__PONCHO__!.lianas(), plants: window.__PONCHO__!.plants(), body: window.__PONCHO__!.clearLayers().poncho }));
  expect(lianas).toHaveLength(LAB_4L_LIANAS.length);
  // The order against the layers beside it, read back: the decor under the vine, the grip under Poncho's body.
  expect(plants.length).toBeGreaterThan(0);
  expect(Math.max(...plants.map((p) => p.depth))).toBeLessThan(lianas[0]!.drawn.vineDepth);
  expect(lianas[0]!.drawn.gripDepth).toBeLessThan(body);
  lianas.forEach((l, i) => {
    const def = LAB_4L_LIANAS[i]!;
    expect(l.phase, `${i}`).toBe('free');
    expect(l.drawn.rotation, `${i}`).toBeCloseTo(0, 9);
    expect(l.drawn.grip.x, `${i}`).toBeCloseTo(def.x, 6);
    expect(l.drawn.grip.y, `${i}`).toBeCloseTo(def.y + def.length, 6);
    // The vine hangs from the anchor down to the grip's middle.
    expect(Math.abs(l.drawn.vineTop.x - def.x), `${i}`).toBeLessThan(0.01);
    expect(Math.abs(l.drawn.vineTop.y - def.y), `${i}`).toBeLessThan(0.01);
    expect(Math.abs(l.drawn.vineEnd.x - def.x), `${i}`).toBeLessThan(0.01);
    expect(Math.abs(l.drawn.vineEnd.y - def.y - def.length), `${i}`).toBeLessThan(0.01);
    expect(l.drawn, `${i}`).toMatchObject({ vineDepth: 0.9, gripDepth: 1.5, vineVisible: true, gripVisible: true });
    // The vine's repeat drawn down the whole length, the grip its 12 x 12 touch box.
    expect(l.drawn.vineSize, `${i}`).toEqual({ w: LIANA_ART.vine.w, h: def.length });
    expect(l.drawn.gripSize, `${i}`).toEqual({ w: LIANA.grip, h: LIANA.grip });
  });
  expect(errors).toEqual([]);
});

test('GDD-WLD-19 a jump catches the grip and a jump press lets go, by keyboard', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await open(page, isMobile);
  await catchAndLetGo(page, (down) => (down ? page.keyboard.down('Space') : page.keyboard.up('Space')));
});

/** Real touch events through the browser, so the finger stays down across frames (`e2e/touch.spec.ts`). */
const fingers = async (cdp: CDPSession, type: 'touchStart' | 'touchEnd', points: { x: number; y: number; id: number }[]) =>
  cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchStart' ? points : [] });

test('GDD-WLD-19 the Jump button lets go, by touch', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch device only');
  await open(page, isMobile);
  // The slow setup first (L-042): the CDP session and the Jump button's place on the page.
  const cdp = await page.context().newCDPSession(page);
  const b = (await api(page, () => window.__PONCHO__!.touch())).buttons.find((x) => x.id === 'jump')!;
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480;
  const jump = { x: box.x + (b.x + b.w / 2) * k, y: box.y + (b.y + b.h / 2) * k, id: 1 };
  await catchAndLetGo(page, (down) => fingers(cdp, down ? 'touchStart' : 'touchEnd', [jump]));
});

// GDD-CTL-02: the fake standard gamepad of `e2e/gamepad.spec.ts`, read once per frame, so a press is held across frames.
interface FakePad {
  mapping: string;
  buttons: { pressed: boolean; touched: boolean; value: number }[];
  axes: number[];
}
declare global {
  interface Window {
    __pad?: FakePad;
  }
}
const SOUTH = 0;

async function withPad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const pad: FakePad & { id: string; index: number; connected: boolean; timestamp: number } = {
      id: 'fake',
      index: 0,
      connected: true,
      mapping: 'standard',
      timestamp: 0,
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
      axes: [0, 0, 0, 0],
    };
    window.__pad = pad;
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad], configurable: true });
  });
}
const press = (page: Page, i: number, down: boolean) =>
  page.evaluate(
    ([b, d]) => {
      const button = window.__pad!.buttons[b]!;
      button.pressed = d;
      button.value = d ? 1 : 0;
    },
    [i, down] as const,
  );

test('GDD-WLD-19 south lets go, by gamepad', async ({ page, isMobile }) => {
  test.skip(isMobile, 'gamepad test');
  await withPad(page);
  await open(page, isMobile);
  await catchAndLetGo(page, (down) => press(page, SOUTH, down));
});

test('GDD-WLD-19 Poncho shows his apex frame while he hangs', async ({ page, isMobile }) => {
  await open(page, isMobile);
  const seen = await page.evaluate(
    ([i, x, y]) => {
      const d = window.__PONCHO__!;
      d.pause(true);
      // A jump from the floor starts the take-off's frames (jump0, 4 steps); hung on the step after, he shows the apex all the same.
      d.teleport(x!, y! - 1);
      d.step(20);
      d.step(1, { move: 0, jumpHeld: true });
      const look = () => ({ look: d.ponchoSprite().look, flip: d.ponchoSprite().flipX, liana: d.state().liana });
      const takeoff = look().look;
      d.hangOn(i!, 10, 1);
      d.step(1);
      const caught = look();
      d.step(3);
      const still = look();
      d.step(3, { move: -1, jumpHeld: false });
      const left = look();
      d.step(3, { move: 1, jumpHeld: false });
      return { takeoff, caught, still, left, right: look() };
    },
    [STATION, LAB_4L_LIANAS[STATION]!.x, FLOOR_Y],
  );
  expect(seen).toEqual({
    takeoff: 'jump0',
    caught: { look: 'apex', flip: false, liana: STATION },
    still: { look: 'apex', flip: false, liana: STATION },
    left: { look: 'apex', flip: true, liana: STATION },
    right: { look: 'apex', flip: false, liana: STATION },
  });
});

test('GDD-WLD-19 after Quit to title the lianas are drawn at rest', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard test');
  await open(page, isMobile);
  // Hanging near the forward turn, the last step's swing well off straight down.
  await page.evaluate((i) => {
    const d = window.__PONCHO__!;
    d.pause(true);
    d.hangOn(i, 28, 1);
    d.step(1);
  }, STATION);
  // Quit to title from the pause menu: Down twice, through Settings, and Enter (GDD-UI-02).
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().shown);
  for (const want of ['settings', 'quit'] as const) {
    await page.keyboard.press('ArrowDown');
    await page.waitForFunction((w) => window.__PONCHO__!.pauseDrawn().menu.chosen === w, want);
  }
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().shown);
  // A fresh run behind the title: drawn between two steps, every liana is at rest, none half way back from the swing before.
  const drawn = await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.drawAt(0.5);
    return d.lianas().map((l) => ({ phase: l.phase, grip: l.drawn.grip }));
  });
  drawn.forEach((l, i) => {
    const def = LAB_4L_LIANAS[i]!;
    expect(l.phase, `${i}`).toBe('free');
    expect(Math.abs(l.grip.x - def.x), `${i}`).toBeLessThan(0.01);
    expect(Math.abs(l.grip.y - def.y - def.length), `${i}`).toBeLessThan(0.01);
  });
});

test('GDD-WLD-19 the game\'s own frames draw the grip at Poncho\'s top middle', async ({ page, isMobile }) => {
  // The frames come a whole number of steps apart (the display's beat, or the 5-step cap on a slow machine, where every frame adds exactly 5
  // steps), so the part of a step each frame is drawn at stays where the load left it, often at the step itself, where the blend proves
  // nothing. So the stepper's remainder is set to half a step once he hangs (`setStepRemainder`), and the frames after are drawn half way
  // between two steps on any machine; it is set again after each frame read, since the browser's coarsened frame times, a hair over or
  // under 5 steps at the cap, would otherwise wear it down by a little each frame. A shift of the frames' clock would be lost in a capped
  // frame (L-042).
  type Frame = { dx: number; dy: number; bx: number; liana: number | undefined; k: number | undefined; drawnX: number };
  await open(page, isMobile);
  await page.evaluate((i) => {
    window.__PONCHO__!.hangOn(i, 0, 1);
    window.__PONCHO__!.setStepRemainder(0.5);
  }, STATION);
  // L-073: the frames sampled in the page, one round trip. The first two are left out: one may be drawn before the remainder was set.
  const frames = await page.evaluate(
    ([i, h]) =>
      new Promise<Frame[]>((done) => {
        const out: Frame[] = [];
        let skip = 2;
        const sample = () => {
          if (skip-- > 0) return requestAnimationFrame(sample);
          const d = window.__PONCHO__!;
          const body = d.bodyPose();
          const l = d.lianas()[i!]!;
          const grip = l.drawn.grip;
          out.push({ dx: body.x - grip.x, dy: body.y - h! - grip.y, bx: body.x - d.state().x, liana: d.state().liana, k: l.k, drawnX: grip.x });
          d.setStepRemainder(0.5);
          if (out.length < 45) requestAnimationFrame(sample);
          else done(out);
          return 0;
        };
        requestAnimationFrame(sample);
      }),
    [STATION, HITBOX.height],
  );
  // Most frames drawn away from the latest step: half a step of the grip's motion is over 0.5 px but near the turns. A frame drawn at the
  // step before passes this too; the halfway check below fails it.
  const between = frames.filter((f) => Math.abs(f.bx) > 0.5).length;
  test.info().annotations.push({ type: 'between', description: `${between} of ${frames.length} frames between steps` });
  expect(between * 2).toBeGreaterThan(frames.length);
  // And half way, not at either step: where the grip moves over 1 px in the step, the drawn grip is half way from the step before's to this one's.
  const def = LAB_4L_LIANAS[STATION]!;
  const halfway = frames.flatMap((f) => {
    const was = gripAt(def, { phase: 'held', k: (f.k! + LIANA.periodSteps - 1) % LIANA.periodSteps, dir: 1 }).x;
    const now = gripAt(def, { phase: 'held', k: f.k!, dir: 1 }).x;
    return Math.abs(now - was) > 1 ? [(f.drawnX - was) / (now - was)] : [];
  });
  expect(halfway.length).toBeGreaterThan(frames.length / 2);
  for (const alpha of halfway) expect(Math.abs(alpha - 0.5)).toBeLessThan(0.1);
  for (const f of frames) {
    expect(f.liana).toBe(STATION);
    expect(Math.abs(f.dx)).toBeLessThan(0.05);
    expect(Math.abs(f.dy)).toBeLessThan(0.05);
  }
});

test('GDD-WLD-19 hung from the floor he is in the air, facing the way given, in the apex frame', async ({ page, isMobile }) => {
  await open(page, isMobile);
  const read = await page.evaluate(
    ([i, x, y]) => {
      const d = window.__PONCHO__!;
      d.pause(true);
      d.teleport(x!, y! - 1);
      d.step(20);
      const standing = { grounded: d.state().grounded, facing: d.state().facing };
      d.hangOn(i!, 10, -1);
      d.step(1);
      return { standing, hung: { grounded: d.state().grounded, facing: d.state().facing, look: d.ponchoSprite().look, liana: d.state().liana } };
    },
    [STATION, LAB_4L_LIANAS[STATION]!.x, FLOOR_Y],
  );
  expect(read).toEqual({ standing: { grounded: true, facing: 1 }, hung: { grounded: false, facing: -1, look: 'apex', liana: STATION } });
});

test('GDD-WLD-19 the respawn step draws every liana at rest, not slid from the life lost', async ({ page, isMobile }) => {
  await open(page, isMobile);
  const def = LAB_4L_LIANAS[STATION]!;
  const read = await page.evaluate(
    ([i, x, below]) => {
      const d = window.__PONCHO__!;
      d.pause(true);
      d.hangOn(i!, 28, 1);
      d.step(1);
      // Off the liana and below the level: a life lost while it still swings.
      d.teleport(x!, below!);
      for (let n = 0; n < 60 && d.phase() !== 'respawning'; n++) d.step(1);
      const waiting = { phase: d.phase(), liana: d.lianas()[i!]!.phase };
      for (let n = 0; n < 600 && d.phase() !== 'playing'; n++) d.step(1);
      d.drawAt(0.5);
      const l = d.lianas()[i!]!;
      return { waiting, phase: d.phase(), grip: l.drawn.grip, end: l.drawn.vineEnd };
    },
    [STATION, def.x, LAB_4L_ROWS.length * TILE + 40], // 40 px under the level's bottom edge
  );
  expect(read.waiting.phase).toBe('respawning');
  expect(read.waiting.liana).not.toBe('free');
  expect(read.phase).toBe('playing');
  for (const p of [read.grip, read.end]) {
    expect(Math.abs(p.x - def.x)).toBeLessThan(0.01);
    expect(Math.abs(p.y - def.y - def.length)).toBeLessThan(0.01);
  }
});

test('GDD-WLD-19 a liana a test hook takes him off settles and is free again', async ({ page, isMobile }) => {
  await open(page, isMobile);
  const read = await page.evaluate(
    ([i, x, y]) => {
      const d = window.__PONCHO__!;
      d.pause(true);
      // Hung on another liana: the first settles.
      d.hangOn(i!, 10, 1);
      d.step(1);
      d.hangOn(i! + 1, 10, 1);
      const settling = d.lianas()[i!]!.phase;
      d.step(70);
      const afterHang = d.lianas()[i!]!.phase;
      // Teleported off it: it settles too.
      d.hangOn(i!, 10, 1);
      d.step(1);
      d.teleport(x!, y!);
      d.step(70);
      return { settling, afterHang, afterTeleport: d.lianas()[i!]!.phase, other: d.lianas()[i! + 1]!.phase };
    },
    [STATION, (LAB_4L_LIANAS[0]!.x + LAB_4L_LIANAS[1]!.x) / 2, FLOOR_Y - 1], // on the floor between the first two stations
  );
  expect(read).toEqual({ settling: 'settling', afterHang: 'free', afterTeleport: 'free', other: 'free' });
});
