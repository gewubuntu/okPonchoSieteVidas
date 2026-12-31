import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { levelById } from '../src/levels/index';
import { firstDifference } from '../src/levels/tape';
import { readRecord, replay } from '../src/sim/replay';

// GDD-TEC-09 rule 6 (user, 2026-11-30: "Add Firefox and WebKit (Recommended)"): each bot's record (`e2e/records/`, kept equal to its run by
// the level tests, `src/levels/recordFiles.ts`) is replayed here in Node, the spec's own process, and in the engine of the project (Chromium
// on `desktop`, Firefox, WebKit: `playwright.config.ts`), and every step's state hash must be the same. This spec only reads the records
// (L-040: nothing is written under `e2e/` while Playwright runs).

const dir = new URL('./records/', import.meta.url);
const names = readdirSync(dir)
  .filter((f) => f.endsWith('.txt'))
  .map((f) => f.replace(/\.txt$/, ''));
names.sort();

/** What a replay gives: the hash after each step, and the step the clear came on. */
interface Replayed {
  readonly hashes: readonly string[];
  readonly clearStep: number | null;
}

/** The record as the module under `src/` replays it in Node. */
function replayInNode(text: string): Replayed {
  const record = readRecord(text, 100000);
  if (record === null) throw new Error('the record does not read');
  const { hashes, clearStep } = replay(record, levelById(record.header.level)!.level);
  return { hashes, clearStep };
}

test.describe('GDD-TEC-09 a bot record replays alike in this engine and in Node', () => {
  // Measured: the longest of the first fifteen takes 2.2 s in Firefox and 1.8 s in WebKit (3-3, about 2750 steps, most of it the page loading the
  // levels' modules from the dev server); 60 s leaves room for a cold dev server on a slow runner.
  test.setTimeout(60_000);
  for (const name of names) {
    test(`GDD-TEC-09 ${name} replays alike`, async ({ page }) => {
      const text = readFileSync(new URL(`${name}.txt`, dir), 'utf8');
      const inNode = replayInNode(text);
      expect(inNode.hashes.length).toBeGreaterThan(0);
      expect(inNode.clearStep).toBe(inNode.hashes.length);

      // A file the dev server serves as it is (an unknown path would give the game's `index.html`): the game does not boot, and the modules
      // import from the dev server's own origin as in the game. Not a page made by `page.route`: Firefox interrupts the navigation to one.
      await page.goto('/package.json');
      const inPage = await page.evaluate(async (record): Promise<Replayed> => {
        // The paths are strings so that the typecheck does not resolve them: the dev server serves the modules, whatever the engine.
        const sim = '/src/sim/replay.ts';
        const levels = '/src/levels/index.ts';
        const { readRecord: read, replay: run } = await import(/* @vite-ignore */ sim);
        const { levelById: byId } = await import(/* @vite-ignore */ levels);
        const parsed = read(record, 100000);
        if (parsed === null) throw new Error('the record does not read in the page');
        const { hashes, clearStep } = run(parsed, byId(parsed.header.level).level);
        return { hashes, clearStep };
      }, text);

      const at = firstDifference(inNode.hashes, inPage.hashes);
      expect(at, at < 0 ? '' : `step ${at}: Node ${inNode.hashes[at]}, this engine ${inPage.hashes[at]}`).toBe(-1);
      expect(inPage.clearStep).toBe(inNode.clearStep);
    });
  }
});
