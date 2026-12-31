// GDD-WLD-24, GDD-WLD-25, GDD-WLD-29, GDD-MOV-10: draws the cenote's water, its dark, the crusts, the popotes and the splashes from `cenoteLook.ts`, as plain shapes until
// World 5 is drawn (Open Question 73). The dark and the water's back are behind the ground tiles, so rock covers them; a thin veil of water is
// drawn over Poncho, so he is seen to be in it and never made dark (GDD-WLD-24).
import type Phaser from 'phaser';
import { BASE_WIDTH, TILE } from '../config/tuning';
import type { Level, RunState } from '../sim/run';
import { backingRects, crackLines, currentStreaks, diveLines, fxDrops, shiverAt, stepCenoteFx, strawsOf, surfaces, waterRects, waveAt, type CenoteFx, type FxTone } from './cenoteLook';

const COLOURS = { night: 0x12232c, beam: 0x6f9184, deep: 0x0f6f7f, veil: 0x3fd8cf, foam: 0xe6fffa, water: 0x7fe9de, crust: 0xf0d9a4, crustLight: 0xfff3cf, crustDark: 0xb98a4c, crack: 0x6e4a26, line: 0xfff3dc, straw: 0xe4dcc6, strawLight: 0xfffbea, strawDark: 0xa89a7c } as const;
const TONES: Readonly<Record<FxTone, number>> = { foam: COLOURS.foam, water: COLOURS.water, crust: COLOURS.crust, crustDark: COLOURS.crustDark, straw: COLOURS.straw, strawDark: COLOURS.strawDark };
/** `a` turned into `b` by `t`, 0 to 1, each channel on its own. */
const mix = (a: number, b: number, t: number): number => [16, 8, 0].reduce((sum, at) => sum | (Math.round(((a >> at) & 255) * (1 - t) + ((b >> at) & 255) * t) << at), 0);
/** Behind the decor and the ground (1), over the backdrop. */
const SHADE_DEPTH = 0.2;
const WATER_DEPTH = 0.3;
const CRUST_DEPTH = 1.05;
const LINES_DEPTH = 2.8;
/** Over Poncho (3) and what he holds, under the fireballs (4) and the HUD (10). */
const VEIL_DEPTH = 3.7;
/** The surface is drawn in bits this wide, game px. */
const WAVE_BIT = 4;

/** What the last draw showed, for the playtests. */
export interface CenoteDrawn {
  /** One flag per crust: drawn whole? */
  readonly crusts: boolean[];
  /** One flag per popote: drawn hanging? */
  readonly straws: boolean[];
  /** The effects going on, by kind. */
  readonly fx: string[];
  readonly diveLines: number;
}

export class CenoteThings {
  private readonly crusts: Phaser.GameObjects.Graphics[];
  private readonly straws: Phaser.GameObjects.Graphics[];
  private readonly live: Phaser.GameObjects.Graphics;
  private readonly lines: Phaser.GameObjects.Graphics;
  private readonly tops: ReturnType<typeof surfaces>;
  private fx: readonly CenoteFx[] = [];
  drawn: CenoteDrawn = { crusts: [], straws: [], fx: [], diveLines: 0 };

