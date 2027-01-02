// GDD-WLD-24, GDD-WLD-25, GDD-WLD-29, GDD-MOV-10: draws what moves and what breaks in the cenote from `cenoteLook.ts`: the net of light in the water, its surface, the veil over
// him, the crusts, the popotes and the splashes; 5-2's creatures, bubbles, drips and dark hall (GDD-ENM-06, GDD-WLD-27) from `rioLook.ts`; and 5-3's cloud, Anguila and straws
// (GDD-WLD-28, GDD-WLD-30) from `aguasLook.ts`. The rock, the dark, the falling light and the water's own blue are in the level's pictures (`scenery/cave.ts`). A thin veil
// of water is drawn over Poncho, so he is seen to be in it and never made dark (GDD-WLD-24).
import type Phaser from 'phaser';
import { ART_SCALE, BASE_WIDTH, CENOTE_ANIMALS, CENOTE_ART, TILE } from '../config/tuning';
import type { Level, RunState } from '../sim/run';
import type { TileGrid } from '../sim/tilemap';
import { withPools } from '../sim/water';
import { AGUAS_COLOURS, clouds, eelBits, eelPose, mistBits, rainBits, trembleAt, type EelPose } from './aguasLook';
import { currentStreaks, diveLines, fxDrops, litWater, shiverAt, stepCenoteFx, strawsOf, surfaces, waterRects, waveAt, type CenoteFx, type FxTone } from './cenoteLook';
import { CENOTE } from './cenotePalette';
import { damaBits, damaPose, dripBits, hallDark, jicoteaPose, litAfter, ojoBits, RIO_COLOURS, roofOver, wormBits, type Bit, type Pose } from './rioLook';
import anguilaPng from '../../assets/sprites/cenote/anguila.png';
import strikePng from '../../assets/sprites/cenote/anguila-strike.png';
import damaPng from '../../assets/sprites/cenote/dama.png';
import jicoteaPng from '../../assets/sprites/cenote/jicotea.png';
import { textureKey } from './scenery/looks';

/** What the splashes and broken things are painted with, `RoncaThings.ts`' too. */
export const TONES: Readonly<Record<FxTone, number>> = { foam: CENOTE.foam, water: CENOTE.glint, crust: CENOTE.lit, crustDark: CENOTE.shade, straw: CENOTE.lit, strawDark: CENOTE.shade, mist: CENOTE.foam };
/** The net of light, over the water and under the ground (1). */
const NET_DEPTH = 0.3;
const CRUST_DEPTH = 1.05;
const LINES_DEPTH = 2.8;
/** A hall's dark, over the ground and what lies there (2) and under Poncho (3) and the creatures, so neither is ever dark. */
const HALL_DEPTH = 2.6;
/** The Jicoteas and the drips, behind Poncho. */
const CREATURE_DEPTH = 2.85;
/** The Damas, in the water and behind the ground (1): one who turns at a wall has her tail behind its edge, not over it (L-059). */
const DAMA_DEPTH = 0.9;
/** The cloud's bank of mist, behind the creatures and Poncho; its thin veil is over them both. */
const MIST_DEPTH = 2.7;
/** Over Poncho (3) and what he holds, under the fireballs (4) and the HUD (10); the Anguila over that, so that the cloud never hides her. */
export const VEIL_DEPTH = 3.7;
const EEL_DEPTH = 3.72;
/** How much of the water's colour lies over him. */
export const VEIL = { colour: CENOTE.turquoise, alpha: 0.2 } as const;
/** What a crust under water is seen through: its colours times this. */
const UNDER_WATER = 0x9fdcd6;
/** The surface is drawn in bits this wide, game px. */
const WAVE_BIT = 4;
const ANIMALS = { jicotea: jicoteaPng, dama: damaPng, anguila: anguilaPng, strike: strikePng } as const;
type Animal = keyof typeof ANIMALS;

