// Screenshots of the settings screen for visual review. Run with `npm run shots`; images land in shots/ (not committed).
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { boot, BUTTONS, holdDemo, openGame, seedSettings, start, stepUntil } from '../helpers';

const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.waitForTimeout(150);
  await page.screenshot({ path: `shots/${name}-${info.project.name.replace('shots-', '')}.png` });
};
// A key event on the window, so the phone project, which has a keyboard too, takes the same path.
const press = (page: Page, code: string, keyCode: number) => page.evaluate(({ c, k }) => window.dispatchEvent(new KeyboardEvent('keydown', { code: c, keyCode: k, bubbles: true })), { c: code, k: keyCode });
const chosen = (page: Page, row: string) => page.waitForFunction((r) => window.__PONCHO__!.settingsDrawn().chosen === r, row);
// Touch, for the scenarios only the phone takes (L-045): a tap at a point in game px, on a touch button, or on a pause menu row.
const tap = async (page: Page, x: number, y: number) => {
  const box = (await page.locator('canvas').boundingBox())!;
  const k = box.width / 480;
  await page.touchscreen.tap(box.x + x * k, box.y + y * k);
};
const tapPause = async (page: Page) => {
  const b = (await page.evaluate(() => window.__PONCHO__!.touch())).buttons.find((x) => x.id === 'pause')!;
  await tap(page, b.x + b.w / 2, b.y + b.h / 2);
};
const tapPauseSettings = async (page: Page) => {
  const r = (await page.evaluate(() => window.__PONCHO__!.pauseMenu())).find((x) => x.item === 'settings')!;
  await tap(page, r.x + r.w / 2, r.y + r.h / 2);
};

// GDD-UI-02 the Movement row (GDD-CTL-03: Buttons or the slide stick, the default). The level is started the device's way and the row reached as a
// player does (L-045): on a desktop Escape, Settings and Down to the row, then Left and Right; on a phone the pause button, the pause menu's
// Settings row and a tap on the row's right half (at Stick it only chooses the row), then taps on its halves.
const movementRow = (page: Page) => page.evaluate(() => window.__PONCHO__!.settingsDrawn().rows.find((r) => r.item === 'movement'));
async function openOnMovement(page: Page, isMobile: boolean): Promise<void> {
  await start(page, isMobile, '/?level=sandbox');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10 && window.__PONCHO__!.state().grounded);
  if (isMobile) {
    await tapPause(page);
    await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
    await tapPauseSettings(page);
    await chosen(page, 'master');
    await tapMovement(page, 'right');
  } else {
    await press(page, 'Escape', 27);
    await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().shown);
    await press(page, 'ArrowDown', 40);
    await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.chosen === 'settings');
    await press(page, 'Enter', 13);
    await chosen(page, 'master');
    for (const row of ['effects', 'language', 'buttonOpacity', 'layout', 'movement']) {
      await press(page, 'ArrowDown', 40);
      await chosen(page, row);
    }
  }
  await chosen(page, 'movement');
}
/** A tap on a half of the Movement row (the phone). */
async function tapMovement(page: Page, side: 'left' | 'right'): Promise<void> {
  const r = (await page.evaluate(() => window.__PONCHO__!.settingsMenu())).find((x) => x.item === 'movement')!;
  await tap(page, r.x + r.w * (side === 'left' ? 0.25 : 0.75), r.y + r.h / 2);
}
/** One step of the Movement row the device's way, and the wait for the touch controls to be in that mode. */
async function stepMovement(page: Page, isMobile: boolean, to: 'stick' | 'buttons'): Promise<void> {
  if (isMobile) await tapMovement(page, to === 'stick' ? 'right' : 'left');
  else await press(page, to === 'stick' ? 'ArrowRight' : 'ArrowLeft', to === 'stick' ? 39 : 37);
  await page.waitForFunction((m) => window.__PONCHO__!.settings().movement === m && window.__PONCHO__!.touch().mode === m, to);
}

