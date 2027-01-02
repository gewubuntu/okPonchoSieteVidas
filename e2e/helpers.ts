import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import type { Page } from '@playwright/test';
import type { MapDebug } from '../src/scenes/MapScene';
import type { PonchoDebug } from '../src/scenes/PlayScene';
import type { RunState } from '../src/sim/run';

declare global {
  interface Window {
    __PONCHO__?: PonchoDebug;
    __PONCHO_MAP__?: MapDebug;
  }
}

/**
 * Opens the game on the title screen (GDD-UI-02), waits for the dev debug hook and returns the errors seen so far. `path` is the
 * address: the sandbox by default, which every playtest but those for 0-1 uses; `/` opens level 0-1.
 */
export async function openGame(page: Page, path = '/?level=sandbox'): Promise<string[]> {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(path);
  await page.waitForFunction(() => window.__PONCHO__ !== undefined);
  return errors;
}

/**
 * Opens the game (the sandbox, or the address given) and starts the level from the title screen with Enter, which is no game button, so
 * nothing counts as held. Enter picks the chosen row: with a saved run (GDD-PRG-02) that is "Continue", so a test that seeds one presses
 * Down first to start the level itself.
 */
export async function boot(page: Page, path = '/?level=sandbox'): Promise<string[]> {
  const errors = await openGame(page, path);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => !window.__PONCHO__!.titleDrawn().shown);
  return errors;
}

/**
 * Colours of the pixels at some virtual-pixel positions, read from a real screenshot of the page (the picture the player
 * sees), not from what the scene says it drew.
 */
export async function pixelsAt(page: Page, points: { x: number; y: number }[]): Promise<{ r: number; g: number; b: number }[]> {
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480; // CSS px per virtual px
  const png = await page.screenshot();
  return page.evaluate(
    async ({ b64, spots }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      const scale = img.width / window.innerWidth; // screenshot pixels per CSS pixel
      return spots.map(({ x, y }) => {
        const [r, g, b] = ctx.getImageData(Math.round(x * scale), Math.round(y * scale), 1, 1).data;
        return { r: r!, g: g!, b: b! };
      });
    },
    { b64: png.toString('base64'), spots: points.map((p) => ({ x: box.x + p.x * k, y: box.y + p.y * k })) },
  );
}

/**
 * GDD-LIFE-05: after the last life, waits for the Siete vidas gastadas screen to take presses (its prompt shows after 1.0 s)
 * and presses jump to restart the world.
 */
export async function passGameOver(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__PONCHO__!.gameOverDrawn().prompt);
  await page.keyboard.press('Space');
}

/** How red a pixel is: the fill is 185 red against 66 blue, the background 27 against 54. */
export const red = (c: { r: number; g: number; b: number }) => c.r - c.b;

/** Taps (touch) or clicks (mouse) a point given in game px. */
export async function tapAt(page: Page, x: number, y: number, touch: boolean): Promise<void> {
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480;
  if (touch) await page.touchscreen.tap(box.x + x * k, box.y + y * k);
  else await page.mouse.click(box.x + x * k, box.y + y * k);
}

/**
 * GDD-PRG-02: a save with these settings (the rest read as the defaults), put in the browser's storage before the page loads, as a player's
 * own earlier save would be; on every load of the page, a reload too. The game opens with the slide stick (GDD-CTL-03, GDD-UI-02, the Movement
 * row), whose demonstration plays until the player has learned it: with `stickTaught: true` they have, and with `BUTTONS` they picked the arrow buttons.
 */
export async function seedSettings(page: Page, settings: Record<string, string | number | boolean>): Promise<void> {
  await page.addInitScript(([key, text]) => localStorage.setItem(key, text), ['poncho-siete-vidas', JSON.stringify({ version: 1, settings })] as const);
}

/** The saved settings of a player who picked Buttons on the Movement row (GDD-UI-02, GDD-PRG-02): the left and right touch buttons in place of the slide stick, the default (GDD-CTL-03). */
export const BUTTONS = { movement: 'buttons', buttonsPicked: true } as const;

/** `boot` for that player. */
export async function bootWithButtons(page: Page, path?: string): Promise<string[]> {
  await seedSettings(page, BUTTONS);
  return boot(page, path);
}

