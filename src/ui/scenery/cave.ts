// GDD-ART-06, GDD-WLD-24: World 5's scenery. A cave is no ground of tiles under a sky: water hollowed it out, so each level's rock is one picture drawn to its map
// (`scripts/art/make-cenote.mjs`), a pixel of it a game px, with a second of what stands still behind it: the dark, the falling light, the water and what lies in it.
// Behind both two strips of cave lag behind the camera, and where the level stands open to the sky two strips of sky and sunlit wall.
// Each picture is as large as the level or the screen, so each is cut into panes, only where it is seen (GDD-TEC-03, `cavePanes.ts`).
import type Phaser from 'phaser';
import { BASE_HEIGHT, CENOTE_ART, TILE } from '../../config/tuning';
import type { Level } from '../../sim/run';
import type { TileGrid } from '../../sim/tilemap';
import { parallaxOffset } from '../backdrop';
import { skyWindows } from '../cenoteLook';
import { CAVE_CELL, CAVE_CELLS } from './caveCells';
import { CAVE_FILES, CAVE_SHARED } from './caveFiles';
import { paneInView, panesOf, SEEN, type Pane } from './cavePanes';
import { riseShift, textureKey, type ArtSet, type CavePlace, type Place } from './looks';
import type { ArtLoader, Scenery } from './scenery';

/** In front of each other, back to front; the ground is at 1, as in every world (`scenery.ts`). */
const DEPTH = { far: -1, near: -0.5, sky: 0, rim: 0.05, back: 0.2, rock: 1 } as const;

/** A strip of cave: how tall, where its top is on the screen, how far it has moved along, and its panes, windows in the level that it is seen through. */
interface Strip {
  readonly height: number;
  y: number;
  x: number;
  readonly panes: readonly Phaser.GameObjects.TileSprite[];
}

export class CaveScenery implements Scenery {
  private far!: Strip;
  private near!: Strip;
  /** The open sky's strips, each in the window it is seen through, with its share of the camera's scroll. */
  private windows: { readonly strip: Phaser.GameObjects.TileSprite; readonly share: number }[] = [];
  private rock: readonly Phaser.GameObjects.Image[] = [];
  /** Every pane of the four layers, each shown only while it is in view. */
  private panes: readonly { readonly at: Pane; readonly image: Phaser.GameObjects.Image | Phaser.GameObjects.TileSprite }[] = [];
  private whole = 0;
  private offsetY = 0;

  constructor(private readonly place: CavePlace) {}

  private key(image: string): string {
    return textureKey('cenote', `${image}-${this.place}`);
  }

  preload(load: ArtLoader): void {
    const files = CAVE_FILES[this.place];
    for (const [image, file] of Object.entries(files)) load.image(this.key(image), file);
    for (const [image, file] of Object.entries(CAVE_SHARED)) load.image(textureKey('cenote', image), file);
  }

  create(scene: Phaser.Scene, level: Level): void {
    scene.cameras.main.setBackgroundColor(CENOTE_ART.dark);
    const cells = CAVE_CELLS[this.place];
    const seen = panesOf(cells, CAVE_CELL, SEEN.strips);
    const strip = (image: string, depth: number): Strip => {
      const { height } = scene.textures.getFrame(this.key(image));
      return { height, y: BASE_HEIGHT - height, x: 0, panes: seen.map((p) => scene.add.tileSprite(p.x, p.y, p.w, p.h, this.key(image)).setOrigin(0).setDepth(depth).setVisible(false)) };
    };
    this.far = strip('far', DEPTH.far);
    this.near = strip('near', DEPTH.near);
    this.windows = skyWindows(level).flatMap((w) =>
      (['sky', 'rim'] as const).map((image) => ({
        strip: scene.add.tileSprite(w.x, w.y, w.w, w.h, textureKey('cenote', image)).setOrigin(0).setDepth(DEPTH[image]),
        share: CENOTE_ART[image],
      })),
    );
    const still = (panes: readonly Pane[], depth: number, image: string, ...others: string[]): Phaser.GameObjects.Image[] =>
      panes.map((p) => {
        for (const key of [image, ...others].map((i) => this.key(i)).filter((k) => scene.textures.exists(k))) {
          // A texture outlives its level, and its panes with it.
          if (!scene.textures.get(key).has(paneName(p))) scene.textures.get(key).add(paneName(p), 0, p.x, p.y, p.w, p.h);
        }
        return scene.add.image(p.x, p.y, this.key(image), paneName(p)).setOrigin(0).setDepth(depth).setVisible(false);
      });
    const size = { width: level.world.width * TILE, height: level.world.height * TILE };
    const back = panesOf(cells, CAVE_CELL, SEEN.back, size);
    const rock = panesOf(cells, CAVE_CELL, SEEN.rock, size);
    this.rock = still(rock, DEPTH.rock, 'rock', 'rock-open');
    const images = [...this.rock, ...still(back, DEPTH.back, 'back'), ...this.far.panes, ...this.near.panes];
    this.panes = [...rock, ...back, ...seen, ...seen].map((at, i) => ({ at, image: images[i]! }));
    this.whole = solidTiles(level.world);
  }