test('GDD-UI-02 the settings screen from the pause menu, after changes, and Back chosen', async ({ page }, info) => {
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10 && window.__PONCHO__!.state().grounded);
  await press(page, 'Escape', 27);
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().shown);
  await press(page, 'ArrowDown', 40);
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.chosen === 'settings');
  await press(page, 'Enter', 13);
  await chosen(page, 'master');
  expect(await page.evaluate(() => window.__PONCHO__!.settingsDrawn())).toMatchObject({ shown: true, from: 'pause', chosen: 'master' });
  await shot(page, info, 'settings-pause-master');
  for (let v = 9; v >= 6; v--) {
    await press(page, 'ArrowLeft', 37);
    await page.waitForFunction((w) => window.__PONCHO__!.settings().master === w, v);
  }
  await press(page, 'ArrowDown', 40);
  await chosen(page, 'effects');
  await shot(page, info, 'settings-pause-changed');
  await press(page, 'ArrowDown', 40);
  await chosen(page, 'language');
  await press(page, 'ArrowDown', 40);
  await chosen(page, 'buttonOpacity');
  await press(page, 'ArrowDown', 40);
  await chosen(page, 'layout');
  await press(page, 'ArrowDown', 40);
  await chosen(page, 'movement');
  await press(page, 'ArrowDown', 40);
  await chosen(page, 'shake');
  await press(page, 'ArrowDown', 40);
  await chosen(page, 'back');
  expect(await page.evaluate(() => window.__PONCHO__!.settings())).toEqual({ master: 6, effects: 10, language: 'en', buttonOpacity: 'medium', layout: 'standard', movement: 'stick', shake: 'on' });
  await shot(page, info, 'settings-pause-back');
});

// GDD-UI-02, "Scrolling": the seventh row, Screen shake, set to Off (the screen shows it on a desktop and a phone alike).
test('GDD-UI-02 the settings screen with Screen shake chosen and Off', async ({ page }, info) => {
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10 && window.__PONCHO__!.state().grounded);
  await press(page, 'Escape', 27);
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().shown);
  await press(page, 'ArrowDown', 40);
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.chosen === 'settings');
  await press(page, 'Enter', 13);
  await chosen(page, 'master');
  for (const row of ['effects', 'language', 'buttonOpacity', 'layout', 'movement', 'shake']) {
    await press(page, 'ArrowDown', 40);
    await chosen(page, row);
  }
  await press(page, 'ArrowRight', 39);
  await page.waitForFunction(() => window.__PONCHO__!.settings().shake === 'off' && window.__PONCHO__!.settingsDrawn().rows.find((r) => r.item === 'shake')?.value === 'Off');
  expect(await page.evaluate(() => window.__PONCHO__!.settingsDrawn())).toMatchObject({ shown: true, from: 'pause', chosen: 'shake' });
  await shot(page, info, 'settings-shake-off');
});

// The landscape phone's list scrolled to Back with the up arrow drawn, reached by touch as a phone player does (L-045): the pause button,
// the pause menu's Settings row, then the down arrow twice, each tap bringing one row into view and choosing it: Screen shake, then Back.
test('GDD-UI-02 the settings list scrolled to Back on a landscape phone, with the up arrow', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await start(page, isMobile);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await tapPause(page);
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
  await tapPauseSettings(page);
  await chosen(page, 'master');
  expect((await page.evaluate(() => window.__PONCHO__!.settingsScroll())).arrows.map((a) => a.dir)).toEqual(['below']);
  await shot(page, info, 'settings-top');
  const down = (await page.evaluate(() => window.__PONCHO__!.settingsScroll())).arrows[0]!;
  await tap(page, down.tap.x + down.tap.w / 2, down.tap.y + down.tap.h / 2);
  await chosen(page, 'shake');
  await tap(page, down.tap.x + down.tap.w / 2, down.tap.y + down.tap.h / 2); // the down arrow stays in its place
  await chosen(page, 'back');
  expect(await page.evaluate(() => window.__PONCHO__!.settingsScroll())).toMatchObject({ first: 2 });
  expect((await page.evaluate(() => window.__PONCHO__!.settingsScroll())).arrows.map((a) => a.dir)).toEqual(['above']);
  expect((await page.evaluate(() => window.__PONCHO__!.settingsDrawn())).rows.map((r) => r.item)).not.toContain('master');
  await shot(page, info, 'settings-scrolled');
});

test('GDD-UI-02 the settings screen from the title menu', async ({ page }, info) => {
  await openGame(page);
  await press(page, 'ArrowDown', 40); // Start, Tutorial, Settings: two Downs
  await press(page, 'ArrowDown', 40);
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().menu.chosen === 'settings');
  await press(page, 'Enter', 13);
  await chosen(page, 'master');
  expect(await page.evaluate(() => window.__PONCHO__!.settingsDrawn())).toMatchObject({ shown: true, from: 'title' });
  await shot(page, info, 'settings-title');
});

