import { describe, expect, it } from 'vitest';
import { parseSync } from 'vite';
import { covered, frameClockErrors } from './frame-clock.mjs';

describe('frame-clock (L-042)', () => {
  const errorsOf = (text, path = 'e2e/a.spec.ts') => frameClockErrors([{ path, text }]);
  const lines = (text, path) => errorsOf(text, path).map((e) => e.split(':').slice(0, 2).join(':'));

  it('reads the playtests and the screenshot scenarios, and nothing else', () => {
    for (const path of ['e2e/a.spec.ts', 'e2e/shots/b.spec.ts', 'e2e/helpers.ts', 'e2e/c.mjs', 'e2e/d.js']) expect(covered(path), path).toBe(true);
    for (const path of ['src/a.ts', 'scripts/a.mjs', 'xe2e/a.ts', 'e2e/a.json', 'e2e/a.tsx', 'server/e2e/a.ts']) expect(covered(path), path).toBe(false);
    expect(errorsOf('window.requestAnimationFrame = () => 0;', 'src/main.ts')).toEqual([]);
  });

  it('fails every spelling of a moved frame or time source, with its line and what it does', () => {
    const text = [
      'window.requestAnimationFrame = (cb) => raf((t) => cb(t + 8));',
      'globalThis["requestAnimationFrame"] = f;',
      'requestAnimationFrame = f;',
      'self.requestAnimationFrame ||= f;',
      'performance.now = () => 0;',
      'window.performance.now = () => 0;',
      'Date.now = () => 0;',
      "Object.defineProperty(window, 'requestAnimationFrame', { value: f });",
      "Reflect.defineProperty(performance, 'now', { value: f });",
      "Object.defineProperty(Date, 'now', { value: f });",
      'await page.clock.install();',
      'await context.clock.runFor(1000);',
      'const { clock } = page;',
      'page["clock"].pauseAt(0);',
      'const c = this.page.clock;',
      'const c4 = (await browser.newContext()).clock;',
      'const c3 = page.context().clock;',
      'const t = newPage!.clock;',
      "const { 'clock': c2 } = await browserContext;",
      'const c5 = (page as Page).clock;',
      'p.clock.install();',
      'p.clock.fastForward(10);',
      'p.clock.pauseAt(0);',
      'p.clock.resume();',
      'p.clock.runFor(1);',
      'p.clock.setFixedTime(0);',
      'p.clock.setSystemTime(0);',
      'clock.install();',
      '(performance as any).now = () => 0;',
      'window.performance!.now = () => 0;',
      'Performance.prototype.now = function () { return 0; };',
      "Object.defineProperty(performance as any, 'now', { value: f });",
      'Object.defineProperty(window, `requestAnimationFrame`, { value: f });',
      'Object.assign(window, { requestAnimationFrame: f });',
      'Object.defineProperties(performance, { now: { value: f } });',
      "Object.assign(Date, { ['now']: f });",
      "Object.assign(globalThis, { 'requestAnimationFrame': f });",
    ].join('\n');
    expect(lines(text)).toEqual(Array.from({ length: 37 }, (_, i) => `e2e/a.spec.ts:${i + 1}`));
    const [first, , , , fifth, , , eighth, , , eleventh] = errorsOf(text);
    expect(first).toContain(': assigns `requestAnimationFrame`: ');
    expect(fifth).toContain(': assigns `now`: ');
    expect(eighth).toContain(': redefines `requestAnimationFrame`: ');
    expect(eleventh).toContain(": uses Playwright's clock: ");
    expect(first).toContain('setStepRemainder');
    expect(first).toMatch(/\(L-042\)$/);
    // A line with several is one error.
    expect(errorsOf('page.clock.install(); page.clock.runFor(1); window.requestAnimationFrame = f;')).toHaveLength(1);
  });

  it('lets through a line that says why in an L-042 comment, and only that line', () => {
    const text = [
      'window.requestAnimationFrame = f; // L-042: counts frames, steers nothing',
      'window.requestAnimationFrame = f; /* L-042: the same, in a block */',
      '// L-042: a comment on the line before does not count',
      'window.requestAnimationFrame = f;',
      'window.requestAnimationFrame = f; // see L-042',
      'window.requestAnimationFrame = f; // not L-042: a comment that does not start with it',
      'window.requestAnimationFrame = f; // L-042 with no colon and no reason',
    ].join('\n');
    expect(lines(text)).toEqual(['e2e/a.spec.ts:4', 'e2e/a.spec.ts:5', 'e2e/a.spec.ts:6', 'e2e/a.spec.ts:7']);
  });

  it('leaves alone what reads the clock, a variable named now and the words in comments and texts', () => {
    const text = [
      'const raf = window.requestAnimationFrame.bind(window);',
      'requestAnimationFrame(sample);',
      'window.requestAnimationFrame(() => done());',
      'const now = d.enemies()[0];',
      'let now = 1; now = 2;',
      'state.now = 3;',
      'const t = performance.now();',
      'if (window.requestAnimationFrame === f) x();',
      "Object.defineProperty(window, '__PONCHO__', { value: d });",
      "Object.defineProperty(state, 'now', { value: 1 });",
      "const why = 'window.requestAnimationFrame = f';",
      '// window.requestAnimationFrame = f; page.clock.install();',
      'const clockwise = 1; d.clockDrawn();',
      'performance.mark = f; window.performance.custom = 1;',
      "Object.defineProperty(performance, 'mark', { value: f });",
      "Reflect.has(window, 'requestAnimationFrame');",
      "defineProperty(window, 'requestAnimationFrame', f);",
      'type Frame = { a: number }; const z = y as number;',
      'const look = pickupLook(d.clock(), window.__PONCHO__!.clock());',
      'expect(first!.clock).toBeGreaterThan(s.clock); const o = { clock: d.clock() };',
      'const clock = d.clock(); const { clock: c } = d.state(); const { page: p } = fixtures;',
      'state.clock.length; pageNumber.clock; contexts.clock; d.clock.stop(); homepage.clock; lastPageNo.clock;',
      'await page.evaluate(f); context.close(); const p2 = page; let unset; const { ...rest } = page;',
      'const resume = 1; ctx.resume(); stepper.install();',
      'prototype.now = 1; Foo.prototype.now = 1; Performance.now = 1; Performance.prototype.mark = f;',
      'Object.assign(state, { now: 1, a: 2 }); Object.assign(a, { ...b }); Object.assign(a, b); Object.defineProperties(o, { x: {} });',
      'Object.assign(window, { [key]: f, onRequestAnimationFrame: f }); merge(window, { requestAnimationFrame: f }); Object.assign();',
      'Object.defineProperty(window, `__PONCHO__${i}`, { value: d }); Object.defineProperty(performance, `now${i}`, { value: f }); Object.defineProperty();',
      'for (const { x } of spots) x; for (const { clock } of runs) x;',
      'state[0] = 1; state[key] = 2; const { [key]: v } = page; const { [clock]: w } = page;',
      "Performance.timing.now = 1; Object.assign(performance, { mark: f }); Object.defineProperty(window, null, {}); window[/x/] = 1;",
    ].join('\n');
    expect(errorsOf(text)).toEqual([]);
  });

  it('names a file that does not parse, once', () => {
    expect(errorsOf('window.requestAnimationFrame = f;\nconst = ;')).toEqual(['e2e/a.spec.ts: does not parse, so its clock uses cannot be read']);
    // A .mjs or .js file is read as JavaScript, a .ts file as TypeScript.
    expect(errorsOf('const z = y as number;', 'e2e/a.mjs')).toEqual(['e2e/a.mjs: does not parse, so its clock uses cannot be read']);
    // A parser that gives back what it could read beside its errors: nothing of it is read (this one gives back an empty program).
    const text = 'window.requestAnimationFrame = f;';
    const partly = () => ({ ...parseSync('a.ts', text, { lang: 'ts' }), errors: [{ message: 'broken further on' }] });
    expect(frameClockErrors([{ path: 'e2e/a.spec.ts', text }], partly)).toEqual(['e2e/a.spec.ts: does not parse, so its clock uses cannot be read']);
  });
});