/**
 * GDD-CTL-03: waits until the slide stick's demonstration is drawn at a step of its cycle from `from` to `to`, and freezes the game on it in the
 * same look (`pause(true)`), for a picture or a reading of it; returns the step. `pause(false)` lets it go on. Give it a stretch longer than a
 * slow frame (the thumb's 42 steps at full speed), not one step (L-042).
 */
export async function holdDemo(page: Page, from: number, to: number): Promise<number> {
  const held = await page.waitForFunction(
    ([a, b]) => {
      const at = window.__PONCHO__!.touch().demo;
      if (at === null || at < a || at > b) return null;
      window.__PONCHO__!.pause(true);
      return { at };
    },
    [from, to] as const,
  );
  return (await held.jsonValue())!.at;
}

/** What `flicks` read on each frame. */
export type FlickFrame = { demo: number | null; stick: number; highlighted: string | null };

/**
 * GDD-CTL-03: a finger that lands on the page at `down` (CSS px), slides to `to` in the same task and lifts on the first frame that shows its push,
 * once for each of `gaps`, with that many frames after its lift. Returns every frame's reading, from two frames before the first landing on. The
 * push is seen on one frame alone, so it teaches the player nothing (`stickLesson`), however slow the frames are (L-042).
 */
export function flicks(page: Page, down: { x: number; y: number }, to: { x: number; y: number }, gaps: number[]): Promise<FlickFrame[]> {
  return page.evaluate(
    ({ down: from, to: end, gaps: waits }) =>
      new Promise<FlickFrame[]>((done) => {
        const canvas = document.querySelector('canvas')!;
        const send = (type: string, p: { x: number; y: number }) =>
          canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 9, pointerType: 'touch', isPrimary: true, clientX: p.x, clientY: p.y }));
        const out: FlickFrame[] = [];
        let landAt = 2; // the frame read on which the finger lands next
        let lifts = 0;
        let held = false;
        const tick = () => {
          const t = window.__PONCHO__!.touch();
          out.push({ demo: t.demo, stick: t.stick, highlighted: t.highlighted });
          if (out.length >= 600) return done(out);
          if (held && t.stick !== 0) {
            send('pointerup', end);
            held = false;
            landAt = out.length + waits[lifts]!;
            lifts++;
          } else if (!held && out.length === landAt) {
            if (lifts === waits.length) return done(out);
            send('pointerdown', from);
            send('pointermove', end);
            held = true;
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
    { down, to, gaps },
  );
}

/** Starts the level the way the device does: Enter on a desktop, a tap off the menu rows on a phone. Returns the console errors seen from the load on, as `openGame` does. */
export async function start(page: Page, isMobile: boolean, path = '/'): Promise<string[]> {
  const errors = await openGame(page, path);
  if (isMobile) await tapAt(page, 240, 60, true);
  else await page.keyboard.press('Enter');
  await page.waitForFunction(() => !window.__PONCHO__!.titleDrawn().shown);
  return errors;
}

/** What `stepUntil` waits for, checked before each step: the phase reached, the phase left, or Poncho's body drawn. */
export type StepGoal = { phase: RunState['phase'] } | { phaseNot: RunState['phase'] } | { bodyVisible: true };

/**
 * Steps the paused game one step at a time, in the page, until `goal` holds (checked before each step) or `max` steps have run, and
 * returns how many it took. One round trip however slow the frames are (L-042): a loop of one `step(1)` call per step, each with a read
 * of the state between, takes a round trip each and times out where the frames are slow. The caller checks the goal was reached.
 */
export function stepUntil(page: Page, goal: StepGoal, max: number, input: { move: number; jumpHeld: boolean } = { move: 0, jumpHeld: false }): Promise<number> {
  return page.evaluate(
    ({ goal: g, max: limit, input: held }) => {
      const d = window.__PONCHO__!;
      const reached = () => ('phase' in g ? d.phase() === g.phase : 'phaseNot' in g ? d.phase() !== g.phaseNot : d.bodyVisible());
      let n = 0;
      while (n < limit && !reached()) {
        d.step(1, held);
        n++;
      }
      return n;
    },
    { goal, max, input },
  );
}

/** GDD-UI-02: waits for the level clear screen's results menu to be drawn, which is from the screen's first 1.0 s (60 steps) on. */
export const waitForResults = (page: Page) => page.waitForFunction(() => window.__PONCHO__!.phase() === 'clear' && window.__PONCHO__!.clearDrawn().menu.shown);

/** The middle of a results menu row on the page, in CSS px, for a tap, a click or a held finger. */
export async function resultsRowCentre(page: Page, item: 'next' | 'retry' | 'map'): Promise<{ x: number; y: number }> {
  const row = (await page.evaluate(() => window.__PONCHO__!.resultsMenu())).find((r) => r.item === item)!;
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480;
  return { x: box.x + (row.x + row.w / 2) * k, y: box.y + (row.y + row.h / 2) * k };
}

/**
 * GDD-BOS-02: steps the paused game one step at a time, in the page, until the boss is in `mode` (checked before each step) or `max` steps
 * have run, and returns how many it took (one round trip, L-042). The caller checks the mode was reached.
 */
export function stepToBossMode(page: Page, mode: string, max = 1000): Promise<number> {
  return page.evaluate(
    ({ m, n }) => {
      const d = window.__PONCHO__!;
      let i = 0;
      while (i < n && d.boss()?.mode !== m) {
        d.step(1);
        i++;
      }
      return i;
    },
    { m: mode, n: max },
  );
}

/**
 * GDD-BOS-03: steps the paused game one step at a time, in the page, until La Estrella is in `mode` (checked before each step) or `max`
 * steps have run, and returns how many it took (one round trip, L-042). The caller checks the mode was reached.
 */
export function stepToEstrellaMode(page: Page, mode: string, max = 1000): Promise<number> {
  return page.evaluate(
    ({ m, n }) => {
      const d = window.__PONCHO__!;
      let i = 0;
      while (i < n && d.estrella()?.mode !== m) {
        d.step(1);
        i++;
      }
      return i;
    },
    { m: mode, n: max },
  );
}

/**
 * GDD-BOS-03: in the paused game, with La Estrella hanging over the left awning and Poncho on the floor under her, a jump held through its
 * landing on the awning: the tier 1 rebound bumps her (GDD-WLD-10). One step with jump up first, so the hold is a new press (L-048).
 * Steps until her hits go up (the step of the hit is the last) or 80 steps have run, and returns her hits.
 */
export function bumpEstrella(page: Page): Promise<number> {
  return page.evaluate(() => {
    const d = window.__PONCHO__!;
    const before = d.estrella()!.hits;
    d.step(1);
    for (let i = 0; i < 80 && d.estrella()!.hits === before; i++) d.step(1, { move: 0, jumpHeld: true });
    return d.estrella()!.hits;
  });
}

/**
 * GDD-BOS-03: steps the paused game one step at a time, in the page, until La Estrella has torn the middle awning away (`estrella().tore`,
 * checked before each step) or `max` steps have run, and returns how many it took (one round trip, L-042). The caller checks she tore it.
 */
export function stepToEstrellaTear(page: Page, max = 400): Promise<number> {
  return page.evaluate((n) => {
    const d = window.__PONCHO__!;
    let i = 0;
    while (i < n && !d.estrella()?.tore) {
      d.step(1);
      i++;
    }
    return i;
  }, max);
}

/**
 * GDD-BOS-03: in the paused game, in her phase 3, a hit the way the arena's bot makes it: Poncho waits on the end of the left cordel at
 * x 205, clear of her first drop at x 240, which tears the middle awning away; once she hangs and her sway brings her within 21 px
 * across, a cordel jump bumps her (`bumpEstrella`). Returns her hits.
 */
export async function phase3Hit(page: Page): Promise<number> {
  await page.evaluate(() => {
    const d = window.__PONCHO__!;
    d.teleport(205, 136);
    for (let i = 0; i < 400 && !(d.estrella()!.mode === 'hang' && Math.abs(d.estrella()!.x - 205) < 21); i++) d.step(1);
  });
  return bumpEstrella(page);
}

/**
 * GDD-ART-04: a sprite sheet's pixels, read from its PNG under `assets/sprites/` as the game loads it (scripts/art/png.mjs writes 8-bit RGBA
 * rows, each with filter byte 0), so a pixel test can find where a frame has a colour without copying the drawing. '#RRGGBB', or null where
 * it is clear; `alpha`, how much of what is behind it a pixel covers, 0 to 255.
 */
export function readSheet(file: string): { width: number; height: number; at: (x: number, y: number) => string | null; alpha: (x: number, y: number) => number } {
  const png = readFileSync(new URL(`../assets/sprites/${file}`, import.meta.url));
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  const data: Buffer[] = [];
  for (let at = 8; at < png.length; ) {
    const length = png.readUInt32BE(at);
    if (png.toString('ascii', at + 4, at + 8) === 'IDAT') data.push(png.subarray(at + 8, at + 8 + length));
    at += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(data));
  const stride = 1 + width * 4;
  return {
    width,
    height,
    alpha: (x, y) => raw[y * stride + 1 + x * 4 + 3]!,
    at: (x, y) => {
      const i = y * stride + 1 + x * 4;
      if (raw[i + 3] === 0) return null;
      return `#${[raw[i]!, raw[i + 1]!, raw[i + 2]!].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
    },
  };
}

/**
 * The places in frame `frame` of a sheet of `w` x `h` game px frames (in rows as wide as the sheet) where a square `size` game px across is all of `colour` (one
 * colour, or any of several) and, with `not`, frame `not` is clear there: the middle of each, in game px from the frame's middle, for a
 * frame shown facing right.
 */
export function spotsIn(sheet: ReturnType<typeof readSheet>, w: number, h: number, frame: number, colour: string | readonly string[], { size = 2, not }: { size?: number; not?: number } = {}): { dx: number; dy: number }[] {
  const colours: readonly (string | null)[] = typeof colour === 'string' ? [colour] : colour;
  const k = 4; // ART_SCALE: art px a game px
  const [fw, fh, n] = [w * k, h * k, size * k];
  const cols = Math.floor(sheet.width / fw);
  const at = (f: number, x: number, y: number) => sheet.at((f % cols) * fw + x, Math.floor(f / cols) * fh + y);
  const out: { dx: number; dy: number }[] = [];
  for (let y = 0; y + n <= fh; y += 2) {
    for (let x = 0; x + n <= fw; x += 2) {
      let ok = true;
      for (let j = 0; j < n && ok; j++) for (let i = 0; i < n && ok; i++) {
        if (!colours.includes(at(frame, x + i, y + j))) ok = false;
        else if (not !== undefined && at(not, x + i, y + j) !== null) ok = false;
      }
      if (ok) out.push({ dx: (x + n / 2 - fw / 2) / k, dy: (y + n / 2 - fh / 2) / k });
    }
  }
  return out;
}

/** Whether a point (game px) lies clear of the phone's touch buttons, with a margin (L-018). */
export async function clearOfButtons(page: Page, points: { x: number; y: number }[], margin = 3): Promise<{ x: number; y: number }[]> {
  const { buttons } = await page.evaluate(() => window.__PONCHO__!.touch());
  return points.filter((p) => !buttons.some((b) => p.x > b.x - margin && p.x < b.x + b.w + margin && p.y > b.y - margin && p.y < b.y + b.h + margin));
}

/** Whether a pixel is near a '#RRGGBB' colour, give or take a little for the screen's scaling. */
export const nearHex = (c: { r: number; g: number; b: number }, hex: string, by = 24) => [1, 3, 5].every((i, k) => Math.abs([c.r, c.g, c.b][k]! - parseInt(hex.slice(i, i + 2), 16)) <= by);

/** What `drawnGap` compares of a box: its sides, or for the slide stick its centre, since its idle drawing is smaller than its box and round the same centre. */
const compared = (b: { id: string; x: number; y: number; w: number; h: number }) => (b.id === 'stick' ? [b.x + b.w / 2, b.y + b.h / 2] : [b.x, b.y, b.w, b.h]);

/**
 * GDD-CTL-03: how far, in game px, the buttons' bodies as the page shows them (`drawnBoxes`) are from the boxes they were laid out in
 * (`buttons`, the drawn ones, in drawing order): the largest gap on any side of any box (of the slide stick's, between the centres),
 * `Infinity` if the two lists name other buttons.
 */
export function drawnGap(touch: { buttons: readonly { id: string; x: number; y: number; w: number; h: number }[]; drawn: readonly string[]; drawnBoxes: readonly { id: string; x: number; y: number; w: number; h: number }[] }): number {
  const laid = touch.drawn.map((id) => touch.buttons.find((b) => b.id === id));
  if (touch.drawnBoxes.length !== laid.length || laid.some((b, i) => b?.id !== touch.drawnBoxes[i]!.id)) return Infinity;
  return Math.max(0, ...laid.flatMap((b, i) => compared(b!).map((v, n) => Math.abs(v - compared(touch.drawnBoxes[i]!)[n]!))));
}

/** A touch button's box on the page in CSS px (GDD-CTL-03 places the buttons in CSS px from the safe area's edges, so a test reads them there). */
export async function buttonCss(page: Page, id: string): Promise<{ left: number; right: number; top: number; bottom: number }> {
  return page.evaluate((want) => {
    const c = document.querySelector('canvas')!.getBoundingClientRect();
    const k = c.width / 480;
    const b = window.__PONCHO__!.touch().buttons.find((x) => x.id === want)!;
    return { left: c.left + b.x * k, right: c.left + (b.x + b.w) * k, top: c.top + b.y * k, bottom: c.top + (b.y + b.h) * k };
  }, id);
}

/**
 * GDD-CTL-03: hides the touch buttons' layer, for a test of the picture under them (L-018): `pixelsAt` reads the page as the player sees it, and
 * the touch controls lie over the picture's bottom corners, where Poncho starts a level. Only the layer's own `visibility` is changed, so what the
 * game says is drawn (`touch().visible`, `drawn`) stays as it was.
 */
export const hideButtons = (page: Page) => page.evaluate(() => document.querySelector<SVGElement>('svg.touch-buttons')?.style.setProperty('visibility', 'hidden'));

/** A level's saved progress (GDD-PRG-02): how many of its 50 hilos, or null for a level with none; its medal and best time in seconds, or neither where it was never cleared. */
const saved = (hilos: number | null, medal: 'bronze' | 'silver' | 'gold' | null = null, best = 0) => ({
  hilos: hilos === null ? '' : `${'1'.repeat(hilos)}${'0'.repeat(50 - hilos)}`, medal, bestSteps: medal === null ? null : best * 60, cleared: medal !== null,
});
const WORLD1 = { '0-1': saved(50, 'gold', 58), '1-1': saved(50, 'gold', 161), '1-2': saved(50, 'silver', 187), '1-3': saved(38, 'bronze', 232), '1-4': saved(null, 'gold', 46) };
const WORLD2 = { '2-1': saved(50, 'silver', 200), '2-2': saved(44, 'bronze', 245), '2-3': saved(31, 'bronze', 288), '2-4': saved(null, 'silver', 72) };

/**
 * GDD-UI-07: saved games for the world map. `start`: the tutorial played, the game at 1-1. `middle`: World 1 cleared and 2-1, the game at 2-2 with
 * 5 lives. `finished`: every level cleared, the game at 3-1 again.
 */
export const MAP_SAVES = {
  start: { progress: { tutorialPlayed: true }, levels: { '0-1': saved(27, 'bronze', 96) } },
  middle: { progress: { tutorialPlayed: true, worldLives: { 1: 6, 2: 5 }, worldAt: { 1: '1-1', 2: '2-2' } }, levels: { ...WORLD1, '2-1': WORLD2['2-1'], '2-2': saved(17) } },
  finished: {
    progress: { tutorialPlayed: true, worldLives: { 1: 6, 2: 5, 3: 4 }, worldAt: { 1: '1-1', 2: '2-1', 3: '3-1' } },
    levels: { ...WORLD1, ...WORLD2, '3-1': saved(50, 'silver', 250), '3-2': saved(42, 'bronze', 276), '3-3': saved(29, 'bronze', 321), '3-4': saved(null, 'gold', 94) },
  },
} as const;

/** Puts one of those games in the browser's storage before the page loads, unless a save is there already (a reload keeps what was played since). */
export async function seedMapSave(page: Page, which: keyof typeof MAP_SAVES, settings: Record<string, string | number | boolean> = {}): Promise<void> {
  const text = JSON.stringify({ version: 1, settings: { ...settings }, ...MAP_SAVES[which] });
  await page.addInitScript(([key, value]) => localStorage.getItem(key!) ?? localStorage.setItem(key!, value!), ['poncho-siete-vidas', text]);
}

/** Two frames of the game's own loop: it has read what was pressed and drawn it. */
export const twoFrames = (page: Page) => page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));

/** GDD-UI-02, GDD-UI-07: picks "Map" on the title the way the device does, keys on a desktop and a tap on a phone, and waits for the world map. */
export async function openMap(page: Page, isMobile: boolean): Promise<void> {
  await pickMapRow(page, isMobile);
  await onMap(page);
}

/** Picks "Map" on the title menu, without waiting for the map. */
export async function pickMapRow(page: Page, isMobile: boolean): Promise<void> {
  if (isMobile) {
    const row = (await page.evaluate(() => window.__PONCHO__!.titleMenu())).find((r) => r.item === 'map')!;
    await tapAt(page, row.x + row.w / 2, row.y + row.h / 2, true);
  } else {
    while ((await page.evaluate(() => window.__PONCHO__!.titleDrawn().menu.chosen)) !== 'map') {
      await page.keyboard.press('ArrowDown');
      await twoFrames(page);
    }
    await page.keyboard.press('Enter');
  }
}

/** GDD-UI-07: waits until the world map is up. */
export const onMap = (page: Page) => page.waitForFunction(() => window.__PONCHO_MAP__ !== undefined);

/** GDD-UI-07: goes along the open stops to `id` by the arrow key, a frame at a time, and waits until he has walked there. */
export async function walkTo(page: Page, id: string, key: 'ArrowLeft' | 'ArrowRight'): Promise<void> {
  const at = () => page.evaluate(() => window.__PONCHO_MAP__!.state().at);
  for (let i = 0; i < 14 && (await at()) !== id; i++) {
    await page.keyboard.press(key);
    await twoFrames(page);
  }
  await page.waitForFunction((want) => window.__PONCHO_MAP__!.state().at === want && !window.__PONCHO_MAP__!.moving().walking && window.__PONCHO_MAP__!.moving().stageX === 0, id);
}

/** GDD-UI-02, GDD-UI-07: leaves the level with the pause menu: Escape, Down twice and Enter on "Map", and waits for the world map. It works under the debug pause too, which it leaves as it is. */
export async function leaveForMap(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().shown);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.chosen === 'map');
  await page.keyboard.press('Enter');
  await onMap(page);
}

/** GDD-UI-07: from the world map back to the title, by Escape. */
export async function mapToTitle(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__PONCHO_MAP__ === undefined && window.__PONCHO__?.titleDrawn().shown === true);
}

/** From a level by the pause menu's "Map" and the map's "Back" to the title. */
export async function quitToTitle(page: Page): Promise<void> {
  await leaveForMap(page);
  await mapToTitle(page);
}

/** GDD-UI-02, GDD-UI-07: from a level's clear screen, its results menu open on "Next level", by "Map" and the map's "Back" to the title. */
export async function clearToTitle(page: Page): Promise<void> {
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__PONCHO__!.clearDrawn().menu.chosen === 'map');
  await page.keyboard.press('Enter');
  await onMap(page);
  await mapToTitle(page);
}

/** GDD-UI-07: from the title, by "Map" and the arrow keys, to the level `id`, played there: the current game, or a replay (GDD-PRG-02). `key` is the way to it from where the map opens. */
export async function playFromMap(page: Page, id: string, key: 'ArrowLeft' | 'ArrowRight' = 'ArrowLeft'): Promise<void> {
  await openMap(page, false);
  await walkTo(page, id, key);
  await page.keyboard.press('Enter');
  await page.waitForFunction((want) => window.__PONCHO__?.level() === want && !window.__PONCHO__.titleDrawn().shown, id);
}
