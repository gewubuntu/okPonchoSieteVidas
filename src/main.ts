import Phaser from 'phaser';
import { loadServerConfig } from './chain/serverConfig';
import { CHAIN_FEATURES } from './chain/switch';
import { loadWalletSession } from './chain/wallet';
import { syncWalletOnAuth, type SaveStorage } from './chain/walletSave';
import { ART_SCALE, BASE_HEIGHT, BASE_WIDTH, UI_LOOK } from './config/tuning';
import { SAVED_LEVELS, SAVED_OFRENDAS, SAVED_WORLD_LEVELS, SAVED_WORLDS } from './levels';
import { PlayScene } from './scenes/PlayScene';

// GDD-CHAIN-01, GDD-CHAIN-02, GDD-TEC-10: with the switch on, the server's config and returning wallet session are asked for as the game
// opens; the game does not wait for either.
if (CHAIN_FEATURES) {
  let storage: SaveStorage | null = null;
  try {
    storage = typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    // storage refused
  }
  const shape = { levels: SAVED_LEVELS, worlds: SAVED_WORLD_LEVELS };
  void loadServerConfig();
  void loadWalletSession(undefined, (wallet, fetchFn, isStillActive) =>
    syncWalletOnAuth({ wallet, fetchFn, storage, shape, ofrendas: SAVED_OFRENDAS, worlds: SAVED_WORLDS, isStillActive }).then(() => undefined),
  );
}

// GDD-ART-01: a 1920 x 1080 canvas (the 480 x 270 game pixels, each 4 x 4 art pixels), scaled to fit and centred (letterboxed on other aspect ratios).
new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: BASE_WIDTH * ART_SCALE,
  height: BASE_HEIGHT * ART_SCALE,
  backgroundColor: UI_LOOK.night,
  // GDD-TEC-02: the fixed-step loop catches up on a slow frame by itself (FixedStepper caps it). Phaser's own delta smoothing would hand it
  // 1/60 s for each of the first 120 frames whatever they took, so the simulation ran slow where the 1920 x 1080 canvas draws slowly.
  fps: { smoothStep: false },
  pixelArt: true,
  roundPixels: true,
  disableContextMenu: true,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  // GDD-TEC-03: Phaser's own limit is 6 on Android, so many small files would wait for each other there.
  loader: { maxParallelDownloads: 32 },
  // GDD-CTL-03: two or three simultaneous touches (move, jump, claw).
  input: { activePointers: 3 },
  scene: [PlayScene],
});