/** What the last draw showed, for the playtests. */
export interface CenoteDrawn {
  /** One flag per crust: drawn whole? */
  readonly crusts: boolean[];
  /** One flag per popote: drawn hanging? */
  readonly straws: boolean[];
  /** The effects going on, by kind. */
  readonly fx: string[];
  readonly diveLines: number;
  /** One flag per upright crust: drawn whole? */
  readonly walls: boolean[];
  /** The animals in view. */
  readonly creatures: number;
  /** What each Dama is doing, and how far each Jicotea is on her ride (0 asleep). */
  readonly damas: string[];
  readonly jicoteas: number[];
  /** How dark each hall is, 0 to 1. */
  readonly halls: number[];
  /** What each Anguila is doing. */
  readonly eels: string[];
  /** How many bits of cloud and of straws are drawn, the hanging ones too. */
  readonly mist: number;
  readonly rain: number;
}

export const paintIn = <Tone extends string>(colours: Readonly<Record<Tone, number>>, g: Phaser.GameObjects.Graphics, bits: readonly Bit<Tone>[]): void => {
  for (const b of bits) g.fillStyle(colours[b.tone], b.alpha ?? 1).fillRect(b.x, b.y, b.w, b.h);
};
const paint = (g: Phaser.GameObjects.Graphics, bits: readonly Bit[]): void => paintIn(RIO_COLOURS, g, bits);

/** GDD-TEC-03: loads the animals the level has, and no others. */
export function loadCenoteThings(load: Phaser.Loader.LoaderPlugin, level: Level): void {
  const needed: readonly (readonly [Animal, readonly unknown[] | undefined])[] = [['jicotea', level.jicoteas], ['dama', level.damas], ['anguila', level.anguilas], ['strike', level.anguilas]];
  for (const [animal, of] of needed) {
    const { w, h } = CENOTE_ANIMALS[animal];
    if (of?.length) load.spritesheet(textureKey('cenote', animal), ANIMALS[animal], { frameWidth: w * ART_SCALE, frameHeight: h * ART_SCALE });
  }
}

/** GDD-ART-06: the net of light the waves throw into the water at a rectangle of it: two layers that drift past each other. */
export class LightNet {
  private readonly layers: { readonly net: Phaser.GameObjects.TileSprite; readonly drift: number }[];

  constructor(scene: Phaser.Scene, x: number, y: number, w: number, h: number, alpha: number) {
    this.layers = CENOTE_ART.net.drift.map((drift) => ({ net: scene.add.tileSprite(x, y, w, h, textureKey('cenote', 'net')).setOrigin(0).setDepth(NET_DEPTH).setAlpha(alpha), drift }));
  }

  /** At the run's `clock`, shown only when `shown`; `top`, where it begins now. */
  draw(clock: number, shown: boolean, top?: number): void {
    for (const [i, { net, drift }] of this.layers.entries()) {
      net.setVisible(shown);
      if (!shown) continue;
      if (top !== undefined) net.y = top;
      net.tilePositionX = net.x + i * 61 + clock * drift;
      net.tilePositionY = i * 29 + 2 * Math.sin(clock / 70 + i * 2);
    }
  }
}

export class CenoteThings {
  private readonly crusts: Phaser.GameObjects.Image[];
  private readonly straws: Phaser.GameObjects.Graphics[];
  private readonly live: Phaser.GameObjects.Graphics;
  private readonly lines: Phaser.GameObjects.Graphics;
  private readonly tops: ReturnType<typeof surfaces>;
  private readonly walls: Phaser.GameObjects.Image[];
  private readonly nets: { readonly net: LightNet; readonly x0: number; readonly x1: number }[];
  private readonly halls: Phaser.GameObjects.Graphics[];
  private readonly glow: Phaser.GameObjects.Graphics;
  /** The drips, the straws that fall and what a Dama does to the water. */
  private readonly creatures: Phaser.GameObjects.Graphics;
  private readonly jicoteas: Phaser.GameObjects.Image[];
  private readonly damas: Phaser.GameObjects.Image[];
  private readonly eels: Phaser.GameObjects.Image[];
  private readonly mist: Phaser.GameObjects.Graphics;
  private readonly clouds: ReturnType<typeof clouds>;
  /** The level's tiles and its water. */
  private readonly wet: TileGrid;
  /** The roof over each drip. */
  private readonly roofs: number[];
  /** How many steps ago a splash lit each hall; null, dark. */
  private lit: (number | null)[];
  private fx: readonly CenoteFx[] = [];
  drawn: CenoteDrawn = { crusts: [], straws: [], fx: [], diveLines: 0, walls: [], creatures: 0, damas: [], jicoteas: [], halls: [], eels: [], mist: 0, rain: 0 };

