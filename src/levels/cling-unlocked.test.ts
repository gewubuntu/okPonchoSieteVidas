import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { spawn, step, type PlayerState } from '../sim/movement';
import { parseTiles } from '../sim/tilemap';
import cling from '../../vitest.cling.config';
import { CLING_OFF_TESTS, GLIDE_OFF_TESTS, unlockedFor } from './glide-unlocked.setup';

/** A text as a pattern that matches only itself. */
const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Where a source writes the name `part` at or after `at`, or -1: in single quotes (an apostrophe escaped), in double quotes, or as a
 * template whose `${}` parts stand for any text, as a test made in a loop is written (2-3's `rebound ${after}`).
 */
const writtenAt = (s: string, part: string, at: number): number => {
  const plain = [`'${part.replaceAll("'", "\\'")}'`, `"${part}"`].map((q) => s.indexOf(q, at)).filter((i) => i >= 0);
  if (plain.length > 0) return Math.min(...plain);
  for (const m of s.matchAll(/`([^`\n]*\$\{[^`\n]*)`/g)) {
    if (m.index < at) continue;
    if (new RegExp(`^${m[1]!.split(/\$\{[^}]*\}/).map(escape).join('.+')}$`).test(part)) return m.index;
  }
  return -1;
};

// A shaft two tiles wide and open below: `step` is the run's own, so in the cling run it is given both abilities.
const SHAFT = parseTiles(['#..#', '#..#', '#..#', '#..#', '#..#', '#..#']);
const falling = (x: number): PlayerState => ({ ...spawn(x, 40), grounded: false, vy: 100, coyote: 0 });

/** Whether a path matches one of the patterns of a test config's list (`**` any folders, `*` any text within one). */
const listed = (patterns: readonly string[], path: string): boolean =>
  patterns.some((p) => new RegExp(`^${p.split('**').map((part) => part.split('*').map(escape).join('[^/]*')).join('.*')}$`).test(path));

// GDD-PRG-01: the cling run (`npm run test:cling`) plays the level tests of Worlds 0 to 3 with the wall cling on, as in every level once
// 3-4 is cleared. Which abilities a test is given there is a rule of its own (`unlockedFor`), tested here in every run; its list of
// opted-out tests names real tests of the files the run plays, as `glide-unlocked.test.ts` checks the glide run's.
describe('GDD-PRG-01 the cling-unlocked run', () => {
  const W1 = '/repo/src/levels/level1-1.test.ts';
  const W3 = '/repo/src/levels/level3-1.test.ts';
  const [glideOff] = [...GLIDE_OFF_TESTS.keys()];
  const [clingOff] = [...CLING_OFF_TESTS.keys()];

  it('GDD-PRG-01 the cling run gives a test of Worlds 0 to 2 the glide and the wall cling, and a World 3 test the wall cling alone', () => {
    expect(unlockedFor({}, 'a test', W1, true)).toEqual({ glide: true, wallCling: true });
    expect(unlockedFor(undefined, 'a test', W1, true)).toEqual({ glide: true, wallCling: true });
    expect(unlockedFor({ glide: false, wallCling: false }, 'a test', W1, true)).toEqual({ glide: true, wallCling: true });
    // World 3's levels have the glide themselves; a test that takes it away keeps it away.
    expect(unlockedFor({ glide: true }, 'a test', W3, true)).toEqual({ glide: true, wallCling: true });
    expect(unlockedFor({}, 'a test', W3, true)).toEqual({ wallCling: true });
    expect(unlockedFor({}, 'a test', 'C:\\repo\\src\\levels\\level3-4.moves.test.ts', true)).toEqual({ wallCling: true });
    // Only the file's own name decides: a folder named like a World 3 file does not.
    expect(unlockedFor({}, 'a test', '/repo/level3-x/level1-1.test.ts', true)).toEqual({ glide: true, wallCling: true });
  });

  it('GDD-PRG-01 the glide run gives every test the glide and never the wall cling, in World 3 files too', () => {
    expect(unlockedFor({}, 'a test', W1, false)).toEqual({ glide: true });
    expect(unlockedFor(undefined, 'a test', W1, false)).toEqual({ glide: true });
    expect(unlockedFor({}, 'a test', W3, false)).toEqual({ glide: true });
  });

  it('GDD-PRG-01 a test opted out keeps its own abilities: of either list in the cling run, of the glide list alone in the glide run', () => {
    const own = { wallCling: false };
    expect(unlockedFor(own, glideOff!, W1, false)).toBe(own);
    expect(unlockedFor(own, glideOff!, W1, true)).toBe(own);
    expect(unlockedFor(own, clingOff!, W1, true)).toBe(own);
    expect(unlockedFor(undefined, clingOff!, W1, true)).toBeUndefined();
    // The glide run does not read the wall cling's list: such a test runs there with the glide.
    expect(unlockedFor(own, clingOff!, W1, false)).toEqual({ wallCling: false, glide: true });
  });

  // The level test files the cling run plays, by its own config.
  const played = readdirSync(new URL('.', import.meta.url)).filter(
    (f) => f.startsWith('level') && listed(cling.test?.include ?? [], `src/levels/${f}`) && !listed(cling.test?.exclude ?? [], `src/levels/${f}`),
  );
  const sources = played.map((f) => readFileSync(new URL(f, import.meta.url), 'utf8'));

  it('GDD-PRG-01 the cling run plays the level tests of Worlds 0 to 3 but four files of 3-3, its enemy and vulture sweeps', () => {
    const all = readdirSync(new URL('.', import.meta.url)).filter((f) => /^level\d-\d(\.[\w-]+)?\.test\.ts$/.test(f));
    expect(all.filter((f) => !played.includes(f))).toEqual([
      'level3-3.enemies.test.ts',
      'level3-3.vulture-answers.test.ts',
      'level3-3.vulture-jump.test.ts',
      'level3-3.vulture.test.ts',
    ]);
    expect(played.length).toBe(all.length - 4);
    expect(listed(['src/levels/level1-*.test.ts'], 'src/levels/level1-2.test.ts')).toBe(true);
    expect(listed(['src/levels/level1-*.test.ts'], 'src/levels/x/level1-2.test.ts')).toBe(false);
    expect(listed(['**/node_modules/**'], 'a/node_modules/b/c.ts')).toBe(true);
    expect(listed(['src/levels/level1-*.test.ts'], 'src/levels/level2-1.test.ts')).toBe(false);
  });

  it('GDD-PRG-01 the names are found as the sources write them, and a name no source writes is not', () => {
    const src = "describe('A', () => {\n  it('one', f);\n  it(\"it's two\", f);\n  it('it\\'s three', f);\n  it(`four ${n} times`, f);\n});\n";
    for (const name of ['one', "it's two", "it's three", 'four 2 times']) expect(writtenAt(src, name, 0), name).toBeGreaterThan(0);
    expect(writtenAt(src, 'five', 0)).toBe(-1);
    expect(writtenAt(src, 'four  times', 0)).toBe(-1);
    expect(writtenAt(src, 'on', 0)).toBe(-1);
    // From `at` on: a describe's name before its test's, not after it.
    expect(writtenAt(src, 'A', writtenAt(src, 'one', 0))).toBe(-1);
    expect(writtenAt(src, 'four 2 times', src.length - 5)).toBe(-1);
  });

  it('GDD-PRG-01 opts out only tests that exist, each with a reason, and none that the glide run opts out already', () => {
    expect(sources.length).toBeGreaterThan(0);
    expect(CLING_OFF_TESTS.size).toBeGreaterThan(0);
    for (const [name, reason] of CLING_OFF_TESTS) {
      const parts = name.split(' > ');
      // All in one file, each part after the one before it, as a describe's name comes before its tests'.
      const inOrder = (s: string) => parts.reduce((at, part) => (at < 0 ? -1 : writtenAt(s, part, at)), 0) >= 0;
      expect(sources.some(inOrder), name).toBe(true);
      expect(reason.length).toBeGreaterThan(0);
      expect(GLIDE_OFF_TESTS.has(name), name).toBe(false);
    }
  });

  it.runIf(process.env['PONCHO_CLING_UNLOCKED'] === '1')('GDD-PRG-01 switches the wall cling and the glide on in a test whose level gives neither', () => {
    // Pressed against the right wall while falling, he slides: the wall cling is on.
    expect(step(falling(42), { move: 1, jumpHeld: false }, SHAFT, {}).clinging).toBe(true);
    // In the middle of the shaft with jump held, he glides: the glide is on.
    let s = falling(32);
    let glided = false;
    for (let i = 0; i < 20; i++) {
      s = step({ ...s, y: 40 }, { move: 0, jumpHeld: true }, SHAFT, {});
      glided ||= s.gliding === true;
    }
    expect(glided).toBe(true);
  });

  it.runIf(process.env['PONCHO_CLING_UNLOCKED'] !== '1')('GDD-PRG-01 outside the cling run the same step slides at no wall', () => {
    // This file imports the setup, so its `step` is the glide run's: the glide and no wall cling.
    expect(step(falling(42), { move: 1, jumpHeld: false }, SHAFT, {}).clinging).toBeFalsy();
  });
});
