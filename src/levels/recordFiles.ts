// GDD-TEC-09: the bots' records kept as files (`e2e/records/<name>.txt`), so that the cross-engine playtest (`e2e/replay-engines.spec.ts`)
// replays the very run each level test's bot makes. Test support only, as `tape.ts` is: nothing in the game imports it.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { RecordHeader } from '../sim/replay';

/** Where the bots' records are kept, from the repository's root. */
export const RECORDS_DIR = 'e2e/records';

/** A record's file name: its level id, then `.` and each ability the header turns on, sorted, joined with `.` (`0-1`, `0-1.glide`). */
export function recordName(header: RecordHeader): string {
  const on = Object.entries(header.abilities)
    .filter(([, value]) => value === true)
    .map(([key]) => key);
  on.sort();
  return [header.level, ...on].join('.');
}

export interface RecordIo {
  /** The file's text, or null when there is none. */
  read(path: string): string | null;
  write(path: string, text: string): void;
}

/** The repository's root, two folders up from here (as the tests that read `docs/GDD.md` find it). */
const root = new URL('../../', import.meta.url);

const fileIo: RecordIo = {
  read(path) {
    const file = new URL(path, root);
    return existsSync(file) ? readFileSync(file, 'utf8') : null;
  },
  write(path, text) {
    const file = new URL(path, root);
    mkdirSync(new URL('.', file), { recursive: true }); // a URL, not its pathname, which keeps a space as %20
    writeFileSync(file, text);
  },
};

/**
 * GDD-TEC-09: the kept file of `name` against `text`, the record the bot's run makes now. In write mode (`mode === 'write'`) it writes the
 * file and gives null. Otherwise null when the file holds exactly `text`; else a message: the file is missing, or differs, and either way
 * "run PONCHO_RECORDS=write npx vitest run src/levels to rewrite the records".
 * `npm run test:glide` (`PONCHO_GLIDE_UNLOCKED`) gives the bots the glide on top of their levels, so their runs are not the kept ones: it
 * neither writes nor compares.
 */
export function keptRecordProblem(
  name: string,
  text: string,
  mode: string | undefined = process.env['PONCHO_RECORDS'],
  io: RecordIo = fileIo,
): string | null {
  if (process.env['PONCHO_GLIDE_UNLOCKED'] !== undefined) return null;
  const path = `${RECORDS_DIR}/${name}.txt`;
  if (mode === 'write') {
    io.write(path, text);
    return null;
  }
  const kept = io.read(path);
  const how = 'run PONCHO_RECORDS=write npx vitest run src/levels to rewrite the records';
  if (kept === null) return `${path} is missing: ${how}`;
  return kept === text ? null : `${path} differs from the bot's run: ${how}`;
}
