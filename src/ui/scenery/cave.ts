// GDD-ART-06, GDD-WLD-24: World 5's scenery. A cave is no ground of tiles under a sky: water hollowed it out, so each level's rock is one picture drawn to its map
// (`scripts/art/make-cenote.mjs`), a pixel of it a game px, with a second of what stands still behind it: the dark, the falling light, the water and what lies in it.
// Behind both two strips of cave lag behind the camera, and where the level stands open to the sky two strips of sky and sunlit wall.
import type Phaser from 'phaser';
import { BASE_HEIGHT, BASE_WIDTH, CENOTE_ART } from '../../config/tuning';
import type { Level } from '../../sim/run';
import type { TileGrid } from '../../sim/tilemap';
import { parallaxOffset } from '../backdrop';
import { skyWindows } from '../cenoteLook';
import { CAVE_FILES, CAVE_SHARED } from './caveFiles';
import { riseShift, textureKey, type ArtSet, type CavePlace, type Place } from './looks';
import type { ArtLoader, Scenery } from './scenery';

/** In front of each other, back to front; the ground is at 1, as in every world (`scenery.ts`). */
const DEPTH = { far: -1, near: -0.5, sky: 0, rim: 0.05, back: 0.2, rock: 1 } as const;

export class CaveScenery implements Scenery {
  private far!: Phaser.GameObjects.TileSprite;
  private near!: Phaser.GameObjects.TileSprite;
  /** The open sky's strips, each in the window it is seen through, with its share of the camera's scroll. */
  private windows: { readonly strip: Phaser.GameObjects.TileSprite; readonly share: number }[] = [];
  private rock!: Phaser.GameObjects.Image;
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
    const strip = (image: string, depth: number): Phaser.GameObjects.TileSprite => {
      const { height } = scene.textures.getFrame(this.key(image));
      return scene.add.tileSprite(0, BASE_HEIGHT - height, BASE_WIDTH, height, this.key(image)).setOrigin(0).setScrollFactor(0).setDepth(depth);
    };
    this.far = strip('far', DEPTH.far);
    this.near = strip('near', DEPTH.near);
    this.windows = skyWindows(level).flatMap((w) =>
      (['sky', 'rim'] as const).map((image) => ({
        strip: scene.add.tileSprite(w.x, w.y, w.w, w.h, textureKey('cenote', image)).setOrigin(0).setDepth(DEPTH[image]),
        share: CENOTE_ART[image],
      })),
    );
    scene.add.image(0, 0, this.key('back')).setOrigin(0).setDepth(DEPTH.back);
    this.rock = scene.add.image(0, 0, this.key('rock')).setOrigin(0).setDepth(DEPTH.rock);
    this.whole = solidTiles(level.world);
  }

  follow(scrollX: number, _scrollY: number, cameraY: number, lowestY: number, offsetY: number): void {
    this.offsetY = offsetY;
    this.far.setY(BASE_HEIGHT - this.far.height + riseShift('far', cameraY, lowestY) + offsetY).tilePositionX = parallaxOffset(scrollX, CENOTE_ART.far);
    this.near.setY(BASE_HEIGHT - this.near.height + riseShift('mid', cameraY, lowestY) + offsetY).tilePositionX = parallaxOffset(scrollX, CENOTE_ART.near);
    // A window stands still in the level; what is seen through it lags behind the camera.
    for (const { strip, share } of this.windows) strip.tilePositionX = strip.x - scrollX + parallaxOffset(scrollX, share);
  }

  backdropShifts(): number[] {
    return [this.far, this.near].map((s) => s.y - (BASE_HEIGHT - s.height));
  }

  backdrop(): { clouds: number; mountains: number; desert: number } {
    return { clouds: 0, mountains: this.far.tilePositionX, desert: this.near.tilePositionX };
  }

  backdropLayout(): { sunX: null; sunY: null; mountainsY: number; footY: number; desertY: number } {
    return { sunX: null, sunY: null, mountainsY: this.far.y - this.offsetY, footY: this.far.y - this.offsetY + this.far.height, desertY: this.near.y - this.offsetY };
  }

  drawn(): { set: ArtSet; midKey: string; place: Place; rock: string } {
    return { set: 'cenote', midKey: this.near.texture.key, place: this.place, rock: this.rock.texture.key };
  }

  /** GDD-BOS-06: the arena's banks are whole or gone, a picture of each. */
  regrid(world: TileGrid): void {
    const open = this.key('rock-open');
    if (this.rock.scene.textures.exists(open)) this.rock.setTexture(solidTiles(world) < this.whole ? open : this.key('rock'));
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

/** How many tiles of `world` are solid. */
function solidTiles(world: TileGrid): number {
  let n = 0;
  for (let ty = 0; ty < world.height; ty++) for (let tx = 0; tx < world.width; tx++) if (world.solidTile(tx, ty)) n++;
  return n;
}
