// GDD-BOS-06: draws La Ronca and her arena from `roncaLook.ts`: the shaft of light she fell down, her beam, her chain and herself, the water as she leaves it,
// with the salt and its cloud, her waves and her toll, and Poncho's splashes and dive lines (GDD-WLD-24, GDD-MOV-10) from `cenoteLook.ts`. The cave itself is
// in the level's pictures (`scenery/cave.ts`).
import type Phaser from 'phaser';
import { ART_SCALE, CENOTE_ART, RESPAWN, RONCA, RONCA_ART, TILE } from '../config/tuning';
import { banksGone, clapperY, roncaWorld, saltTop, type Ronca, type RoncaState } from '../sim/ronca';
import type { Level, RunState } from '../sim/run';
import { AGUAS_COLOURS, mistBits } from './aguasLook';
import { diveLines, fxDrops, stepCenoteFx, waveAt, type CenoteFx } from './cenoteLook';
import { LightNet, TONES, VEIL, VEIL_DEPTH, paintIn } from './CenoteThings';
import { CENOTE } from './cenotePalette';
import { beamBits, bellFrame, boilBits, breakBits, chainBits, clapperPose, leanAt, leanOf, pourBits, poolRects, ranOut, rattleBits, RONCA_COLOURS, ringBits, sipBits, skinAt, studBits, tollBits, waveBits, wouldRing, type RoncaBit } from './roncaLook';
import { textureKey } from './scenery/looks';
import clapperPng from '../../assets/sprites/cenote/ronca-clapper.png';
import bellPng from '../../assets/sprites/cenote/ronca.png';
import saltPng from '../../assets/sprites/cenote/salt.png';
import waterPng from '../../assets/sprites/cenote/water.png';

/** Behind the ground (1): the light and the water; before it her banks' rubble, her beam, her clapper and herself, behind Poncho (3); the water's veil over him. */
const DEPTH = { light: 0.25, water: 0.28, salt: 0.29, rubble: 1.1, chain: 2.83, clapper: 2.84, bell: 2.85, studs: 2.86, lines: 2.8, mist: 2.7, veil: VEIL_DEPTH, toll: 3.8 } as const;
const WAVE_BIT = 4;
/** The shaft of light, straight down from the hole she fell through (GDD-WLD-24): its left and right, px, how far in from its edge each of its three steps of light begins, and their colours once the day comes in. */
const SHAFT = { x0: 178, x1: 302, steps: [0, 6, 20], day: [CENOTE.gold, CENOTE.lit, CENOTE.bone] } as const;
const count = (s: RoncaState): number => (s.hits >= 3 ? 5 : s.hits + s.peal);
const paint = (g: Phaser.GameObjects.Graphics, bits: readonly RoncaBit[]): number => {
  paintIn(RONCA_COLOURS, g, bits);
  return bits.length;
};

const sheetFrame = ({ w, h }: { readonly w: number; readonly h: number }) => ({ frameWidth: w * ART_SCALE, frameHeight: h * ART_SCALE });
/** To half a px, as fine as she is drawn. */
const fine = (n: number): number => Math.round(n * 2) / 2;

/** GDD-TEC-03: loads her sheets and her water, in the level that has her. */
export function loadRoncaThings(load: Phaser.Loader.LoaderPlugin, level: Level): void {
  if (!level.ronca) return;
  load.spritesheet(textureKey('cenote', 'ronca'), bellPng, sheetFrame(RONCA_ART.bell));
  load.spritesheet(textureKey('cenote', 'ronca-clapper'), clapperPng, sheetFrame(RONCA_ART.clapper));
  load.image(textureKey('cenote', 'water'), waterPng);
  load.image(textureKey('cenote', 'salt'), saltPng);
}

/** What the last draw showed, for the playtests. */
export interface RoncaDrawn {
  /** Her lip glows because he is coming up fast enough. */
  readonly hot: boolean;
  /** Where the water's surface is drawn, and the cloud's line, or null for none. */
  readonly surface: number;
  readonly cloud: number | null;
  /** The banks drawn whole. */
  readonly banks: boolean;
  readonly waves: number;
  /** How many shapes the toll, the boiling skin and the sip draw. */
  readonly toll: number;
  readonly boil: number;
  readonly sip: number;
  /** The studs lit on her waist. */
  readonly studs: number;
  readonly fx: string[];
}

