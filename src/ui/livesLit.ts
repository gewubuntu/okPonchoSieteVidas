// GDD-UI-02, "Loading": how far the loading screen's lives are lit. Pure; loadingScreen.ts draws them.
import { LIVES_MAX } from '../config/tuning';

/** The lives lit with `share` (0 to 1) of a scene's files in, `from` of them lit before it. */
export const livesLit = (share: number, from: number): number => from + Math.floor(share * (LIVES_MAX - from));