  constructor(
    scene: Phaser.Scene,
    private readonly level: Level,
  ) {
    const veil = scene.add.graphics().setDepth(VEIL_DEPTH).fillStyle(VEIL.colour, VEIL.alpha);
    for (const r of waterRects(level)) veil.fillRect(r.x, r.y, r.w, r.h);
    // The net: bright under the surface, fainter below it, and as deep as the light goes where some falls in. The rock is over it.
    const { shade, deep, light, top, reach } = CENOTE_ART.net;
    this.nets = [];
    const net = (x: number, y: number, w: number, h: number, alpha: number): void => void this.nets.push({ net: new LightNet(scene, x, y, w, h, alpha), x0: x, x1: x + w });
    for (const p of level.pools ?? []) {
      const [x, y, w, h] = [p.col0 * TILE, p.row0 * TILE, (p.col1 - p.col0 + 1) * TILE, (p.row1 - p.row0 + 1) * TILE];
      net(x, y + top, w, Math.min(h, reach[0]) - top, shade);
      if (h > reach[0]) net(x, y + reach[0], w, Math.min(h, reach[1]) - reach[0], deep);
    }
    for (const r of litWater(level)) net(r.x, r.y + top, r.w, r.h - top, light);
    this.clouds = clouds(level);
    this.wet = withPools(level.world, level.pools ?? []);
    this.mist = scene.add.graphics().setDepth(MIST_DEPTH);
    this.tops = surfaces(level);
    const under = (x: number, y: number): boolean => this.wet.waterAt?.(x, y) != null;
    const crust = (image: string, x: number, y: number, w: number, h: number): Phaser.GameObjects.Image => {
      const g = scene.add.image(x, y, textureKey('cenote', image)).setOrigin(0).setDepth(CRUST_DEPTH).setCrop(0, 0, w, h);
      return under(x + w / 2, y + 1) ? g.setTint(UNDER_WATER) : g;
    };
    this.crusts = (level.lajas ?? []).map((l) => crust('laja', l.col0 * TILE, l.row * TILE, (l.col1 - l.col0 + 1) * TILE, TILE + 2));
    this.walls = (level.muros ?? []).map((m) => crust('muro', m.col0 * TILE, m.row0 * TILE, (m.col1 - m.col0 + 1) * TILE, (m.row1 - m.row0 + 1) * TILE));
    this.straws = (level.popotes ?? []).map((p) => {
      const g = scene.add.graphics().setDepth(CRUST_DEPTH);
      // Each straw lit at its left, dark at its root, thin at its tip and with a drop on it.
      for (const s of strawsOf(p)) {
        g.fillStyle(CENOTE.lit, 1).fillRect(s.x, s.y, s.w, s.h - 2).fillStyle(CENOTE.bone, 1).fillRect(s.x, s.y, 1, s.h - 2);
        g.fillStyle(CENOTE.shade, 1).fillRect(s.x - 1, s.y, s.w + 2, 2).fillRect(s.x, s.y + 2, s.w, 2).fillRect(s.x + s.w - 1, s.y + 4, 1, s.h - 8);
        g.fillStyle(CENOTE.bone, 1).fillRect(s.x, s.y + s.h - 4, s.w, 2).fillStyle(CENOTE.foam, 1).fillRect(s.x, s.y + s.h - 2, Math.max(1, s.w - 1), 2);
      }
      return g;
    });
    this.halls = (level.salas ?? []).map((r) =>
      scene.add.graphics().setDepth(HALL_DEPTH).fillStyle(CENOTE.night, 1).fillRect(r.col0 * TILE, 0, (r.col1 - r.col0 + 1) * TILE, level.world.height * TILE),
    );
    this.lit = this.halls.map(() => null);
    this.glow = scene.add.graphics().setDepth(HALL_DEPTH + 0.01);
    const animal = (name: Animal, depth: number): Phaser.GameObjects.Image => scene.add.image(0, 0, textureKey('cenote', name), 0).setOrigin(0).setScale(1 / ART_SCALE).setDepth(depth).setVisible(false);
    this.jicoteas = (level.jicoteas ?? []).map(() => animal('jicotea', CREATURE_DEPTH));
    this.damas = (level.damas ?? []).map(() => animal('dama', DAMA_DEPTH));
    this.eels = (level.anguilas ?? []).map(() => animal('anguila', EEL_DEPTH));
    this.creatures = scene.add.graphics().setDepth(CREATURE_DEPTH);
    this.roofs = (level.goteras ?? []).map((g) => roofOver(level, g));
    this.live = scene.add.graphics().setDepth(VEIL_DEPTH);
    this.lines = scene.add.graphics().setDepth(LINES_DEPTH);
  }

