// GDD-BOS-06: draws La Ronca and her arena from `roncaLook.ts`: the cave behind, the shaft of light she fell down, her beam, her chain and herself, the
// water as she leaves it, with the salt and its cloud, her waves and her toll, and Poncho's splashes and dive lines (GDD-WLD-24, GDD-MOV-10) from
// `cenoteLook.ts`. Plain shapes until World 5 is drawn (Open Question 73).
import type Phaser from 'phaser';
import { RESPAWN, RONCA, TILE } from '../config/tuning';
import { banksGone, clapperY, roncaWorld, saltTop, type Ronca, type RoncaState } from '../sim/ronca';
import type { Level, RunState } from '../sim/run';
import { AGUAS_COLOURS, mistBits } from './aguasLook';
import { diveLines, fxDrops, stepCenoteFx, waveAt, type CenoteFx } from './cenoteLook';
import { COLOURS, TONES, mix, paintIn } from './CenoteThings';
import { beamBits, bellBits, boilBits, breakBits, chainBits, leanOf, pourBits, poolRects, ranOut, rattleBits, RONCA_COLOURS, ringBits, sipBits, skinAt, tollBits, waveBits, wouldRing, type RoncaBit } from './roncaLook';

/** Behind the ground (1): the cave, the light and the water's back; before it her banks' rubble, her beam and herself, behind Poncho (3); the water's veil over him. */
const DEPTH = { cave: 0.2, light: 0.25, water: 0.3, rubble: 1.1, bell: 2.85, lines: 2.8, mist: 2.7, veil: 3.7, toll: 3.8 } as const;
const WAVE_BIT = 4;
/** The shaft of light: its left and right at the top, how much wider it is at the bottom, px. */
const SHAFT = { x0: 184, x1: 296, spread: 26 } as const;
const count = (s: RoncaState): number => (s.hits >= 3 ? 5 : s.hits + s.peal);
const paint = (g: Phaser.GameObjects.Graphics, bits: readonly RoncaBit[]): number => {
  paintIn(RONCA_COLOURS, g, bits);
  return bits.length;
};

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
  private readonly back: Phaser.GameObjects.Graphics;
  private readonly rubble: Phaser.GameObjects.Graphics;
  private readonly bell: Phaser.GameObjects.Graphics;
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
    const { width, height } = level.world;
    scene.add.graphics().setDepth(DEPTH.cave).fillStyle(COLOURS.night, 1).fillRect(0, 0, width * TILE, height * TILE);
    this.light = scene.add.graphics().setDepth(DEPTH.light);
    this.back = scene.add.graphics().setDepth(DEPTH.water);
    this.rubble = scene.add.graphics().setDepth(DEPTH.rubble);
    this.bell = scene.add.graphics().setDepth(DEPTH.bell);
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
    for (let y = 0; y < level.world.height * TILE; y += TILE) {
      const f = y / (level.world.height * TILE);
      const wide = SHAFT.spread * f + 6 * r.hits + 220 * home;
      this.light.fillStyle(mix(COLOURS.beam, home > 0 ? 0xf6ecc4 : COLOURS.beam, home), (0.5 + 0.08 * r.hits + 0.3 * home) * (1 - 0.55 * f)).fillRect(Math.round(SHAFT.x0 - wide), y, Math.round(SHAFT.x1 - SHAFT.x0 + 2 * wide), TILE);
    }
    // What took a life runs out over the cat it hit, while the rest stands still (GDD-LIFE-02).
    const seen = run.phase === 'respawning' ? ranOut(r, RESPAWN.delaySteps - run.wait) : r;
    this.drawWater(seen, clock, world);
    this.rubble.clear();
    paint(this.rubble, breakBits(def, r));
    const hot = run.phase === 'playing' && wouldRing(run.player, r);
    const lean = leanOf(r, this.rung?.age ?? null);
    this.bell.clear();
    // During the flip back to the raft it is already there (GDD-LIFE-02).
    const afloat = run.phase === 'respawning' && r.hits === 2 && banksGone(r) ? { ...r, mode: 'wait' as const, raft: 0 } : r;
    paint(this.bell, beamBits(def, afloat, clock));
    paint(this.bell, chainBits(r, lean));
    paint(this.bell, bellBits(r, clock, lean, hot, this.rung !== null && this.rung.age < 5));
    paint(this.veil, waveBits(world, def, r, clock));
    paint(this.veil, rattleBits(r, Math.round(r.surface)));
    paint(this.veil, pourBits(r, clock));
    const sip = paint(this.veil, sipBits(world, r, clock));
    const boil = paint(this.veil, boilBits(def, seen, clock));
    this.toll.clear();
    const toll = paint(this.toll, tollBits(world, def, seen, clock));
    if (this.rung) paint(this.toll, ringBits(this.rung.x, this.rung.y, this.rung.age, this.rung.nth));
    for (const e of this.fx) for (const d of fxDrops(e, level)) this.veil.fillStyle(TONES[d.tone], d.alpha).fillRect(Math.round(d.x - d.size / 2), Math.round(d.y - d.size / 2), d.size, d.size);
    this.lines.clear().fillStyle(COLOURS.line, 0.7);
    if (run.phase === 'playing') for (const l of diveLines(run.player.dive, x, feet)) this.lines.fillRect(Math.round(l.x), l.y, l.w, l.h);
    this.drawn = { hot, surface: r.surface, cloud: saltTop(def, r), banks, waves: r.waves.length, toll, boil, sip, studs: r.hits >= 2 ? r.peal : 0, fx: this.fx.map((e) => e.kind) };
  }

  /** The water: its back behind the ground, its veil over him and its skin, and in phase 3 the salt with its cloud. */
  private drawWater(r: RoncaState, clock: number, world: Level['world']): void {
    this.back.clear();
    this.veil.clear();
    this.mist.clear();
    const salt = saltTop(this.def, r);
    for (const p of poolRects(world, this.def, r.surface)) {
      this.back.fillStyle(COLOURS.deep, 0.62).fillRect(p.x, p.y, p.w, p.h);
      this.veil.fillStyle(COLOURS.veil, 0.22).fillRect(p.x, p.y, p.w, p.h);
      if (salt !== null && salt < p.y + p.h) this.back.fillStyle(AGUAS_COLOURS.salt, 0.6).fillRect(p.x, salt, p.w, p.y + p.h - salt);
      for (let at = p.x; at < p.x + p.w; at += WAVE_BIT) {
        const y = Math.round(r.surface) + waveAt(at, clock, this.fx) + skinAt(r, at, clock);
        this.veil.fillStyle(COLOURS.foam, 0.9).fillRect(at, y, WAVE_BIT, 1).fillStyle(COLOURS.water, 0.5).fillRect(at, y + 1, WAVE_BIT, 2);
      }
      if (salt === null) continue;
      const cloud = { x: p.x, y: Math.round(salt), w: p.w, under: false };
      paintIn(AGUAS_COLOURS, this.mist, mistBits(cloud, clock, this.fx, p.x, p.x + p.w));
      paintIn(AGUAS_COLOURS, this.veil, mistBits(cloud, clock, this.fx, p.x, p.x + p.w, true));
    }
  }
}