test('GDD-UI-02 the settings screen on an upright phone', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'touch device only');
  await start(page, isMobile);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await tapPause(page);
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
  await tapPauseSettings(page);
  await chosen(page, 'master');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().prompt === 'Turn your device sideways');
  expect((await page.evaluate(() => window.__PONCHO__!.settingsDrawn())).rows).toEqual([]);
  await shot(page, info, 'settings-portrait');
});

// GDD-UI-02 the Language row: the same screens in Español and Deutsch. The save is seeded so the shot starts in that language, as a
// player's second visit does.
const seed = (page: Page, language: string) =>
  page.addInitScript(([key, text]) => localStorage.setItem(key!, text!), ['poncho-siete-vidas', `{"version":1,"settings":{"master":10,"effects":10,"language":"${language}"},"progress":{"tutorialPlayed":false}}`]);

test('GDD-UI-02 the settings screen in Español and in Deutsch, with Language chosen', async ({ page }, info) => {
  await openGame(page);
  await press(page, 'ArrowDown', 40);
  await press(page, 'ArrowDown', 40);
  await page.waitForFunction(() => window.__PONCHO__!.titleDrawn().menu.chosen === 'settings');
  await press(page, 'Enter', 13);
  await chosen(page, 'master');
  await press(page, 'ArrowDown', 40);
  await press(page, 'ArrowDown', 40);
  await chosen(page, 'language');
  await press(page, 'ArrowRight', 39);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().title === 'Configuración');
  expect(await page.evaluate(() => window.__PONCHO__!.settingsDrawn())).toMatchObject({ shown: true, from: 'title', chosen: 'language' });
  await shot(page, info, 'language-1-settings-es');
  await press(page, 'ArrowRight', 39);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().title === 'Einstellungen');
  expect(await page.evaluate(() => window.__PONCHO__!.settingsDrawn())).toMatchObject({ shown: true, from: 'title', chosen: 'language' });
  await shot(page, info, 'language-2-settings-de');
});

test('GDD-UI-02 the title screen in Deutsch', async ({ page }, info) => {
  await seed(page, 'de');
  await openGame(page);
  expect(await page.evaluate(() => window.__PONCHO__!.titleDrawn().menu.items)).toEqual(['Spielen', 'Tutorial', 'Einstellungen']);
  await shot(page, info, 'language-3-title-de');
});

test('GDD-UI-02 the pause menu in Español', async ({ page }, info) => {
  await seed(page, 'es');
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10 && window.__PONCHO__!.state().grounded);
  await press(page, 'Escape', 27);
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().shown);
  expect(await page.evaluate(() => window.__PONCHO__!.pauseDrawn())).toMatchObject({ title: 'Pausa', menu: { items: ['Continuar', 'Configuración', 'Salir al título'] } });
  await shot(page, info, 'language-4-pause-es');
});

test('GDD-UI-05 the first tip of 0-1 in Deutsch', async ({ page, isMobile }, info) => {
  await seed(page, 'de');
  await start(page, isMobile);
  await page.waitForFunction(() => window.__PONCHO__!.tip().alpha === 1);
  expect(await page.evaluate(() => window.__PONCHO__!.tip())).toMatchObject({ index: 0, text: isMobile ? 'Links oder rechts ziehen zum Laufen' : 'Pfeiltasten oder A/D zum Laufen' });
  await shot(page, info, 'language-5-tip-de');
});

test('GDD-UI-02 the Siete vidas gastadas screen in Español, with its prompt', async ({ page }, info) => {
  await seed(page, 'es');
  await boot(page);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  for (let i = 0; i < 6; i++) await page.evaluate(() => window.__PONCHO__!.loseLife());
  await page.evaluate(() => window.__PONCHO__!.teleport(248, 150)); // into the pit with the last life
  await stepUntil(page, { phase: 'gameover' }, 200);
  await page.evaluate(() => window.__PONCHO__!.step(70, { move: 0, jumpHeld: false }));
  expect(await page.evaluate(() => window.__PONCHO__!.gameOverDrawn())).toMatchObject({ shown: true, subtitle: 'Fin del juego', prompt: true, promptText: 'Presiona cualquier botón para reintentar' });
  await shot(page, info, 'language-6-gameover-es');
});

test('GDD-UI-05 the running jump tip of 0-1 in Español', async ({ page, isMobile }, info) => {
  await seed(page, 'es');
  await start(page, isMobile);
  await page.waitForFunction(() => window.__PONCHO__!.state().grounded);
  const y = await page.evaluate(() => window.__PONCHO__!.state().y);
  await page.evaluate((fy) => window.__PONCHO__!.teleport(56 * 16 + 8, fy), y); // column 56, on the floor past the 3-tile gap (columns 53 to 55)
  await page.waitForFunction(() => window.__PONCHO__!.tip().index === 8 && window.__PONCHO__!.tip().alpha === 1);
  await page.evaluate(() => window.__PONCHO__!.pause(true));
  expect(await page.evaluate(() => window.__PONCHO__!.tip().text)).toBe('Un salto con impulso cruza 3 casillas');
  await shot(page, info, 'language-7-tip-es');
});