  /** After a simulation step: what it began, a step older what it had. */
  step(before: RunState, after: RunState): void {
    this.fx = stepCenoteFx(this.fx, before, after, this.level);
    this.lit = this.lit.map((ago, i) => litAfter(ago, this.level.salas![i]!, after));
  }

  /** Draws this run state, Poncho's feet drawn at (`x`, `feet`) and the view's left edge at `viewX` (game px). */
  draw(run: RunState, x: number, feet: number, viewX: number): void {
    const broken = run.lajasBroken ?? [];
    this.crusts.forEach((g, i) => g.setVisible(!broken[i]));
    (run.popotes ?? []).forEach((s, i) => this.straws[i]!.setVisible(!s.broken).setX(shiverAt(s)));
    this.walls.forEach((g, i) => g.setVisible(run.murosBroken![i] !== true));
    const inView = (x0: number, x1: number): boolean => x1 >= viewX && x0 <= viewX + BASE_WIDTH;
    for (const { net, x0, x1 } of this.nets) net.draw(run.clock, inView(x0, x1));
    this.glow.clear();
    this.halls.forEach((g, i) => {
      const r = this.level.salas![i]!;
      g.setAlpha(hallDark(this.lit[i]!)).setVisible(inView(r.col0 * TILE, (r.col1 + 1) * TILE));
      if (g.visible) paint(this.glow, wormBits(this.level, r, run.clock, this.lit[i]!));
    });
    this.creatures.clear();
    let creatures = 0;
    /** Shows an animal in its pose, or hides it with null. */
    const pose = (image: Phaser.GameObjects.Image, p: Pose | null): void => {
      image.setVisible(p !== null);
      if (!p) return;
      creatures++;
      image.setFrame(p.frame).setFlipX(p.flip).setPosition(p.x, p.y);
    };
    (this.level.jicoteas ?? []).forEach((j, i) => pose(this.jicoteas[i]!, inView(j.x - 32, j.x + 32) ? jicoteaPose(j, run.jicoteas![i]!, run.clock) : null));
    (this.level.damas ?? []).forEach((d, i) => {
      const s = run.damas![i]!;
      const seen = inView(s.x - 64, s.x + 64);
      pose(this.damas[i]!, seen ? damaPose(d, s, run.clock) : null);
      if (seen) paint(this.creatures, damaBits(d, s));
    });
    (this.level.goteras ?? []).forEach((g, i) => inView(g.x, g.x) && paint(this.creatures, dripBits(g, run.platformTick, this.roofs[i]!)));
    this.live.clear();
    // GDD-WLD-24: the cloud, its veil over him, and the Anguila over both, so she is never lost in it; GDD-WLD-30: the straws, over the rock they fall past.
    const to = viewX + BASE_WIDTH;
    this.mist.clear();
    let mist = 0;
    for (const c of this.clouds) {
      if (!inView(c.x, c.x + c.w)) continue;
      const bank = mistBits(c, run.clock, this.fx, viewX, to);
      mist += bank.length;
      paintIn(AGUAS_COLOURS, this.mist, bank);
    }
    for (const c of this.clouds) if (inView(c.x, c.x + c.w)) paintIn(AGUAS_COLOURS, this.live, mistBits(c, run.clock, this.fx, viewX, to, true));
    (this.level.anguilas ?? []).forEach((a, i) => {
      const s = run.anguilas![i]!;
      const open = (px: number): boolean => !this.level.world.solidTile(Math.floor(px / TILE), a.y / TILE);
      const seen = inView(s.x - 32, s.x + 32);
      if (seen) paintIn(AGUAS_COLOURS, this.live, eelBits(a, s, open));
      this.drawEel(this.eels[i]!, seen ? eelPose(a, s, run.clock, x < s.x, open) : null, pose);
    });
    const lluvias = this.level.lluvias ?? [];
    let rain = 0;
    lluvias.forEach((l, i) => {
      if (!inView(l.col0 * TILE, (l.col1 + 1) * TILE)) return;
      const straws = rainBits(this.wet, l, run.lluvias![i]!, viewX, to);
      rain += straws.length;
      paintIn(AGUAS_COLOURS, this.creatures, straws);
    });
    paint(this.live, ojoBits(this.level, run.clock, viewX, viewX + BASE_WIDTH));
    for (const s of this.tops) {
      const from = Math.max(s.x, Math.floor((viewX - 8) / WAVE_BIT) * WAVE_BIT);
      const end = Math.min(s.x + s.w, viewX + BASE_WIDTH + 8);
      for (let at = from; at < end; at += WAVE_BIT) {
        const y = s.y + waveAt(at, run.clock, this.fx) + trembleAt(at, lluvias, run.lluvias ?? []);
        const w = Math.min(WAVE_BIT, s.x + s.w - at);
        this.live.fillStyle(CENOTE.foam, 0.9).fillRect(at, y, w, 1).fillStyle(CENOTE.glint, 0.5).fillRect(at, y + 1, w, 2);
      }
    }
    this.live.fillStyle(CENOTE.foam, 0.35);
    for (const s of currentStreaks(this.level, run.clock)) this.live.fillRect(s.x, s.y, s.w, s.h);
    for (const e of this.fx) {
      for (const d of fxDrops(e, this.level)) this.live.fillStyle(TONES[d.tone], d.alpha).fillRect(Math.round(d.x - d.size / 2), Math.round(d.y - d.size / 2), d.size, d.size);
    }
    const lines = run.phase === 'playing' ? diveLines(run.player.dive, x, feet) : [];
    this.lines.clear().fillStyle(CENOTE.foam, 0.7);
    for (const l of lines) this.lines.fillRect(Math.round(l.x), l.y, l.w, l.h);
    this.drawn = { crusts: this.crusts.map((g) => g.visible), straws: this.straws.map((g) => g.visible), fx: this.fx.map((e) => e.kind), diveLines: lines.length, walls: this.walls.map((g) => g.visible), creatures, damas: (run.damas ?? []).map((d) => d.phase), jicoteas: [...(run.jicoteas ?? [])], halls: this.lit.map(hallDark), eels: (run.anguilas ?? []).map((a) => a.phase), mist, rain };
  }

  /** The Anguila from the sheet her pose names, as much of it as the rock and the cloud leave. */
  private drawEel(image: Phaser.GameObjects.Image, p: EelPose | null, pose: (image: Phaser.GameObjects.Image, p: Pose | null) => void): void {
    if (p) image.setTexture(textureKey('cenote', p.sheet), p.frame);
    pose(image, p);
    if (!p) return;
    const { w } = CENOTE_ANIMALS[p.sheet];
    image.setAlpha(p.alpha).setCrop(p.left * ART_SCALE, 0, (w - p.left - p.right) * ART_SCALE, p.tall * ART_SCALE);
  }
}
