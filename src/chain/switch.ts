// GDD-CHAIN-01 ("Behind a switch"): given by `vite.config.ts` (`scripts/chain-switch.mjs`); undefined where no bundler defines it.
declare const __PONCHO_CHAIN__: boolean | undefined;

/**
 * Whether the lives, wallet and Pal features of the GDD's section 16 are in this build: on in the dev server, the tests and the
 * screenshots, off in the production build until the user turns them on (GDD-CHAIN-01, Decided, user, 2026-11-22). Every such feature
 * in the game sits behind this constant, written so that a build with it off holds none of its code: with the define `false`,
 * `if (CHAIN_FEATURES) ...` is removed by the bundler, and so is what only that branch imports. A source run with no define has them
 * off. It lives outside `src/config/`, `src/sim/` and `src/levels/`, the folders the simulation version is made of.
 */
export const CHAIN_FEATURES: boolean = typeof __PONCHO_CHAIN__ === 'boolean' && __PONCHO_CHAIN__;
