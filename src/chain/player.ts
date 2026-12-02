// GDD-UI-06: the player screen the title's player chip opens. Pure, no Phaser: the title hands over the pause events since the last
// frame (`titleFrame`, `src/sim/title.ts`, with `playerEvent` handed in only with the switch on, GDD-CHAIN-01) and the scene draws the result.
import type { PauseEvent } from '../sim/pause';
import type { ServerConfigRead } from './serverConfig';
import type { ChainText } from './text';
import { shortAddress, type WalletSession } from './wallet';

/**
 * The player screen's rows, top to bottom (GDD-UI-06): "Connect wallet" / "Sign out", the hero (Poncho), and Back. Picking `account`
 * requests an account action (sign in or sign out depending on state), and picking `hero` opens nothing (hero select is not in the first wave).
 */
export type PlayerRow = 'account' | 'hero' | 'back';
// The first row's name, `account`, is in no text, so `npm run switch:check` looks for it to see this module in a bundle (L-114).
export const PLAYER_ROWS: readonly PlayerRow[] = ['account', 'hero', 'back'];

/** The row the player screen opens on, every time. */
const PLAYER_FIRST: PlayerRow = PLAYER_ROWS[0]!;

/**
 * One event on the open player screen, which only the sideways screen takes (callers handle orientation), as `settingsEvent` does for
 * the settings screen, returning `{ row, action? }` or `'back'`, which means leave and nothing else (the Back row is `{ row: 'back' }`).
 * Up and Down choose a row (no wrap-around), Enter, Space or Z picks Back or requests the account action on `account`, Escape, P and the
 * gamepad's start leave. The pause button is hidden on the title, so its place is a plain spot, as on the settings screen. A tap chooses
 * its row, a tap on Back leaves, a tap on `account` requests the account action, any other tap does nothing.
 */
function playerEventOf(row: PlayerRow, event: PauseEvent): { row: PlayerRow; action?: 'account' } | 'back' {
  const index = PLAYER_ROWS.indexOf(row);
  if (typeof event === 'object') {
    if (event.player === 'back') return 'back';
    if (event.player === 'account') return { row: 'account', action: 'account' };
    return { row: event.player ?? row };
  }
  switch (event) {
    case 'menuUp':
      return { row: PLAYER_ROWS[Math.max(0, index - 1)]! };
    case 'menuDown':
      return { row: PLAYER_ROWS[Math.min(PLAYER_ROWS.length - 1, index + 1)]! };
    case 'pick':
      if (row === 'back') return 'back';
      if (row === 'account') return { row: 'account', action: 'account' };
      return { row };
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

/** GDD-UI-06: the four player states drawn on the player chip and player screen. */
export type PlayerState = 'guest' | 'signingIn' | 'wallet' | 'noServer';

/**
 * `noServer` when the server config read came back `{ ok: false }`, otherwise the wallet session's state. Not in yet (null) defers to the
 * session (`guest` on boot): a placeholder, since no "connecting" state is in the GDD (GDD-UI-06).
 */
export const playerState = (read: ServerConfigRead | null, session: WalletSession = { status: 'guest' }): PlayerState =>
  read !== null && !read.ok ? 'noServer' : session.status;

/**
 * Whether a row is drawn greyed (GDD-UI-06: with no server "everything of the wallet is greyed with one line that says why"; during
 * `signingIn` the account row is greyed with no no-server line). A greyed row can still be chosen; it only changes how it is drawn.
 */
export const rowGreyed = (row: PlayerRow, state: PlayerState): boolean => (state === 'noServer' || state === 'signingIn') && row === 'account';

/** What picking the `account` row does in `state`, or null when picking it does nothing (`signingIn`, `noServer`). */
export type AccountAction = 'signIn' | 'signOut';
export const accountAction = (state: PlayerState): AccountAction | null =>
  state === 'guest' ? 'signIn' : state === 'wallet' ? 'signOut' : null;

/** The text shown on the title's player chip (GDD-UI-06). */
export const chipLabel = (state: PlayerState, session: WalletSession, text: ChainText): string => {
  if (state === 'wallet' && session.status === 'wallet') return shortAddress(session.wallet);
  if (state === 'signingIn') return text.signingIn;
  return text.guest;
};

/** The label and right-hand value shown on the `account` row of the player screen (GDD-UI-06). */
export const accountRowDisplay = (state: PlayerState, session: WalletSession, text: ChainText): { label: string; value: string | null } => {
  if (state === 'wallet' && session.status === 'wallet') return { label: text.signOut, value: shortAddress(session.wallet) };
  if (state === 'signingIn') return { label: text.signingIn, value: null };
  return { label: text.connectWallet, value: null };
};
