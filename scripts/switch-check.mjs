// GDD-CHAIN-01 ("Behind a switch"): a production build holds none of the lives, wallet and Pal features. `npm run switch:check` builds
// the game twice into folders of its own under the system's temporary folder, removed afterwards (so `dist/` is left as it is): once
// with PONCHO_CHAIN unset, as CI and the deploy build it, whose JavaScript must hold no trace of the features; and once with
// PONCHO_CHAIN=on, whose JavaScript must hold every marker, the control that shows the check can see what it looks for. Each feature added
// behind the switch adds its marker to MARKERS.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
/**
 * Texts only code behind the switch puts into a bundle: the game server's API paths (`src/chain/serverConfig.ts`), `hiloCount`, a
 * property name of the scene's record header (GDD-TEC-09, `src/chain/recording.ts`; a property name survives minifying),
 * `connectWallet`, a property name of the player screen's texts (GDD-UI-06, `src/chain/text.ts`), `account`, the first of the player
 * screen's rows (GDD-UI-06, `src/chain/player.ts`), `sign-in/nonce`, the nonce path of `src/chain/wallet.ts` (GDD-CHAIN-02), and
 * `:wallet:`, the per-wallet slot key infix of `src/chain/walletSave.ts` (GDD-PRG-02, GDD-CHAIN-02), each a
 * name in no text and no other marker, so the check sees every module a build could keep on its own (L-114).
 */
export const MARKERS = ['/api/v1/', 'hiloCount', 'connectWallet', 'account', 'sign-in/nonce', ':wallet:'];

/** The markers found in any of `texts`, in the order of MARKERS. */
export const chainTraces = (texts) => MARKERS.filter((marker) => texts.some((text) => text.includes(marker)));

/**
 * The line that fails the build with the switch on, or null: it must hold every marker, or the off build's check stops seeing the code that
 * marker stands for (a renamed property, a minifier that drops it) and still passes.
 */
export const missingOnProblem = (onTraces) => {
  const missing = MARKERS.filter((marker) => !onTraces.includes(marker));
  return missing.length > 0 ? `the build with PONCHO_CHAIN=on lacks ${missing.join(', ')}, so the check cannot see it` : null;
};

/** The text of every `.js` file under `dir` (a build, which holds no folder of that name). */
const scripts = (dir) =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((path) => path.endsWith('.js'))
    .map((path) => readFileSync(join(dir, path), 'utf8'));

/** Builds the game into a new temporary folder with `chain` as PONCHO_CHAIN (undefined: unset); its scripts' texts, or null if it failed. */
function build(chain) {
  const dir = mkdtempSync(join(tmpdir(), 'poncho-switch-'));
  try {
    const env = { ...process.env };
    delete env['PONCHO_CHAIN'];
    if (chain !== undefined) env['PONCHO_CHAIN'] = chain;
    const run = spawnSync('npx', ['vite', 'build', '--outDir', dir, '--emptyOutDir'], { cwd: ROOT, env, encoding: 'utf8' });
    return run.status === 0 ? scripts(dir) : null;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Exit 0 with two `ok` lines when the build with the switch off holds no marker and the one with it on holds every one; otherwise 1 and one line. */
function main() {
  const off = build(undefined);
  if (off === null) return fail('the build with PONCHO_CHAIN unset failed');
  const offTraces = chainTraces(off);
  if (offTraces.length > 0) return fail(`the build with PONCHO_CHAIN unset holds ${offTraces.join(', ')}`);
  console.log('ok    the build with PONCHO_CHAIN unset holds no trace of the features');
  const on = build('on');
  if (on === null) return fail('the build with PONCHO_CHAIN=on failed');
  const onTraces = chainTraces(on);
  const problem = missingOnProblem(onTraces);
  if (problem !== null) return fail(problem);
  console.log(`ok    the build with PONCHO_CHAIN=on holds ${onTraces.join(', ')}`);
  return 0;
}

function fail(line) {
  console.error(`FAIL  ${line}`);
  return 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main();
