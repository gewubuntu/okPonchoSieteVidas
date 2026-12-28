import { configDefaults, defineConfig } from 'vitest/config';
import vite from './vite.config';

// The tests a commit waits for (`node scripts/check.mjs`; user, 2026-12-28): `npm test` without the files that take most of its time. Those run
// in CI on every pull request, and here with `npm test` or by name (`npx vitest run <file>`): run the ones your change is about. A file
// belongs in SLOW when it alone takes 5 seconds or more; a new one runs in the quick set until it is listed.
const SLOW = [
  'src/levels/level3-1.test.ts',
  'src/levels/level3-2*.test.ts',
  'src/levels/level3-3*.test.ts',
  'src/levels/level2-{2,4}.test.ts',
  'src/levels/lab3{c,t}.test.ts',
  'src/levels/lab4l.test.ts',
  'src/levels/sightSweep.test.ts',
  'server/http/node.test.ts',
  'scripts/server-log-check.test.mjs',
  'scripts/art/**',
];

export default defineConfig((env) => {
  const base = vite(env);
  return { ...base, test: { ...base.test, exclude: [...configDefaults.exclude, 'src/levels/sight.test.ts', ...SLOW] } };
});