export class RoncaThings {
  private readonly def: Ronca;
  private readonly light: Phaser.GameObjects.Graphics;
  private readonly water: Phaser.GameObjects.Image;
  private readonly net: LightNet;
  private readonly salt: Phaser.GameObjects.Image;
  private readonly rubble: Phaser.GameObjects.Graphics;
  private readonly chain: Phaser.GameObjects.Graphics;
  /** Herself in strips from her crown down, so that she leans and keeps her pixels. */
  private readonly bell: Phaser.GameObjects.Image[];
  private readonly clapper: Phaser.GameObjects.Image;
  private readonly studs: Phaser.GameObjects.Graphics;
  private readonly lines: Phaser.GameObjects.Graphics;
  private readonly mist: Phaser.GameObjects.Graphics;
  private readonly veil: Phaser.GameObjects.Graphics;
  private readonly toll: Phaser.GameObjects.Graphics;
  private fx: readonly CenoteFx[] = [];
  /** The last ring: how many steps ago, where, and the how-manieth of the fight. */
  private rung: { readonly age: number; readonly x: number; readonly y: number; readonly nth: number } | null = null;
  /** Whether the ground is drawn with the banks; null before the first draw. */
  private banks: boolean | null = null;
  drawn: RoncaDrawn | null = null;

  /** `regrid` draws the ground anew at the first draw, once the banks have broken and when they stand again (`Scenery.regrid`). */
  constructor(
    scene: Phaser.Scene,
    private readonly level: Level,
    private readonly regrid: (world: Level['world']) => void,
  ) {
    this.def = level.ronca!;
    const wide = level.world.width * TILE;
    const art = (name: string, depth: number): Phaser.GameObjects.Image => scene.add.image(0, 0, textureKey('cenote', name), 0).setOrigin(0).setScale(1 / ART_SCALE).setDepth(depth);
    this.light = scene.add.graphics().setDepth(DEPTH.light);
    this.water = scene.add.image(0, 0, textureKey('cenote', 'water')).setOrigin(0).setDepth(DEPTH.water);
    this.salt = scene.add.image(0, 0, textureKey('cenote', 'salt')).setOrigin(0).setDepth(DEPTH.salt);
    const { shade, top, reach } = CENOTE_ART.net;
    this.net = new LightNet(scene, 0, 0, wide, reach[0] - top, shade);
    this.rubble = scene.add.graphics().setDepth(DEPTH.rubble);
    this.chain = scene.add.graphics().setDepth(DEPTH.chain);
    this.clapper = art('ronca-clapper', DEPTH.clapper);
    const { w, h, strip } = RONCA_ART.bell;
    this.bell = Array.from({ length: h / strip }, (_, i) => art('ronca', DEPTH.bell).setCrop(0, i * strip * ART_SCALE, w * ART_SCALE, strip * ART_SCALE));
    this.studs = scene.add.graphics().setDepth(DEPTH.studs);
    this.lines = scene.add.graphics().setDepth(DEPTH.lines);
    this.mist = scene.add.graphics().setDepth(DEPTH.mist);
    this.veil = scene.add.graphics().setDepth(DEPTH.veil);
    this.toll = scene.add.graphics().setDepth(DEPTH.toll);
  }

  /** The level with the water where she has it, for the cenote's effects, which ask where a surface is. */
  private wetLevel(r: RoncaState): Level {
    const { pool } = this.def;
    const salt = saltTop(this.def, r);
    return { ...this.level, pools: [{ ...pool, row0: r.surface / TILE }], ...(salt === null ? {} : { salts: [{ ...pool, row0: salt / TILE }] }) };
  }

  /** After a simulation step: what it began, a step older what it had. */
  step(before: RunState, after: RunState): void {
    const r = after.ronca!;
    this.fx = stepCenoteFx(this.fx, before, after, this.wetLevel(r));
    if (this.rung) this.rung = { ...this.rung, age: this.rung.age + 1 };
    if (before.phase === 'playing' && after.phase === 'playing' && count(r) > count(before.ronca!)) this.rung = { age: 0, x: r.x, y: clapperY(r), nth: count(r) };
    if (before.phase !== 'playing') this.rung = null;
  }

