import { describe, expect, it } from 'vitest';
import { listed, nameEnd, namesTest } from './test-names.mjs';

describe('test-names (GDD-PRG-01, L-010)', () => {
  const src = "describe('A', () => {\n  it('one', f);\n  it(\"it's two\", f);\n  it('it\\'s three', f);\n  it(`four ${n} times`, f);\n});\n";

  it('finds a name in single quotes, in double quotes, with an escaped apostrophe, and as the template that opens a test', () => {
    for (const name of ['one', "it's two", "it's three", 'four 2 times']) expect(nameEnd(src, name, 0), name).toBeGreaterThan(0);
    // The end of the place, quotes included.
    expect(nameEnd("'one'", 'one', 0)).toBe(5);
    expect(nameEnd('it(`run ${n}`, f)', 'run 1', 0)).toBe(13);
    expect(nameEnd("x 'b' \"b\"", 'b', 0)).toBe(5);
  });

  it('does not find a name no test has: another name, a part of one, a template whose fixed text differs', () => {
    expect(nameEnd(src, 'five', 0)).toBe(-1);
    expect(nameEnd(src, 'on', 0)).toBe(-1);
    expect(nameEnd(src, 'four  times', 0)).toBe(-1);
    expect(nameEnd(src, 'four 2 time', 0)).toBe(-1);
    expect(nameEnd(src, 'four 2 times more', 0)).toBe(-1);
    expect(nameEnd(src, 'the four 2 times', 0)).toBe(-1);
    // Every fixed piece of a template counts, the ones between two `${}` parts too (as 3-3's clock sweeps are named).
    expect(nameEnd('it(`a ${x} b ${y} c`, f)', 'a 1 b 2 c', 0)).toBeGreaterThan(0);
    expect(nameEnd('it(`a ${x} b ${y} c`, f)', 'a 1 x 2 c', 0)).toBe(-1);
    expect(nameEnd('it(`a ${x} b ${y} c`, f)', 'a 1 b 2 d', 0)).toBe(-1);
    // A template's fixed text is matched letter for letter.
    expect(nameEnd('it(`a.b ${n}`, f)', 'a.b 1', 0)).toBeGreaterThan(0);
    expect(nameEnd('it(`a.b ${n}`, f)', 'axb 1', 0)).toBe(-1);
  });

  it('takes only the template that opens an it, a test or a describe: an assertion message or a printed line names no test', () => {
    const loose = 'it(`run ${n}`, () => {\n  expect(x, `${a} ${b}`).toBe(1);\n  out(`${a}-${b}`);\n  const submit = `sub ${n}`;\n});\n';
    expect(nameEnd(loose, 'no such test', 0)).toBe(-1);
    expect(nameEnd(loose, 'the bot run replays from its record-ing', 0)).toBe(-1);
    expect(nameEnd(loose, 'sub 1', 0)).toBe(-1);
    expect(nameEnd(loose, 'run 1', 0)).toBeGreaterThan(0);
    // A template ends at its own backtick: one further along the line is no part of it.
    expect(nameEnd('it(`plain`, f); out(`${a} ${b}`);', 'plain`, f); out(`1 2', 0)).toBe(-1);
    expect(nameEnd('it(`run ${n}`, f); out(`x`);', 'run 1', 0)).toBeGreaterThan(0);
    expect(nameEnd('test(`t ${n}`, f); describe(`d ${n}`, f); commit(`c ${n}`);', 't 1', 0)).toBeGreaterThan(0);
    expect(nameEnd('test(`t ${n}`, f); describe(`d ${n}`, f); commit(`c ${n}`);', 'd 1', 0)).toBeGreaterThan(0);
    expect(nameEnd('test(`t ${n}`, f); describe(`d ${n}`, f); commit(`c ${n}`);', 'c 1', 0)).toBe(-1);
  });

  it('looks from `at` on, and a template before it is passed over', () => {
    expect(nameEnd(src, 'A', nameEnd(src, 'one', 0))).toBe(-1);
    expect(nameEnd(src, 'four 2 times', src.length - 5)).toBe(-1);
    expect(nameEnd('it(`run ${n}`, f)', 'run 1', 1)).toBe(-1);
  });

  it('a full name is written when each part comes after the one before it, and one place never stands for two parts', () => {
    expect(namesTest(src, 'A > one')).toBe(true);
    expect(namesTest(src, 'A > four 9 times')).toBe(true);
    expect(namesTest(src, 'one')).toBe(true);
    expect(namesTest(src, 'one > A')).toBe(false);
    expect(namesTest(src, 'A > five')).toBe(false);
    expect(namesTest(src, 'B > one')).toBe(false);
    // The one quoted name, or the one template, does not serve as the describe and as its test.
    expect(namesTest("it('one', f)", 'one > one')).toBe(false);
    expect(namesTest('it(`run ${n}`, f)', 'run 1 > run 2')).toBe(false);
    expect(namesTest('describe(`run ${n}`, () => { it(`run ${m}`, f) })', 'run 1 > run 2')).toBe(true);
  });

  it('a pattern list holds a path: `*` within one folder, `**` across folders, and the rest letter for letter', () => {
    expect(listed(['src/levels/level1-*.test.ts'], 'src/levels/level1-2.test.ts')).toBe(true);
    expect(listed(['src/levels/level1-*.test.ts'], 'src/levels/x/level1-2.test.ts')).toBe(false);
    expect(listed(['src/levels/level1-*.test.ts'], 'src/levels/level2-1.test.ts')).toBe(false);
    expect(listed(['**/node_modules/**'], 'a/node_modules/b/c.ts')).toBe(true);
    expect(listed(['src/*.ts'], 'src/b.ts')).toBe(true);
    expect(listed(['src/*.ts'], 'src/a/b.ts')).toBe(false);
    expect(listed(['a.ts', 'b.ts'], 'b.ts')).toBe(true);
    expect(listed(['a.ts'], 'axts')).toBe(false);
    expect(listed(['a.ts'], 'src/a.ts')).toBe(false);
    expect(listed(['a.ts'], 'a.ts.bak')).toBe(false);
    expect(listed([], 'a.ts')).toBe(false);
  });
});
