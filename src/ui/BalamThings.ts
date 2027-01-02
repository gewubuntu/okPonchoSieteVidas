// GDD-BOS-05: draws Balam and his sanctuary from `balamLook.ts`: his niche behind the hall, the stone rings the lianas come down through, himself from his
// sheet, the claw mark where he will land, the crack that opens while he can be hurt, the rosettes of phase 3, his roar and what he breaks.
import type Phaser from 'phaser';
import { ART_SCALE, BALAM, TILE } from '../config/tuning';
import { balamWorld, isOpen, pillarsUp, roarStones, ventOpen, type Balam } from '../sim/balam';
import type { Level, RunState } from '../sim/run';
import { BALAM_COLOURS, BALAM_LOOKS, balamPose, chipBits, markBits, nicheBits, openBits, ringBits, roarBits, rosetteBits, rubbleBits, stoneBits, type BalamBit, type BalamLook } from './balamLook';
import { paintIn } from './CenoteThings';
import { RUINAS_LOOKS } from './ruinasLook';

/** His sheet's texture. */
export const BALAM_SHEET = 'boss-balam';
/** Behind the ground (1) his niche and the rings; he stands behind Poncho (3), and what warns of him is over everything. */
const DEPTH = { niche: 0.3, rings: 0.4, vent: 1.05, balam: 2.6, lit: 2.7, rubble: 2.9, mark: 3.6 } as const;

const paint = (g: Phaser.GameObjects.Graphics, bits: readonly BalamBit[]): number => {
  paintIn(BALAM_COLOURS, g, bits);
  return bits.length;
};

/** What the last draw showed, for the playtests. */
export interface BalamDrawn {
  readonly look: BalamLook;
  readonly flip: boolean;
  /** Where his feet are drawn. */
  readonly x: number;
  readonly y: number;
  /** How many shapes the claw mark, the open crack and the roar draw. */
  readonly mark: number;
  readonly open: number;
  readonly roar: number;
  /** Rosettes lit on his back. */
  readonly rosettes: number;
  readonly stones: number;
  /** The ground drawn with the pillars, and with the vent open. */
  readonly pillars: boolean;
  readonly vent: boolean;
}

export class BalamThings {
  private readonly def: Balam;
  private readonly image: Phaser.GameObjects.Image;
  private readonly vents: readonly Phaser.GameObjects.Image[];
  private readonly lit: Phaser.GameObjects.Graphics;
  private readonly rubble: Phaser.GameObjects.Graphics;
  private readonly mark: Phaser.GameObjects.Graphics;
  /** What the ground is drawn with; null before the first draw. */
  private ground: string | null = null;
  drawn: BalamDrawn | null = null;

  /** `regrid` draws the ground anew at the first draw and whenever he has broken some of it or it stands again (`Scenery.regrid`); `things` is the Selva's sheet. */
  constructor(
    scene: Phaser.Scene,
    private readonly level: Level,
    things: string,
    private readonly regrid: (world: Level['world']) => void,
  ) {
    this.def = level.balam!;
    const { slab } = this.def;
    paint(scene.add.graphics().setDepth(DEPTH.niche), nicheBits(this.def));
    paint(scene.add.graphics().setDepth(DEPTH.rings), (level.lianas ?? []).flatMap(ringBits));
    this.vents = Array.from({ length: slab.col1 - slab.col0 + 1 }, (_, k) =>
      scene.add.image((slab.col0 + k) * TILE, (slab.row1 + 1) * TILE, things, RUINAS_LOOKS.indexOf('vent')).setOrigin(0).setScale(1 / ART_SCALE).setDepth(DEPTH.vent),
    );
    this.image = scene.add.image(0, 0, BALAM_SHEET, 0).setOrigin(0.5, 1).setScale(1 / ART_SCALE).setDepth(DEPTH.balam);
    this.lit = scene.add.graphics().setDepth(DEPTH.lit);
    this.rubble = scene.add.graphics().setDepth(DEPTH.rubble);
    this.mark = scene.add.graphics().setDepth(DEPTH.mark);
  }

  draw(run: RunState): void {
    const b = run.balam!;
    const { def } = this;
    const [pillars, vent] = [pillarsUp(b), ventOpen(b)];
    const ground = `${pillars} ${vent}`;
    if (ground !== this.ground) {
      this.ground = ground;
      this.regrid(balamWorld(this.level.world, def, b));
      for (const image of this.vents) image.setVisible(vent);
    }
    const pose = balamPose(b);
    const [x, y] = [Math.round(b.x) + pose.dx, Math.round(b.y)];
    this.image.setFrame(BALAM_LOOKS.indexOf(pose.look)).setFlipX(pose.flip).setPosition(x, y);
    this.lit.clear();
    paint(this.lit, rosetteBits(b, run.clock));
    this.rubble.clear();
    if (b.mode === 'hurt') paint(this.rubble, rubbleBits(b.hits === 1 ? def.pillars : [def.slab], b.age - BALAM.breakAtSteps, def.floor));
    paint(this.rubble, stoneBits(def, b));
    paint(this.rubble, chipBits(b));
    this.mark.clear();
    const mark = paint(this.mark, markBits(def, b, this.level.lianas ?? []));
    const open = paint(this.mark, openBits(b, run.clock));
    const roar = paint(this.mark, roarBits(b));
    this.drawn = { look: pose.look, flip: pose.flip, x, y, mark, open, roar, rosettes: b.hits === 2 && b.mode !== 'hurt' && !isOpen(b) ? 3 - b.missed.length : 0, stones: roarStones(def, b).length, pillars, vent };
  }
}
