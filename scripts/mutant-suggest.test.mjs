import { describe, expect, it } from 'vitest';
import { badRegexes, BOUNDS, breaksSyntax, changedCode, changedLines, covered, langOf, occurrences, patternMutants, suggest } from './mutant-suggest.mjs';

describe('mutant-suggest (L-010)', () => {
  const all = (text) => new Set(text.split('\n').map((_, i) => i + 1));
  /** The mutants but the steps of a bound's number and the functions handed to a call, for the tests of where a mutant is placed (those two have tests of their own). */
  const bounds = (...args) => suggest(...args).filter((m) => !m.name.includes(' step: ') && !m.name.includes(' function gives back '));
  /** The file with a mutant in place, as scripts/mutate.mjs would write it; the mutant's text must be there exactly once. */
  const applied = (text, m) => {
    expect(text.split(m.from)).toHaveLength(2);
    return text.replace(m.from, () => m.to);
  };

  it('covers code under src, server and scripts, and no test, declaration or other file', () => {
    for (const path of ['src/sim/run.ts', 'server/ledger.ts', 'scripts/check.mjs', 'scripts/hooks/gate-pipe.mjs']) expect(covered(path), path).toBe(true);
    for (const path of ['src/sim/run.test.ts', 'scripts/gdd-hunt.test.mjs', 'src/env.d.ts', 'e2e/boot.spec.ts', 'docs/GDD.md', 'src/a.json', 'xsrc/a.ts', 'src/a.tsx']) expect(covered(path), path).toBe(false);
  });

  it('reads the changed lines of each file from a diff with no context', () => {
    const diff = ['diff --git a/src/a.ts b/src/a.ts', '--- a/src/a.ts', '+++ b/src/a.ts', '@@ -3 +3,2 @@ function f() {', '+x', '+y', '@@ -10,2 +11 @@', '+z', '@@ -20,3 +20,0 @@', '-gone',
      'diff --git a/src/b.ts b/src/b.ts', '--- /dev/null', '+++ b/src/b.ts', '@@ -0,0 +1,3 @@', '+1', '+2', '+3',
      'diff --git a/src/c.ts b/src/c.ts', '--- a/src/c.ts', '+++ /dev/null', '@@ -1,2 +0,0 @@', '-1', '-2'].join('\n');
    const files = changedLines(diff);
    expect([...files.keys()]).toEqual(['src/a.ts', 'src/b.ts']);
    expect([...files.get('src/a.ts')]).toEqual([3, 4, 11]);
    expect([...files.get('src/b.ts')]).toEqual([1, 2, 3]);
  });

  it('drops each statement on a changed line that sets a field of this, and no other statement (L-010)', () => {
    const text = [
      'class A {',
      '  f() {',
      '    this.stops = fresh;',
      '    this.fx = [];',
      '    stops = fresh;',
      '    other.stops = fresh;',
      '    this.reset();',
      '    const y = (this.z = 1);',
      '    this.w += 2;',
      '    this.ready && go();',
      '  }',
      '}',
      '',
    ].join('\n');
    const changed = new Set([3, 5, 6, 7, 8, 9, 10]);
    const mutants = suggest('src/a.ts', text, changed).filter((m) => m.name.includes('assignment dropped'));
    // Line 4 sets a field of this but is not changed; 5 to 8 and 10 set no field of this in a statement of their own (10 only reads one).
    expect(mutants.map((m) => m.name)).toEqual(['src/a.ts:3:5 assignment dropped: this.stops = fresh;', 'src/a.ts:9:5 assignment dropped: this.w += 2;']);
    expect(applied(text, mutants[0])).toBe(text.replace('    this.stops = fresh;', '    ;'));
    // The whole body of a braceless if, else or loop: the mutant leaves an empty statement there, so the file still parses and the next
    // statement stays out of the body (L-103).
    const braceless = 'class A {\n  f(a) {\n    if (a) this.x = 1;\n    else this.y = 2;\n    this.z = 3;\n  }\n}\n';
    const bodies = suggest('src/a.ts', braceless, all(braceless)).filter((m) => m.name.includes('assignment dropped'));
    expect(bodies).toHaveLength(3);
    expect(applied(braceless, bodies[0])).toBe(braceless.replace('if (a) this.x = 1;', 'if (a) ;'));
    for (const m of bodies) expect(breaksSyntax('src/a.ts', braceless, applied(braceless, m)), m.name).toBe(false);
    const long = `class A { f() { this.${'a'.repeat(70)} = 1; } }\n`;
    expect(suggest('src/a.ts', long, all(long)).find((m) => m.name.includes('assignment dropped')).name).toMatch(/assignment dropped: .{59}…$/);
    const sixty = `class A { f() { this.${'a'.repeat(50)} = 1; } }\n`;
    expect(suggest('src/a.ts', sixty, all(sixty)).find((m) => m.name.includes('assignment dropped')).name).toBe(`src/a.ts:1:17 assignment dropped: this.${'a'.repeat(50)} = 1;`);
  });

  it('puts 0 for each argument of a setter on a changed line, other than a literal or a spread (L-010, recurrence 65)', () => {
    const text = [
      'class A {',
      '  f(image, crop, args) {',
      '    image.setCrop(0, crop.y, 128, crop.h);',
      '    image.setPosition(x, y);',
      '    image.setOrigin(0.5, -1);',
      "    image.setFrame('sling');",
      '    image.setDepth(...args);',
      '    image.set(a);',
      '    image.settle(a);',
      '    image[setX](a);',
      '    setCrop(a);',
      '    image.getCrop(a);',
      '    new lib.setThing(a);',
      '  }',
      '}',
      '',
    ].join('\n');
    const changed = new Set([3, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    const mutants = suggest('src/a.ts', text, changed).filter((m) => m.name.includes(' becomes 0:'));
    // Line 4 is not changed; 6's and 7's arguments are a literal and a spread; 8 to 12 call no method named set and a capital (10's is
    // computed, 11's no method), and 13 is no call but a construction.
    expect(mutants.map((m) => m.name)).toEqual([
      'src/a.ts:3:22 argument 2 of setCrop becomes 0: crop.y',
      'src/a.ts:3:35 argument 4 of setCrop becomes 0: crop.h',
      'src/a.ts:5:26 argument 2 of setOrigin becomes 0: -1',
    ]);
    expect(applied(text, mutants[0])).toBe(text.replace('setCrop(0, crop.y, 128, crop.h)', 'setCrop(0, 0, 128, crop.h)'));
    expect(applied(text, mutants[1])).toBe(text.replace('setCrop(0, crop.y, 128, crop.h)', 'setCrop(0, crop.y, 128, 0)'));
    for (const m of mutants) expect(breaksSyntax('src/a.ts', text, applied(text, m)), m.name).toBe(false);
    // An argument of several lines is taken by the line it starts on, and named on one line, cut to sixty characters.
    const long = `class A { f(i) { i.setX(\n  ${'a'.repeat(70)} +\n  b\n); } }\n`;
    expect(suggest('src/a.ts', long, new Set([2])).filter((m) => m.name.includes(' becomes 0:')).map((m) => m.name)).toEqual([`src/a.ts:2:3 argument 1 of setX becomes 0: ${'a'.repeat(59)}…`]);
    expect(suggest('src/a.ts', long, new Set([1, 3])).filter((m) => m.name.includes(' becomes 0:'))).toEqual([]);
    const sixty = `class A { f(i) { i.setX(${'a'.repeat(60)}); } }\n`;
    expect(suggest('src/a.ts', sixty, all(sixty))[0].name).toBe(`src/a.ts:1:25 argument 1 of setX becomes 0: ${'a'.repeat(60)}`);
  });

  it('makes each function handed to a call on a changed line give back its first parameter in place of its one expression (L-010, recurrence 76)', () => {
    const functions = (...args) => suggest(...args).filter((m) => m.name.includes(' function gives back '));
    const text = [
      'fingers.remap((x) => (x + a) / k, (y) => y + b);',
      'const up = list.find((f: Finger, i) => f.key === key);',
      'const made = new Map(list.map((b) => ({ id: b.id })));',
      'const seen = new Watcher((w) => w.id);',
      'list.map((x) => x + 1);',
      'list.map((x) => x);',
      'list.forEach((x) => { use(x); });',
      'list.map(() => 1);',
      'list.map(({ id }) => id + 1);',
      'list.map((n = 1) => n + 1);',
      'list.map(...more, more?.each, more as Each);',
      'const half = (v) => v / 2;',
      'const twice = ((v) => v * 2)(3);',
      '',
    ].join('\n');
    const mutants = functions('src/a.ts', text, new Set([1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13]));
    // Line 5 is not changed. 6 gives its parameter back already, 7 gives no expression but runs a block, 8 to 10 have no first parameter with a name of
    // its own, 11 hands over nothing written there as a function, and 12's and 13's functions are handed to no call (13's is the one called).
    expect(mutants.map((m) => m.name)).toEqual([
      'src/a.ts:1:22 function gives back x, not (x + a) / k',
      'src/a.ts:1:42 function gives back y, not y + b',
      'src/a.ts:2:40 function gives back f, not f.key === key',
      'src/a.ts:3:38 function gives back b, not ({ id: b.id })',
      'src/a.ts:4:33 function gives back w, not w.id',
    ]);
    expect(mutants.map((m, i) => applied(text, m).split('\n')[[0, 0, 1, 2, 3][i]])).toEqual([
      'fingers.remap((x) => x, (y) => y + b);',
      'fingers.remap((x) => (x + a) / k, (y) => y);',
      'const up = list.find((f: Finger, i) => f);',
      'const made = new Map(list.map((b) => b));',
      'const seen = new Watcher((w) => w);',
    ]);
    // An expression of several lines is taken by the line it starts on, and named on one line; one of more than sixty characters is cut short in the name.
    const long = 'list.map((item) =>\n  item.a +\n  item.b);\n';
    expect(functions('src/a.ts', long, new Set([2])).map((m) => m.name)).toEqual(['src/a.ts:2:3 function gives back item, not item.a + item.b']);
    expect(functions('src/a.ts', long, new Set([1, 3]))).toEqual([]);
    const named = (n) => functions('src/a.ts', `list.map((b) => ${'c'.repeat(n)});\n`, new Set([1])).map((m) => m.name);
    expect(named(60)).toEqual([`src/a.ts:1:17 function gives back b, not ${'c'.repeat(60)}`]);
    expect(named(61)).toEqual([`src/a.ts:1:17 function gives back b, not ${'c'.repeat(59)}…`]);
  });

  it('moves each bound one step, and back', () => {
    expect(BOUNDS).toEqual({ '<': '<=', '<=': '<', '>': '>=', '>=': '>' });
    const text = 'const a = x < 1;\nconst b = x <= 2;\nconst c = x > 3;\nconst d = x >= 4;\nconst e = x === 5;\n';
    const mutants = bounds('src/a.ts', text, all(text));
    expect(mutants.map((m) => m.name)).toEqual(['src/a.ts:1:13 bound: < becomes <=', 'src/a.ts:2:13 bound: <= becomes <', 'src/a.ts:3:13 bound: > becomes >=', 'src/a.ts:4:13 bound: >= becomes >']);
    expect(mutants.map((m) => [m.file, m.from, m.to])).toEqual([
      ['src/a.ts', 'const a = x < 1;', 'const a = x <= 1;'],
      ['src/a.ts', 'const b = x <= 2;', 'const b = x < 2;'],
      ['src/a.ts', 'const c = x > 3;', 'const c = x >= 3;'],
      ['src/a.ts', 'const d = x >= 4;', 'const d = x > 4;'],
    ]);
  });

  it('moves the right side of each bound a step each way, in brackets, and names it on one line (L-010, recurrence 74)', () => {
    const text = 'const a = x < 1;\nconst b = y >= top - h;\nconst c = x === 5;\n';
    const mutants = suggest('src/a.ts', text, all(text)).filter((m) => m.name.includes(' step: '));
    expect(mutants.map((m) => [m.name, m.from, m.to])).toEqual([
      ['src/a.ts:1:15 step: 1 becomes (1) + 1', 'const a = x < 1;', 'const a = x < (1) + 1;'],
      ['src/a.ts:1:15 step: 1 becomes (1) - 1', 'const a = x < 1;', 'const a = x < (1) - 1;'],
      ['src/a.ts:2:16 step: top - h becomes (top - h) + 1', 'const b = y >= top - h;', 'const b = y >= (top - h) + 1;'],
      ['src/a.ts:2:16 step: top - h becomes (top - h) - 1', 'const b = y >= top - h;', 'const b = y >= (top - h) - 1;'],
    ]);
    // Each one still parses, and a bound whose operator is on no changed line gets none.
    for (const m of mutants) expect(breaksSyntax('src/a.ts', text, applied(text, m))).toBe(false);
    expect(suggest('src/a.ts', 'const b = y\n  > 2;\n', new Set([1]))).toEqual([]);
    const long = `const a = x < ${'b'.repeat(61)};\n`;
    expect(suggest('src/a.ts', long, all(long))[1].name).toBe(`src/a.ts:1:15 step: ${'b'.repeat(59)}… becomes (${'b'.repeat(59)}…) + 1`);
    const sixty = `const a = x < ${'b'.repeat(60)};\n`;
    expect(suggest('src/a.ts', sixty, all(sixty))[1].name).toBe(`src/a.ts:1:15 step: ${'b'.repeat(60)} becomes (${'b'.repeat(60)}) + 1`);
    const lines = 'const a = x <\n  b +\n  c;\n';
    expect(suggest('src/a.ts', lines, new Set([1])).map((m) => m.name)).toEqual(['src/a.ts:1:13 bound: < becomes <=', 'src/a.ts:2:3 step: b + c becomes (b + c) + 1', 'src/a.ts:2:3 step: b + c becomes (b + c) - 1']);
    // The step is built from the source as written, never from the name's one line: a line comment inside the right side keeps its
    // line end, and a text with two spaces keeps both.
    const commented = 'const a = x <\n  b // c\n  + d;\n';
    expect(suggest('src/a.ts', commented, new Set([1])).slice(1).map((m) => applied(commented, m))).toEqual([
      'const a = x <\n  (b // c\n  + d) + 1;\n',
      'const a = x <\n  (b // c\n  + d) - 1;\n',
    ]);
    expect(suggest('src/a.ts', "const a = x < 'a  b'.length;\n", new Set([1]))[1].to).toBe("const a = x < ('a  b'.length) + 1;");
  });

  it('suggests only for a comparison whose operator is on a changed line', () => {
    const text = 'const a = x < 1;\nconst b = y\n  > 2;\nconst c = z < 3;\n';
    expect(bounds('src/a.ts', text, new Set([2])).map((m) => m.name)).toEqual([]);
    expect(bounds('src/a.ts', text, new Set([3])).map((m) => m.name)).toEqual(['src/a.ts:3:3 bound: > becomes >=']);
    expect(bounds('src/a.ts', text, new Set()).length).toBe(0);
    const atStart = 'const b = y\n> 2;\nconst c = 1;\n';
    expect(bounds('src/a.ts', atStart, new Set([2])).map((m) => [m.name, m.from, m.to])).toEqual([['src/a.ts:2:1 bound: > becomes >=', '> 2;', '>= 2;']]);
    expect(bounds('src/a.ts', atStart, new Set([1, 3]))).toEqual([]);
  });

  it('finds the operator past a comment that holds one, and takes no type bracket or arrow for a bound', () => {
    const text = 'const a = x /* < */ < 1;\nconst f = (v: Array<number>): Map<string, number> => new Map<string, number>();\n';
    const mutants = bounds('src/a.ts', text, all(text));
    expect(mutants.map((m) => m.to)).toEqual(['const a = x /* < */ <= 1;']);
    const to = (line) => bounds('src/a.ts', line, new Set([1, 2])).map((m) => m.to);
    expect(to('const a = x < /* < */ 1;')).toEqual(['const a = x <= /* < */ 1;']);
    expect(to('const a = x /*<*/< 1;')).toEqual(['const a = x /*<*/<= 1;']);
    expect(to('const a = x // <\n  < 1;')).toEqual(['  <= 1;']);
  });

  it('drops each operand of a chain with the operator beside it', () => {
    const text = 'const ok = a.left === b.left && a.right === b.right && near(a, b);\n';
    const mutants = suggest('src/a.ts', text, all(text));
    expect(mutants.map((m) => m.name)).toEqual([
      'src/a.ts:1:12 clause dropped from &&: a.left === b.left',
      'src/a.ts:1:33 clause dropped from &&: a.right === b.right',
      'src/a.ts:1:56 clause dropped from &&: near(a, b)',
    ]);
    expect(mutants.map((m) => m.to)).toEqual([
      'const ok = a.right === b.right && near(a, b);',
      'const ok = a.left === b.left && near(a, b);',
      'const ok = a.left === b.left && a.right === b.right;',
    ]);
  });

  it('takes a chain of another operator, in brackets or not, for one operand, and gives it its own mutants', () => {
    const text = 'const ok = a && (b || c);\nconst or = d || e && f;\nconst and = g && h || i;\n';
    const mutants = suggest('src/a.ts', text, all(text));
    expect(mutants.map((m) => m.to)).toEqual([
      'const ok = (b || c);', 'const ok = a;', 'const ok = a && (c);', 'const ok = a && (b);',
      'const or = e && f;', 'const or = d;', 'const or = d || f;', 'const or = d || e;',
      'const and = i;', 'const and = g && h;', 'const and = h || i;', 'const and = g || i;',
    ]);
  });

  it('drops only the operands that start on a changed line, and leaves ?? alone', () => {
    const text = 'const ok = first(a) &&\n  second(a) &&\n  third(a);\nconst v = a ?? b;\n';
    expect(suggest('src/a.ts', text, new Set([2, 4])).map((m) => [m.name, m.to])).toEqual([
      ['src/a.ts:2:3 clause dropped from &&: second(a)', 'const ok = first(a) &&'],
    ]);
    const [m] = suggest('src/a.ts', text, new Set([2]));
    expect(applied(text, m)).toBe('const ok = first(a) &&\n  third(a);\nconst v = a ?? b;\n');
  });

  it('cuts a long operand short in the name, to sixty characters', () => {
    const long = `check(${'x'.repeat(70)})`;
    const exact = `check(${'y'.repeat(53)})`;
    const names = suggest('src/a.ts', `const ok = ${long} && ${exact};\n`, new Set([1])).map((m) => m.name);
    expect(names).toEqual([`src/a.ts:1:12 clause dropped from &&: ${long.slice(0, 59)}…`, `src/a.ts:1:93 clause dropped from &&: ${exact}`]);
    const over = `check(${'z'.repeat(54)})`;
    expect(suggest('src/a.ts', `const ok = ${over} && y;\n`, new Set([1]))[0].name).toBe(`src/a.ts:1:12 clause dropped from &&: ${over.slice(0, 59)}…`);
  });

  it('widens the text of a mutant until it is in the file once, so the runner can place it', () => {
    const text = ['function one(x) {', '  return x < 1;', '}', 'function two(x) {', '  return x < 1;', '}', ''].join('\n');
    const mutants = bounds('scripts/a.mjs', text, new Set([5]));
    expect(mutants).toHaveLength(1);
    expect(mutants[0].from).toBe('function two(x) {\n  return x < 1;\n}');
    expect(applied(text, mutants[0])).toBe(['function one(x) {', '  return x < 1;', '}', 'function two(x) {', '  return x <= 1;', '}', ''].join('\n'));
    const first = bounds('scripts/a.mjs', text, new Set([2]));
    expect(applied(text, first[0])).toBe(['function one(x) {', '  return x <= 1;', '}', 'function two(x) {', '  return x < 1;', '}', ''].join('\n'));
  });

  it('places a mutant on the last line of a file with no line end, and on a line that repeats to the end', () => {
    expect(bounds('src/a.ts', 'const a = x < 1;', new Set([1])).map((m) => [m.from, m.to])).toEqual([['const a = x < 1;', 'const a = x <= 1;']]);
    const twice = 'f(x < 1);\nf(x < 1);';
    const mutants = bounds('src/a.ts', twice, new Set([2]));
    expect(applied(twice, mutants[0])).toBe('f(x < 1);\nf(x <= 1);');
    expect(applied(twice, bounds('src/a.ts', twice, new Set([1]))[0])).toBe('f(x <= 1);\nf(x < 1);');
  });

  it('reads TypeScript and plain modules, each as what it is', () => {
    expect(bounds('src/a.ts', 'const a: number = x < 1;\n', new Set([1]))).toHaveLength(1);
    // In a plain module `f < g > (h)` is two comparisons; read as TypeScript it would be a call with a type argument.
    expect(bounds('scripts/a.mjs', 'const r = f < g > (h);\n', new Set([1]))).toHaveLength(2);
  });

  it('a mutant that leaves the file unparsed breaks its syntax; one that still parses, or of a file that never did, does not (L-103)', () => {
    const original = 'function f(x: unknown): boolean {\n  try {\n    return g(x);\n  } catch {\n    return false;\n  }\n}\n';
    // The try made a plain block leaves its catch with nothing to belong to.
    expect(breaksSyntax('server/a.ts', original, original.replace('  try {', '  {'))).toBe(true);
    // The whole try taken out still parses.
    expect(breaksSyntax('server/a.ts', original, 'function f(x: unknown): boolean {\n  return g(x);\n}\n')).toBe(false);
    // A type annotation is TypeScript: read as a plain module it would not parse.
    expect(breaksSyntax('server/a.ts', original, original.replace('return false', 'return true'))).toBe(false);
    expect(breaksSyntax('scripts/a.mjs', 'const a = 1;\n', 'const a = ;\n')).toBe(true);
    // A file that does not parse to begin with (not a module) is never said to be broken.
    expect(breaksSyntax('docs/a.md', '# A title {', '# A title {{')).toBe(false);
  });

  it('refuses a mutant that parses but that V8 would not load: a break left outside its loop, a name declared twice', () => {
    const loop = 'export function f(x: boolean): void {\n  for (;;) {\n    if (x) break;\n  }\n}\n';
    expect(breaksSyntax('server/a.ts', loop, loop.replace('  for (;;) {', '  {'))).toBe(true);
    const names = 'export function g(): number {\n  let a = 1;\n  return a;\n}\n';
    expect(breaksSyntax('server/a.ts', names, names.replace('  return a;', '  let a = 2;\n  return a;'))).toBe(true);
  });

  it('refuses a mutant whose regular expression V8 would not make, and passes one it would', () => {
    const original = 'export const digits = /^\\d+$/;\n';
    expect(breaksSyntax('server/a.ts', original, original.replace('\\d+$', '\\d++$'))).toBe(true);
    expect(breaksSyntax('server/a.ts', original, original.replace('\\d+$', '\\d{2,1}$'))).toBe(true);
    expect(breaksSyntax('server/a.ts', original, original.replace('\\d+$', '\\d*$'))).toBe(false);
    // Read with its flags: '\\-' is no escape in a unicode expression, though it is one without.
    expect(breaksSyntax('server/a.ts', 'export const a = /a/u;\n', 'export const a = /\\-/u;\n')).toBe(true);
    expect(badRegexes({ body: [{ regex: { pattern: '(?<a>x)(?<a>y)', flags: '' } }, { regex: { pattern: 'x', flags: 'g' } }] })).toHaveLength(1);
  });

  it('reads .mts, .cts and upper-case .TS files as TypeScript and .tsx as TSX, so a mutant that breaks one is refused', () => {
    expect(['a.ts', 'a.mts', 'a.cts', 'A.TS', 'a.tsx', 'a.jsx', 'a.mjs', 'a.js', 'a.md'].map(langOf)).toEqual(['ts', 'ts', 'ts', 'ts', 'tsx', 'jsx', 'js', 'js', 'js']);
    expect(breaksSyntax('scripts/a.mts', 'export const x: number = 1;\n', 'export const x: number = ;\n')).toBe(true);
    expect(breaksSyntax('src/a.tsx', 'export const a = <div>{1 as number}</div>;\n', 'export const a = <div>{1 as number};\n')).toBe(true);
  });

  it('hands the parser the path and the text, and reads what it returns', () => {
    const seen = [];
    const parse = (path, text) => { seen.push([path, text]); return { program: { type: 'Program', body: [] }, comments: [] }; };
    expect(suggest('src/a.ts', 'x < 1', new Set([1]), parse)).toEqual([]);
    expect(seen).toEqual([['src/a.ts', 'x < 1']]);
  });
  it('tells two bounds on one line apart by their column', () => {
    expect(suggest('src/a.ts', 'const ok = a < b && c < d;\n', new Set([1])).map((m) => m.name).filter((n) => n.includes('bound'))).toEqual(['src/a.ts:1:14 bound: < becomes <=', 'src/a.ts:1:23 bound: < becomes <=']);
  });

  it('finds the operator after a left side that holds its character', () => {
    expect(bounds('src/a.ts', 'const many = xs.filter((v) => v.ok).length > 2;\n', new Set([1])).map((m) => m.to)).toEqual(['const many = xs.filter((v) => v.ok).length >= 2;']);
  });

  it('takes an operand of several lines by the line it starts on, and names it on one line', () => {
    const text = 'const ok = ready &&\n  near(\n    a,\n    b,\n  );\n';
    expect(suggest('src/a.ts', text, new Set([2])).map((m) => m.name)).toEqual(['src/a.ts:2:3 clause dropped from &&: near( a, b, )']);
    expect(suggest('src/a.ts', text, new Set([3, 4, 5]))).toEqual([]);
  });

  it('widens a pattern a step each way: a negated class under * or + becomes a dot, a + becomes *, the opening ^ and the closing $ go (L-010, recurrence 69)', () => {
    const of = (pattern) => patternMutants(pattern).map((m) => [m.start, m.end, m.to, m.what]);
    expect(of(String.raw`\$\{[^}]*\}`)).toEqual([[4, 8, '.', 'class [^}] becomes .']]);
    expect(of('^a+$')).toEqual([[0, 1, '', 'anchor ^ dropped'], [2, 3, '*', 'quantifier + becomes *'], [3, 4, '', 'anchor $ dropped']]);
    expect(of('x[^a]+b')).toEqual([[1, 5, '.', 'class [^a] becomes .'], [5, 6, '*', 'quantifier + becomes *']]);
    expect(of(String.raw`[^\]]*`)).toEqual([[0, 5, '.', String.raw`class [^\]] becomes .`]]);
    // A class that is not negated, or under no star or plus, stays.
    for (const pattern of ['[a]*', '[a^]*', '[^a]', '[^a]?', '[^a]{2}', '[^a]b*']) expect(of(pattern), pattern).toEqual([]);
    // An escaped character is a plain one, and so are a plus and the anchors inside a class.
    for (const pattern of [String.raw`a\+`, String.raw`\^a`, String.raw`a\$`, String.raw`\[^a]*`, '[+$^]', '[a+]']) expect(of(pattern), pattern).toEqual([]);
    // On the bound: a pattern of two characters keeps its anchor's mutant, and one of two anchors both.
    expect(of('^a')).toEqual([[0, 1, '', 'anchor ^ dropped']]);
    expect(of('a$')).toEqual([[1, 2, '', 'anchor $ dropped']]);
    expect(of('^$')).toEqual([[0, 1, '', 'anchor ^ dropped'], [1, 2, '', 'anchor $ dropped']]);
    // Only the anchor that opens the pattern and the one that closes it, and never the whole pattern.
    for (const pattern of ['a^b', 'a$b', 'a|^b', '(a$)|b', '^', '$']) expect(of(pattern), pattern).toEqual([]);
  });

  it('suggests a pattern\'s mutants for a regular expression on a changed line, placed in the source after its opening slash', () => {
    const text = String.raw`const parts = s.split(/\$\{[^}]*\}/);` + '\nconst whole = /^b+$/.test(s);\nconst c = `^b+$`;';
    const first = suggest('src/a.ts', text, new Set([1]));
    expect(first.map((m) => m.name)).toEqual(['src/a.ts:1:28 pattern: class [^}] becomes .']);
    expect(applied(text, first[0])).toBe(text.replace('[^}]*', '.*'));
    const second = suggest('src/a.ts', text, new Set([2]));
    expect(second.map((m) => m.name)).toEqual(['src/a.ts:2:16 pattern: anchor ^ dropped', 'src/a.ts:2:18 pattern: quantifier + becomes *', 'src/a.ts:2:19 pattern: anchor $ dropped']);
    expect(second.map((m) => applied(text, m).split('\n')[1])).toEqual(['const whole = /b+$/.test(s);', 'const whole = /^b*$/.test(s);', 'const whole = /^b+/.test(s);']);
    // A text that only looks like a pattern is none.
    expect(suggest('src/a.ts', text, new Set([3]))).toEqual([]);
  });

  it('counts the places a text stands in another, overlapping ones too', () => {
    expect(occurrences('abcabc', 'bc')).toBe(2);
    expect(occurrences('abc', 'x')).toBe(0);
    expect(occurrences('aaa', 'aa')).toBe(2);
    expect(occurrences('abc', 'abc')).toBe(1);
    expect(occurrences('abc', '')).toBe(0);
  });

  it('places a mutant in a block that repeats three times in a row on the line it names', () => {
    const thrice = 'f(x < 1);\nf(x < 1);\nf(x < 1);';
    expect(applied(thrice, suggest('src/a.ts', thrice, new Set([3]))[0])).toBe('f(x < 1);\nf(x < 1);\nf(x <= 1);');
    expect(applied(thrice, suggest('src/a.ts', thrice, new Set([2]))[0])).toBe('f(x < 1);\nf(x <= 1);\nf(x < 1);');
    const pairs = 'a();\nb(x < 1);\na();\nb(x < 1);\na();\nb(x < 1);';
    expect(applied(pairs, suggest('src/a.ts', pairs, new Set([6]))[0])).toBe('a();\nb(x < 1);\na();\nb(x < 1);\na();\nb(x <= 1);');
  });

  describe('the changed code of a branch', () => {
    const diff = ['+++ b/src/a.ts', '@@ -1 +2,2 @@', '+x', '+y', '+++ b/src/a.test.ts', '@@ -1 +1 @@', '+t', '+++ b/docs/GDD.md', '@@ -1 +1 @@', '+d'].join('\n');
    const git = (answers) => (...args) => answers[args.slice(0, 2).join(' ')] ?? answers[args[0]] ?? { status: 1, stdout: '' };
    const calls = [];
    const repo = (...args) => { calls.push(args.join(' ')); return git({ 'merge-base': { status: 0, stdout: 'abc\n' }, diff: { status: 0, stdout: diff }, 'ls-files': { status: 0, stdout: 'scripts/new.mjs\nscripts/new.test.mjs\n\n' } })(...args); };
    const read = (path) => ({ 'scripts/new.mjs': 'one\ntwo\nthree', 'scripts/new.test.mjs': 'x' })[path];

    it('is the diff against the merge base and every line of an untracked file, code only', () => {
      const files = changedCode(repo, read);
      expect([...files].map(([path, lines]) => [path, [...lines]])).toEqual([['src/a.ts', [2, 3]], ['scripts/new.mjs', [1, 2, 3]]]);
      expect(calls).toEqual(['merge-base origin/main HEAD', 'diff -U0 --no-color abc -- src server scripts', 'ls-files --others --exclude-standard -- src server scripts']);
    });

    it('takes the base it is given, and is null without a merge base', () => {
      calls.length = 0;
      changedCode(repo, read, 'some/base');
      expect(calls[0]).toBe('merge-base some/base HEAD');
      expect(changedCode(git({}), read)).toBeNull();
    });
  });
});
