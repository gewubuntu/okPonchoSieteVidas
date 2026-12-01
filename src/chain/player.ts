// GDD-UI-06: the player screen the title's player chip opens. Pure, no Phaser: the title hands over the pause events since the last
// frame (`titleFrame`, `src/sim/title.ts`, with `playerEvent` handed in only with the switch on, GDD-CHAIN-01) and the scene draws the result.
import type { PauseEvent } from '../sim/pause';
import type { ServerConfigRead } from './serverConfig';

/**
 * The player screen's rows, top to bottom (GDD-UI-06): "Connect wallet" for a guest, the hero (Poncho), and Back. Picking `account` opens
 * nothing yet (a placeholder: the sign-in is a later PR), and picking `hero` opens nothing (hero select is not in the first wave).
 */
export type PlayerRow = 'account' | 'hero' | 'back';
// The first row's name, `account`, is in no text, so `npm run switch:check` looks for it to see this module in a bundle (L-112).
export const PLAYER_ROWS: readonly PlayerRow[] = ['account', 'hero', 'back'];

/** The row the player screen opens on, every time. */
const PLAYER_FIRST: PlayerRow = PLAYER_ROWS[0]!;

/**
 * One event on the open player screen, which only the sideways screen takes (callers handle orientation), as `settingsEvent` does for
 * the settings screen, returning `{ row }` or `'back'`, which means leave and nothing else (the Back row is `{ row: 'back' }`). Up and Down
 * choose a row (no wrap-around), Enter, Space or Z picks Back, Escape, P and the gamepad's start leave. The pause button is hidden on the
 * title, so its place is a plain spot, as on the settings screen. A tap chooses its row, a tap on Back leaves, any other tap does nothing.
 */
function playerEventOf(row: PlayerRow, event: PauseEvent): { row: PlayerRow } | 'back' {
  const index = PLAYER_ROWS.indexOf(row);
  if (typeof event === 'object') {
    if (event.player === 'back') return 'back';
    return { row: event.player ?? row };
  }
  switch (event) {
    case 'menuUp':
      return { row: PLAYER_ROWS[Math.max(0, index - 1)]! };
    case 'menuDown':
      return { row: PLAYER_ROWS[Math.min(PLAYER_ROWS.length - 1, index + 1)]! };
    case 'pick':
      return row === 'back' ? 'back' : { row };
    case 'key':
    case 'start':
      return 'back';
    default: // menuLeft, menuRight, button, blur, portrait, landscape
      return { row };
  }
}

/** The handler `titleFrame` is handed: the player screen's event function, with the row it opens on. */
// Marked pure: `Object.assign` changes its first argument, so without the mark the bundler keeps this module in a build with the switch off
// even though nothing there uses it (GDD-CHAIN-01; `npm run switch:check` looks for this module's row `account`).
export const playerEvent = /* @__PURE__ */ Object.assign(playerEventOf, { first: PLAYER_FIRST });
export type PlayerHandler = typeof playerEvent;

/** What the screen shows of the server: `noServer` when its config could not be read, else a guest (the only player built). */
export type PlayerState = 'guest' | 'noServer';

/**
 * `noServer` only when the read came back `{ ok: false }`. Not in yet (null) is `guest`: a placeholder, since no "connecting" state is in
 * the GDD (GDD-UI-06).
 */
export const playerState = (read: ServerConfigRead | null): PlayerState => (read !== null && !read.ok ? 'noServer' : 'guest');

/**
 * Whether a row is drawn greyed (GDD-UI-06: with no server "everything of the wallet is greyed with one line that says why"): of the rows
 * built, `account` (the "Connect wallet" row) only. A greyed row can still be chosen; it only changes how it is drawn and shows the line.
 */
export const rowGreyed = (row: PlayerRow, state: PlayerState): boolean => state === 'noServer' && row === 'account';
