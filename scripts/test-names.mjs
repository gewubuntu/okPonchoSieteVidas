// Whether a test source writes a test's name, and whether a config's list of patterns holds a file: the searches behind a list that opts
// tests out of a run by their full name (GDD-PRG-01, `src/levels/cling-unlocked.test.ts`). They live here, not in that test file, so that
// `node scripts/mutate.mjs --suggest` lists their mutants and `scripts/test-names.test.mjs` holds a fixture each must refuse (L-010,
// recurrence 68: written inside the test file, the search took any template in a source for a test's name, and a name no test had passed).

/** A text as a pattern that matches only itself. */
const escape = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The end of the first place at or after `at` where `source` writes the name `part`, or -1: in single quotes (an apostrophe escaped), in
 * double quotes, or as the template that opens an `it(`, `test(` or `describe(` call, whose `${}` parts stand for any text, as a test made
 * in a loop is written (2-3's `rebound ${after}`). No other template names a test: an assertion's message of `${a} ${b}` fits almost any
 * name. The end is given, not the start, so that the next part of a name is looked for after this one. Of a name written as a template
 * only the fixed text is compared: a value its loop never makes (`rebound 9`) is found all the same.
 */
export function nameEnd(source, part, at) {
  const ends = [`'${part.replaceAll("'", "\\'")}'`, `"${part}"`]
    .map((quoted) => ({ i: source.indexOf(quoted, at), n: quoted.length }))
    .filter(({ i }) => i !== -1)
    .map(({ i, n }) => i + n);
  if (ends.length > 0) return Math.min(...ends);
  for (const m of source.matchAll(/\b(?:it|test|describe)\(`([^`\n]*\$\{[^`\n]*)`/g)) {
    if (m.index < at) continue;
    const fits = new RegExp(`^${m[1].split(/\$\{[^}]*\}/).map(escape).join('.+')}$`);
    if (fits.test(part)) return m.index + m[0].length;
  }
  return -1;
}

/**
 * Whether `source` writes every part of the full name `name` (`describe > test`), each after the one before it, as a describe's name
 * comes before its tests': one place never stands for two parts.
 */
export const namesTest = (source, name) => name.split(' > ').reduce((at, part) => (at === -1 ? -1 : nameEnd(source, part, at)), 0) !== -1;

/** Whether `path` matches one of the patterns of a test config's list (`**` any folders, `*` any text within one). */
export const listed = (patterns, path) =>
  patterns.some((p) => new RegExp(`^${p.split('**').map((part) => part.split('*').map(escape).join('[^/]*')).join('.*')}$`).test(path));