// GDD-CTL-03 the touch buttons at Low and at High Button opacity, in play, for a player who has learned the slide stick (so the tip outlines it and no
// demonstration plays). Everything is done by touch, as a phone player does it (L-045): the pause button, the pause menu's Settings row, the Button
// opacity row's halves, Back, and the pause button again to resume. The desktop draws no touch buttons, so only the phone takes it.
test('GDD-CTL-03 the touch buttons at Low and at High opacity', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'the desktop draws no touch buttons');
  const tapRow = async (item: string, at: number) => {
    const r = (await page.evaluate(() => window.__PONCHO__!.settingsMenu())).find((x) => x.item === item)!;
    await tap(page, r.x + r.w * at, r.y + r.h / 2);
  };
  await seedSettings(page, { stickTaught: true });
  await start(page, isMobile);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10 && window.__PONCHO__!.state().grounded);
  for (const [name, side, steps, shotName] of [['low', 0.25, ['low'], 'touch-opacity-1-low'], ['high', 0.75, ['medium', 'high'], 'touch-opacity-2-high']] as const) {
    await tapPause(page);
    await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
    await tapPauseSettings(page);
    await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
    // Low is one step left of Medium; High is two steps right of Low.
    for (const step of steps) {
      await tapRow('buttonOpacity', side);
      await page.waitForFunction((o) => window.__PONCHO__!.touch().opacity === o, step);
    }
    // Back is two rows out of sight on the phone: each tap on the down arrow brings one row into view and chooses it.
    const down = (await page.evaluate(() => window.__PONCHO__!.settingsScroll())).arrows.find((a) => a.dir === 'below')!;
    await tap(page, down.tap.x + down.tap.w / 2, down.tap.y + down.tap.h / 2);
    await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'shake');
    await tap(page, down.tap.x + down.tap.w / 2, down.tap.y + down.tap.h / 2);
    await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'back');
    await tapRow('back', 0.5); // back to the pause menu
    await page.waitForFunction(() => !window.__PONCHO__!.settingsDrawn().shown && window.__PONCHO__!.pauseDrawn().menu.shown);
    await tapPause(page); // resume
    await page.waitForFunction(() => !window.__PONCHO__!.playerPause().paused);
    expect(await page.evaluate(() => window.__PONCHO__!.touch())).toMatchObject({ visible: true, opacity: name, highlighted: 'move' });
    expect(await page.evaluate(() => window.__PONCHO__!.tip())).toMatchObject({ device: 'touch' });
    await shot(page, info, shotName);
  }
});

// GDD-CTL-03 the mirrored layout in play: jump bottom-left with the claw beside it, the move buttons (then the slide stick) bottom-right,
// the pause button still top-right. The save is seeded with the Layout and with Buttons picked, and the level is started and the
// Movement row set to Stick by touch, as a phone player does (L-045). The desktop draws no touch buttons, so only the phone takes it.
test('GDD-CTL-03 the mirrored layout in play', async ({ page, isMobile }, info) => {
  test.skip(!isMobile, 'the desktop draws no touch buttons');
  await seedSettings(page, { layout: 'mirrored', ...BUTTONS });
  await start(page, isMobile);
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10 && window.__PONCHO__!.state().grounded);
  expect(await page.evaluate(() => window.__PONCHO__!.touch())).toMatchObject({ visible: true, layout: 'mirrored', mode: 'buttons' });
  await shot(page, info, 'touch-mirrored-1-buttons');
  // The pause button, the pause menu's Settings row, the Movement row's right half, then Back (two taps on the down arrow bring it into
  // view) and the pause button again to resume.
  const tapRow = async (item: string, at: number) => {
    const r = (await page.evaluate(() => window.__PONCHO__!.settingsMenu())).find((x) => x.item === item)!;
    await tap(page, r.x + r.w * at, r.y + r.h / 2);
  };
  await tapPause(page);
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.shown);
  await tapPauseSettings(page);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().shown);
  await tapRow('movement', 0.75);
  await page.waitForFunction(() => window.__PONCHO__!.touch().mode === 'stick');
  const down = (await page.evaluate(() => window.__PONCHO__!.settingsScroll())).arrows.find((a) => a.dir === 'below')!;
  await tap(page, down.tap.x + down.tap.w / 2, down.tap.y + down.tap.h / 2);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'shake');
  await tap(page, down.tap.x + down.tap.w / 2, down.tap.y + down.tap.h / 2);
  await page.waitForFunction(() => window.__PONCHO__!.settingsDrawn().chosen === 'back');
  await tapRow('back', 0.5);
  await page.waitForFunction(() => !window.__PONCHO__!.settingsDrawn().shown && window.__PONCHO__!.pauseDrawn().menu.shown);
  await tapPause(page);
  await page.waitForFunction(() => !window.__PONCHO__!.playerPause().paused);
  await holdDemo(page, 72, 113); // a stick not learned yet shows its demonstration (GDD-CTL-03): held at full speed
  expect(await page.evaluate(() => window.__PONCHO__!.touch())).toMatchObject({ visible: true, layout: 'mirrored', mode: 'stick' });
  await shot(page, info, 'touch-mirrored-2-stick');
});