  follow(scrollX: number, scrollY: number, cameraY: number, lowestY: number, offsetY: number): void {
    this.offsetY = offsetY;
    for (const { at, image } of this.panes) image.setVisible(paneInView(at, scrollX, scrollY));
    for (const [strip, rise, share] of [[this.far, 'far', CENOTE_ART.far], [this.near, 'mid', CENOTE_ART.near]] as const) {
      strip.y = BASE_HEIGHT - strip.height + riseShift(rise, cameraY, lowestY) + offsetY;
      strip.x = parallaxOffset(scrollX, share);
      // Level px, as the strip stands on the screen.
      for (const pane of strip.panes) if (pane.visible) pane.setTilePosition(pane.x - scrollX + strip.x, pane.y - scrollY - strip.y);
    }
    // A window stands still in the level; what is seen through it lags behind the camera.
    for (const { strip, share } of this.windows) strip.tilePositionX = strip.x - scrollX + parallaxOffset(scrollX, share);
  }

  backdropShifts(): number[] {
    return [this.far, this.near].map((s) => s.y - (BASE_HEIGHT - s.height));
  }

  backdrop(): { clouds: number; mountains: number; desert: number } {
    return { clouds: 0, mountains: this.far.x, desert: this.near.x };
  }

  backdropLayout(): { sunX: null; sunY: null; mountainsY: number; footY: number; desertY: number } {
    return { sunX: null, sunY: null, mountainsY: this.far.y - this.offsetY, footY: this.far.y - this.offsetY + this.far.height, desertY: this.near.y - this.offsetY };
  }

  drawn(): { set: ArtSet; midKey: string; place: Place; rock: string } {
    return { set: 'cenote', midKey: this.key('near'), place: this.place, rock: this.rock[0]!.texture.key };
  }

  /** GDD-BOS-06: the arena's banks are whole or gone, a picture of each. */
  regrid(world: TileGrid): void {
    const open = this.key('rock-open');
    if (!this.rock[0]?.scene.textures.exists(open)) return;
    const key = solidTiles(world) < this.whole ? open : this.key('rock');
    for (const pane of this.rock) pane.setTexture(key, pane.frame.name);
  }

  groundFrame(): null {
    return null;
  }

  groundShown(): { shown: number; total: number } {
    return { shown: 0, total: 0 };
  }

  backWall(): { shown: number; total: number; depth: null } {
    return { shown: 0, total: 0, depth: null };
  }

  backWallFrame(): null {
    return null;
  }

  plants(): [] {
    return [];
  }
}

/** The name of a pane's frame in its picture. */
const paneName = (p: Pane): string => `${p.x},${p.y}`;

/** How many tiles of `world` are solid. */
function solidTiles(world: TileGrid): number {
  let n = 0;
  for (let ty = 0; ty < world.height; ty++) for (let tx = 0; tx < world.width; tx++) if (world.solidTile(tx, ty)) n++;
  return n;
}