  /** Draws this run state, Poncho's feet drawn at (`x`, `feet`) (game px). */
  draw(run: RunState, x: number, feet: number): void {
    const r = run.ronca!;
    const { def, level } = this;
    const { clock } = run;
    const world = roncaWorld(level.world, def, r);
    const banks = !banksGone(r);
    if (banks !== this.banks) {
      this.banks = banks;
      this.regrid(world);
    }
    // The shaft she fell down, wider and brighter with every phase won, and daylight when she rings clear.
    const home = r.mode === 'defeated' ? Math.min(1, r.age / RONCA.defeatSteps) : 0;
    this.light.clear();
    SHAFT.steps.forEach((inset, i) => {
      const grown = 6 * r.hits + 220 * home - inset;
      this.light.fillStyle(home > 0 ? SHAFT.day[i]! : CENOTE.bone, 0.1 + 0.025 * r.hits + 0.18 * home);
      this.light.fillRect(Math.round(SHAFT.x0 - grown), 0, Math.round(SHAFT.x1 - SHAFT.x0 + 2 * grown), level.world.height * TILE);
    });
    // What took a life runs out over the cat it hit, while the rest stands still (GDD-LIFE-02).
    const seen = run.phase === 'respawning' ? ranOut(r, RESPAWN.delaySteps - run.wait) : r;
    this.drawWater(seen, clock, world);
    this.rubble.clear();
    paint(this.rubble, breakBits(def, r));
    const hot = run.phase === 'playing' && wouldRing(run.player, r);
    const lean = leanOf(r, this.rung?.age ?? null);
    const flash = this.rung !== null && this.rung.age < 5;
    this.chain.clear();
    // During the flip back to the raft it is already there (GDD-LIFE-02).
    const afloat = run.phase === 'respawning' && r.hits === 2 && banksGone(r) ? { ...r, mode: 'wait' as const, raft: 0 } : r;
    paint(this.chain, beamBits(def, afloat, clock));
    paint(this.chain, chainBits(r, lean));
    const { bell, clapper } = RONCA_ART;
    const frame = bellFrame(r, hot, flash);
    this.bell.forEach((g, i) => g.setFrame(frame).setCrop(0, i * bell.strip * ART_SCALE, bell.w * ART_SCALE, bell.strip * ART_SCALE).setPosition(fine(Math.round(r.x) - bell.x + leanAt(lean, i * bell.strip)), Math.round(r.y) - bell.y));
    const hung = clapperPose(r, lean, hot, flash);
    this.clapper.setVisible(hung !== null);
    if (hung) this.clapper.setFrame(hung.frame).setPosition(Math.round(r.x) - clapper.x + hung.dx, Math.round(r.y) - clapper.y);
    this.studs.clear();
    paint(this.studs, studBits(r, clock, lean));
    paint(this.veil, waveBits(world, def, r, clock));
    paint(this.veil, rattleBits(r, Math.round(r.surface)));
    paint(this.veil, pourBits(r, clock));
    const sip = paint(this.veil, sipBits(world, r, clock));
    const boil = paint(this.veil, boilBits(def, seen, clock));
    this.toll.clear();
    const toll = paint(this.toll, tollBits(world, def, seen, clock));
    if (this.rung) paint(this.toll, ringBits(this.rung.x, this.rung.y, this.rung.age, this.rung.nth));
    for (const e of this.fx) for (const d of fxDrops(e, level)) this.veil.fillStyle(TONES[d.tone], d.alpha).fillRect(Math.round(d.x - d.size / 2), Math.round(d.y - d.size / 2), d.size, d.size);
    this.lines.clear().fillStyle(CENOTE.foam, 0.7);
    if (run.phase === 'playing') for (const l of diveLines(run.player.dive, x, feet)) this.lines.fillRect(Math.round(l.x), l.y, l.w, l.h);
    this.drawn = { hot, surface: r.surface, cloud: saltTop(def, r), banks, waves: r.waves.length, toll, boil, sip, studs: r.hits >= 2 ? r.peal : 0, fx: this.fx.map((e) => e.kind) };
  }

  /** The water: its blue and its net of light behind the ground, its veil over him and its skin, and in phase 3 the salt with its cloud. */
  private drawWater(r: RoncaState, clock: number, world: Level['world']): void {
    this.water.setY(Math.round(r.surface));
    this.net.draw(clock, true, Math.round(r.surface) + CENOTE_ART.net.top);
    this.veil.clear();
    this.mist.clear();
    const salt = saltTop(this.def, r);
    this.salt.setVisible(salt !== null).setY(Math.round(salt ?? 0));
    for (const p of poolRects(world, this.def, r.surface)) {
      this.veil.fillStyle(VEIL.colour, VEIL.alpha).fillRect(p.x, p.y, p.w, p.h);
      for (let at = p.x; at < p.x + p.w; at += WAVE_BIT) {
        const y = Math.round(r.surface) + waveAt(at, clock, this.fx) + skinAt(r, at, clock);
        this.veil.fillStyle(CENOTE.foam, 0.9).fillRect(at, y, WAVE_BIT, 1).fillStyle(CENOTE.glint, 0.5).fillRect(at, y + 1, WAVE_BIT, 2);
      }
      if (salt === null) continue;
      const cloud = { x: p.x, y: Math.round(salt), w: p.w, under: false };
      paintIn(AGUAS_COLOURS, this.mist, mistBits(cloud, clock, this.fx, p.x, p.x + p.w));
      paintIn(AGUAS_COLOURS, this.veil, mistBits(cloud, clock, this.fx, p.x, p.x + p.w, true));
    }
  }
}
