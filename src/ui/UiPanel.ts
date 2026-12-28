// GDD-ART-07: the drawn parts the screens are put together from: the dark panel between two serape bands, a band across the screen, and the
// plates under a menu's rows. Where they go is uiParts.ts's; this file only talks to Phaser. Everything is placed in game px and meant for a
// container that does not scroll.
import type Phaser from 'phaser';
import bandBottomPlainPng from '../../assets/sprites/ui/band-bottom-plain.png';
import bandBottomPng from '../../assets/sprites/ui/band-bottom.png';
import bandTopPng from '../../assets/sprites/ui/band-top.png';
import clockPng from '../../assets/sprites/ui/clock.png';
import lifePng from '../../assets/sprites/ui/life.png';
import logoPng from '../../assets/sprites/ui/logo.png';
import medalPng from '../../assets/sprites/ui/medal.png';
import rowWidePng from '../../assets/sprites/ui/row-wide.png';
import rowPng from '../../assets/sprites/ui/row.png';
import { ART_SCALE, UI_ART, UI_LOOK, UI_PANEL } from '../config/tuning';
import type { ArtLoader } from './scenery/scenery';
import { plateAt, type UiBox } from './uiParts';

const PNGS = {
  'band-top': bandTopPng,
  'band-bottom': bandBottomPng,
  'band-bottom-plain': bandBottomPlainPng,
  logo: logoPng,
  life: lifePng,
  medal: medalPng,
  clock: clockPng,
  row: rowPng,
  'row-wide': rowWidePng,
} as const;

export type UiSheet = keyof typeof PNGS;
const SHEETS: readonly UiSheet[] = ['band-top', 'band-bottom', 'band-bottom-plain', 'logo', 'life', 'medal', 'clock', 'row', 'row-wide'];

/** A UI sheet's texture key. */
export const uiKey = (sheet: UiSheet): string => `ui-${sheet}`;

/** A '#RRGGBB' colour of `UI_LOOK` as the number Phaser's shapes take. */
export const uiColour = (hex: string): number => parseInt(hex.slice(1), 16);

/** Loads the UI's sheets, their frames in drawing px, 2 art px each. */
export function preloadUi(load: ArtLoader): void {
  for (const sheet of SHEETS) load.spritesheet(uiKey(sheet), PNGS[sheet], { frameWidth: UI_ART[sheet].w * 2, frameHeight: UI_ART[sheet].h * 2 });
}

/** A UI sheet's frame as an image at the art's scale, its origin at its top left. */
export const uiImage = (scene: Phaser.Scene, sheet: UiSheet, frame = 0): Phaser.GameObjects.Image => scene.add.image(0, 0, uiKey(sheet), frame).setOrigin(0).setScale(1 / ART_SCALE);

/** A serape band `w` game px long, its top left at (x, y). */
export const uiBand = (scene: Phaser.Scene, sheet: 'band-top' | 'band-bottom' | 'band-bottom-plain', x: number, y: number, w: number): Phaser.GameObjects.TileSprite =>
  scene.add.tileSprite(x, y, w * ART_SCALE, UI_ART[sheet].h * 2, uiKey(sheet)).setOrigin(0).setScale(1 / ART_SCALE);

/** The dark panel hung between its bands. Its objects go into the screen's container in the order of `objects`. */
export class UiPanel {
  private readonly body: Phaser.GameObjects.Graphics;
  private readonly top: Phaser.GameObjects.TileSprite;
  private readonly bottom: Phaser.GameObjects.TileSprite | null;
  readonly objects: readonly Phaser.GameObjects.GameObject[];
  /** Where it was last placed, in its screen's container. */
  box: UiBox = { x: 0, y: 0, w: 0, h: 0 };

  /** `w` is its width; `bottomBand` is false for a panel that runs off the screen's bottom (the settings). */
  constructor(scene: Phaser.Scene, w: number, bottomBand = true) {
    const wide = w + 2 * UI_PANEL.overhang;
    this.body = scene.add.graphics();
    this.top = uiBand(scene, 'band-top', 0, 0, wide);
    this.bottom = bottomBand ? uiBand(scene, 'band-bottom', 0, 0, wide) : null;
    this.objects = [this.body, this.top, ...(this.bottom ? [this.bottom] : [])];
  }

  place(box: UiBox): void {
    this.box = box;
    const { band, overhang } = UI_PANEL;
    const ends = (y: number) => {
      for (const x of [box.x - overhang - 1, box.x + box.w + overhang]) this.body.fillRect(x, y, 1, band);
    };
    this.body.clear().fillStyle(uiColour(UI_LOOK.ink), 1).fillRect(box.x - 1, box.y, box.w + 2, box.h);
    ends(box.y);
    if (this.bottom) ends(box.y + box.h - band);
    this.body.fillStyle(uiColour(UI_LOOK.night), 1).fillRect(box.x, box.y, box.w, box.h);
    this.top.setPosition(box.x - overhang, box.y);
    this.bottom?.setPosition(box.x - overhang, box.y + box.h - UI_ART['band-bottom'].h / 2);
  }
}

/** The plates under a menu's rows: the chosen row's red one and the others' dark ones. */
export class RowPlates {
  readonly objects: readonly Phaser.GameObjects.Image[];

  /** `count` is the most rows the menu shows at once. */
  constructor(scene: Phaser.Scene, sheet: 'row' | 'row-wide', count: number) {
    this.objects = Array.from({ length: count }, () => uiImage(scene, sheet, 1).setVisible(false));
  }

  /** Puts a plate under each row; `chosen` is the chosen row's place in `rows`, -1 for none. */
  draw(rows: readonly UiBox[], chosen: number, shown: boolean): void {
    this.objects.forEach((image, i) => {
      const row = rows[i];
      image.setVisible(shown && row !== undefined);
      if (row === undefined) return;
      const at = plateAt(row);
      image.setPosition(at.x, at.y).setFrame(i === chosen ? 0 : 1);
    });
  }

  /** The drawn chosen plate's middle, or null, for the playtests. */
  chosenY(): number | null {
    const image = this.objects.find((o) => o.visible && Number(o.frame.name) === 0);
    return image ? image.y + UI_PANEL.plate / 2 : null;
  }
}