test('GDD-UI-02 the Movement row at Stick, as the game opens, and at Buttons, from the pause menu', async ({ page, isMobile }, info) => {
  await openOnMovement(page, isMobile);
  expect(await movementRow(page)).toMatchObject({ label: 'Movement', value: 'Stick', color: '#fff3dc' });
  const ids = async () => (await page.evaluate(() => window.__PONCHO__!.touch())).buttons.map((b): string => b.id);
  expect(await ids()).not.toContain('mode');
  if (isMobile) {
    expect(await ids()).toContain('stick');
    await holdDemo(page, 72, 113); // the row plays the stick's demonstration (GDD-CTL-03 "Preview"): held at full speed
  }
  await shot(page, info, 'movement-stick');
  await page.evaluate(() => window.__PONCHO__!.pause(false));
  await stepMovement(page, isMobile, 'buttons');
  expect(await movementRow(page)).toMatchObject({ value: 'Buttons', color: '#fff3dc' });
  if (isMobile) expect(await ids()).toEqual(expect.arrayContaining(['left', 'right']));
  await shot(page, info, 'movement-buttons');
});

test('GDD-UI-02 the settings list on a desktop: seven of eight rows with the down arrow, and scrolled to Back with the up arrow', async ({ page, isMobile }, info) => {
  test.skip(isMobile, 'a desktop screen');
  await start(page, isMobile, '/?level=sandbox');
  await page.waitForFunction(() => window.__PONCHO__!.ticks() > 10 && window.__PONCHO__!.state().grounded);
  await press(page, 'Escape', 27);
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().shown);
  await press(page, 'ArrowDown', 40);
  await page.waitForFunction(() => window.__PONCHO__!.pauseDrawn().menu.chosen === 'settings');
  await press(page, 'Enter', 13);
  await chosen(page, 'master');
  const drawn = () => page.evaluate(() => ({ rows: window.__PONCHO__!.settingsDrawn().rows.map((r) => r.item), arrows: window.__PONCHO__!.settingsScroll().arrows.map((a) => a.dir) }));
  expect(await drawn()).toEqual({ rows: ['master', 'effects', 'language', 'buttonOpacity', 'layout', 'movement', 'shake'], arrows: ['below'] });
  await shot(page, info, 'movement-desktop-top');
  for (const row of ['effects', 'language', 'buttonOpacity', 'layout', 'movement', 'shake', 'back']) {
    await press(page, 'ArrowDown', 40);
    await chosen(page, row);
  }
  await page.waitForFunction(() => window.__PONCHO__!.settingsScroll().first === 1);
  expect(await drawn()).toEqual({ rows: ['effects', 'language', 'buttonOpacity', 'layout', 'movement', 'shake', 'back'], arrows: ['above'] });
  await shot(page, info, 'movement-desktop-back');
});

test('GDD-UI-02 the Movement row in Español and in Deutsch', async ({ page, isMobile }, info) => {
  for (const [language, label, value, name] of [['es', 'Movimiento', 'Botones', 'movement-es'], ['de', 'Bewegung', 'Tasten', 'movement-de']] as const) {
    await seed(page, language); // the save of a player who chose the language before (each page load writes it again: the last one wins)
    await openOnMovement(page, isMobile);
    expect(await movementRow(page)).toMatchObject({ label, value: 'Stick' });
    await stepMovement(page, isMobile, 'buttons');
    expect(await movementRow(page)).toMatchObject({ label, value, color: '#fff3dc' });
    await shot(page, info, name);
  }
});
