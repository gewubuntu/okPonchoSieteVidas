import { configDefaults, defineConfig } from 'vitest/config';

// GDD-PRG-01 (user, 2026-12-07: "Everywhere, accept skips (Recommended)", whose option read "their tests play with it off and on"): the
// tests of the real levels of Worlds 0 to 3 again with the wall cling on, and in Worlds 0 to 2 the glide with it, as a player who has
// cleared 3-4 plays them (`src/levels/glide-unlocked.setup.ts`, `unlockedFor`). `PONCHO_GLIDE_UNLOCKED` is set too: the glide is
// unlocked, and the bots' runs are not their kept records (`src/levels/recordFiles.ts`). Four files of 3-3 are left out, its enemy and
// vulture sweeps: they took 3 to 7 minutes each, side by side in a trial run of World 3's files, and all their tests passed with the wall
// cling on in it (2026-12-08; Open Question 65 (d)). The rest matches `vite.config.ts`.
export default defineConfig({
  test: {
    include: [
      'src/levels/level0-1.test.ts',
      'src/levels/level1-*.test.ts',
      'src/levels/level2-*.test.ts',
      'src/levels/level3-*.test.ts',
      'src/levels/cling-unlocked.test.ts',
    ],
    exclude: [
      ...configDefaults.exclude,
      'src/levels/level3-3.enemies.test.ts',
      'src/levels/level3-3.vulture.test.ts',
      'src/levels/level3-3.vulture-answers.test.ts',
      'src/levels/level3-3.vulture-jump.test.ts',
    ],
    environment: 'node',
    testTimeout: 30000, // L-079
    env: { PONCHO_GLIDE_UNLOCKED: '1', PONCHO_CLING_UNLOCKED: '1' },
    setupFiles: ['src/levels/glide-unlocked.setup.ts'],
  },
});
