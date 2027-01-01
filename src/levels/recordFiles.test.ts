import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { readRecord, replay } from '../sim/replay';
import { levelById } from './index';
import { LEVEL_0_1 } from './level0-1';
import { keptRecordProblem, RECORDS_DIR, recordName, type RecordIo } from './recordFiles';
import { headerFor } from './tape';

/** A fake file store: `files` is what is "on disk", `writes` what was written. */
function fakeIo(files: Record<string, string>): { io: RecordIo; writes: [string, string][] } {
  const writes: [string, string][] = [];
  const io: RecordIo = {
    read: (path) => files[path] ?? null,
    write: (path, text) => void writes.push([path, text]),
  };
  return { io, writes };
}

/** Every kept record: one for each real level's bot, and one more for a bot given the glide on top of its level. */
const KEPT = ['0-1', '0-1.glide', '1-1', '1-2', '1-3', '1-4', '2-1', '2-2', '2-3', '2-4', '2-4.glide', '3-1', '3-2', '3-3', '3-4', '4-1', '4-2', '4-3', '4-4', '5-1', '5-2', '5-3', '5-4'];

describe('GDD-TEC-09 the kept records', () => {
  it('GDD-TEC-09 recordName names the level and its abilities, sorted', () => {
    expect(recordName(headerFor('0-1', LEVEL_0_1))).toBe('0-1');
    expect(recordName(headerFor('0-1', LEVEL_0_1, { glide: true }))).toBe('0-1.glide');
    // Given in the other order, the names still come sorted: glide before wallCling.
    expect(recordName(headerFor('0-1', LEVEL_0_1, { wallCling: true, glide: true }))).toBe('0-1.glide.wallCling');
    // An ability set to false is not on, so not named.
    expect(recordName(headerFor('0-1', LEVEL_0_1, { glide: false }))).toBe('0-1');
    expect(recordName(headerFor('0-1', LEVEL_0_1, { glide: true, wallCling: false }))).toBe('0-1.glide');
  });

  it('GDD-TEC-09 keptRecordProblem is null for a file that holds the text', () => {
    const { io, writes } = fakeIo({ 'e2e/records/x.txt': 'A\n' });
    expect(keptRecordProblem('x', 'A\n', undefined, io)).toBeNull();
    expect(writes).toEqual([]);
  });

  it('GDD-TEC-09 keptRecordProblem names a missing file', () => {
    const { io } = fakeIo({});
    const problem = keptRecordProblem('x', 'A\n', undefined, io);
    expect(problem).toContain('e2e/records/x.txt');
    expect(problem).toContain('missing');
    expect(problem).toContain('PONCHO_RECORDS=write npx vitest run src/levels');
  });

  it('GDD-TEC-09 keptRecordProblem names a file that differs', () => {
    const { io } = fakeIo({ 'e2e/records/x.txt': 'B\n' });
    const problem = keptRecordProblem('x', 'A\n', undefined, io);
    expect(problem).toContain('e2e/records/x.txt');
    expect(problem).toContain('differs');
    expect(problem).toContain('PONCHO_RECORDS=write npx vitest run src/levels');
  });

  it('GDD-TEC-09 in write mode it writes the file and is null, and writes nothing otherwise', () => {
    const written = fakeIo({ 'e2e/records/x.txt': 'B\n' });
    expect(keptRecordProblem('x', 'A\n', 'write', written.io)).toBeNull();
    expect(written.writes).toEqual([['e2e/records/x.txt', 'A\n']]);
    for (const mode of [undefined, 'yes']) {
      const idle = fakeIo({ 'e2e/records/x.txt': 'B\n' });
      expect(keptRecordProblem('x', 'A\n', mode, idle.io)).toContain('differs');
      expect(idle.writes).toEqual([]);
    }
  });

  it('GDD-TEC-09 under the unlocked glide keptRecordProblem neither compares nor writes', () => {
    // `npm run test:glide` gives the bots the glide on top of their levels, and `npm run test:cling` the wall cling too: their runs are not the kept ones.
    vi.stubEnv('PONCHO_GLIDE_UNLOCKED', '1');
    try {
      const { io, writes } = fakeIo({ 'e2e/records/x.txt': 'B\n' });
      expect(keptRecordProblem('x', 'A\n', undefined, io)).toBeNull();
      expect(keptRecordProblem('x', 'A\n', 'write', io)).toBeNull();
      expect(writes).toEqual([]);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("GDD-TEC-09 the kept records are the bots' runs of the real levels", () => {
    const names = readdirSync(new URL(`../../${RECORDS_DIR}/`, import.meta.url)).map((f) => f.replace(/\.txt$/, ''));
    names.sort();
    expect(names).toEqual(KEPT);
  });

  it('GDD-TEC-09 each kept record replays in Node to a clear on its last step', () => {
    const files = readdirSync(new URL(`../../${RECORDS_DIR}/`, import.meta.url)).filter((f) => f.endsWith('.txt'));
    expect(files).toHaveLength(KEPT.length);
    for (const file of files) {
      const text = readFileSync(new URL(`../../${RECORDS_DIR}/${file}`, import.meta.url), 'utf8');
      const record = readRecord(text, 100000);
      expect(record, file).not.toBeNull();
      const replayed = replay(record!, levelById(record!.header.level)!.level);
      expect(replayed.hashes.length, file).toBeGreaterThan(0);
      expect(replayed.clearStep, file).toBe(replayed.hashes.length);
    }
  });
});