  constructor(
    scene: Phaser.Scene,
    private readonly level: Level,
  ) {
    const shade = scene.add.graphics().setDepth(SHADE_DEPTH);
    for (const r of backingRects(level)) {
      const colour = r.kind === 'beam' ? mix(COLOURS.beam, COLOURS.night, r.shade) : COLOURS.night;
      shade.fillStyle(colour, r.kind === 'sky' ? r.shade : 1).fillRect(r.x, r.y, r.w, r.h);
    }
    const back = scene.add.graphics().setDepth(WATER_DEPTH).fillStyle(COLOURS.deep, 0.62);
    const veil = scene.add.graphics().setDepth(VEIL_DEPTH).fillStyle(COLOURS.veil, 0.22);
    for (const r of waterRects(level)) {
      back.fillRect(r.x, r.y, r.w, r.h);
      veil.fillRect(r.x, r.y, r.w, r.h);
    }
    this.tops = surfaces(level);
    this.crusts = (level.lajas ?? []).map((l) => {
      const x = l.col0 * TILE;
      const y = l.row * TILE;
      const w = (l.col1 - l.col0 + 1) * TILE;
      const g = scene.add.graphics().setDepth(CRUST_DEPTH);
      g.fillStyle(COLOURS.crust, 1).fillRect(x, y, w, TILE).fillStyle(COLOURS.crustLight, 1).fillRect(x, y, w, 2).fillStyle(COLOURS.crustDark, 1).fillRect(x, y + TILE - 3, w, 3);
      g.fillStyle(COLOURS.crack, 1);
      for (const points of crackLines(l)) {
        points.slice(1).forEach((to, i) => {
          const from = points[i]!;
          // A pixel stair from point to point, two game px thick at the top and one below.
          for (let py = from.y; py < to.y; py++) g.fillRect(Math.round(from.x + ((to.x - from.x) * (py - from.y)) / (to.y - from.y)), py, py < y + 7 ? 2 : 1, 1);
        });
      }
      return g;
    });
    this.straws = (level.popotes ?? []).map((p) => {
      const g = scene.add.graphics().setDepth(CRUST_DEPTH);
      // Each straw lit at its left, dark at its root and wet at its tip.
      for (const s of strawsOf(p)) {
        g.fillStyle(COLOURS.straw, 1).fillRect(s.x, s.y, s.w, s.h).fillStyle(COLOURS.strawLight, 1).fillRect(s.x, s.y, 1, s.h);
        g.fillStyle(COLOURS.strawDark, 1).fillRect(s.x, s.y, s.w, 4).fillStyle(COLOURS.water, 1).fillRect(s.x, s.y + s.h - 2, s.w, 2);
      }
      return g;
    });
    this.live = scene.add.graphics().setDepth(VEIL_DEPTH);
    this.lines = scene.add.graphics().setDepth(LINES_DEPTH);
  }

  /** After a simulation step: what it began, a step older what it had. */
  step(before: RunState, after: RunState): void {
    this.fx = stepCenoteFx(this.fx, before, after, this.level);
  }

  /** Draws this run state, Poncho's feet drawn at (`x`, `feet`) and the view's left edge at `viewX` (game px). */
  draw(run: RunState, x: number, feet: number, viewX: number): void {
    const broken = run.lajasBroken ?? [];
    this.crusts.forEach((g, i) => g.setVisible(!broken[i]));
    (run.popotes ?? []).forEach((s, i) => this.straws[i]!.setVisible(!s.broken).setX(shiverAt(s)));
    this.live.clear();
    for (const s of this.tops) {
      const from = Math.max(s.x, Math.floor((viewX - 8) / WAVE_BIT) * WAVE_BIT);
      const to = Math.min(s.x + s.w, viewX + BASE_WIDTH + 8);
      for (let at = from; at < to; at += WAVE_BIT) {
        const y = s.y + waveAt(at, run.clock, this.fx);
        const w = Math.min(WAVE_BIT, s.x + s.w - at);
        this.live.fillStyle(COLOURS.foam, 0.9).fillRect(at, y, w, 1).fillStyle(COLOURS.water, 0.5).fillRect(at, y + 1, w, 2);
      }
    }
    this.live.fillStyle(COLOURS.foam, 0.35);
    for (const s of currentStreaks(this.level, run.clock)) this.live.fillRect(s.x, s.y, s.w, s.h);
    for (const e of this.fx) {
      for (const d of fxDrops(e, this.level)) this.live.fillStyle(TONES[d.tone], d.alpha).fillRect(Math.round(d.x - d.size / 2), Math.round(d.y - d.size / 2), d.size, d.size);
    }
    const lines = run.phase === 'playing' ? diveLines(run.player.dive, x, feet) : [];
    this.lines.clear().fillStyle(COLOURS.line, 0.7);
    for (const l of lines) this.lines.fillRect(Math.round(l.x), l.y, l.w, l.h);
    this.drawn = { crusts: this.crusts.map((g) => g.visible), straws: this.straws.map((g) => g.visible), fx: this.fx.map((e) => e.kind), diveLines: lines.length };
  }
}
