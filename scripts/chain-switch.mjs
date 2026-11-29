// GDD-CHAIN-01 ("Behind a switch"): the build switch for the lives, wallet and Pal features. That they are off in the production build
// until the user turns them on is Decided (user, 2026-11-22: "Off until I switch it on (Recommended)"); on in the dev server, the tests
// and the screenshots. How a build turns them on, `PONCHO_CHAIN=on` at build time, is the main session's placeholder, and setting it in
// the deploy workflow is a later step the user approves. `vite.config.ts` gives the answer to the game as `__PONCHO_CHAIN__`
// (`src/chain/switch.ts`).

/**
 * Whether the features are on for Vite's `command` (`serve` for the dev server and Vitest, `build` for `vite build`) and the value of
 * `PONCHO_CHAIN` (undefined: unset). Exactly `on` turns them on and exactly `off` off; any other value, or none, leaves them on for
 * `serve` and off for `build`.
 */
export function chainOn(command, env) {
  if (env === 'on') return true;
  if (env === 'off') return false;
  return command !== 'build';
}
