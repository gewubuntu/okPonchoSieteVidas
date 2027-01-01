// GDD-WLD-05, GDD-WLD-22, GDD-ENM-05, GDD-ART-06: draws World 4's river and the Tejedoras' threads from `riverLook.ts`, and its rising air (GDD-WLD-20)
// from `corrienteLook.ts`, in the Selva's colours. The water
// stands behind the ground; a thin veil of it, its bright surface and the splashes are over Poncho and the Pejelagartos, so who is in it is seen in it.
import type Phaser from 'phaser';
import { BASE_WIDTH, TILE } from '../config/tuning';
import { airNow } from '../sim/corriente';
import type { Level, RunState } from '../sim/run';
import { airColumns, airHaze, airMotes } from './corrienteLook';
import { fxDrops, waveAt, type CenoteFx } from './cenoteLook';
import { RIVER_COLOURS, riverBands, riverLight, stepRiverFx, threadOf } from './riverLook';

/** Behind the decor and the ground (1), over the backdrop. */
const WATER_DEPTH = 0.3;
/** Over the ground and its carvings (1), behind the pickups (2), Poncho and the creatures. */
const AIR_DEPTH = 1.4;
/** Behind Poncho and the creatures (3). */
const THREAD_DEPTH = 2.7;
/** Over Poncho (3) and what he holds, under the fireballs (4) and the HUD (10). */
const VEIL_DEPTH = 3.7;
/** The surface is drawn in bits this wide, game px. */
const WAVE_BIT = 4;

/** What the last draw showed, for the playtests. */
export interface SelvaDrawn {
  /** The splashes going on, by kind. */
  readonly fx: string[];
  /** One length per Tejedora in the level, px: 0 while she has none out. */
  readonly threads: number[];
  /** One per corriente: how high its air goes in each of its columns of tiles, game px, and how much of it was drawn. */
  readonly air: { readonly tops: number[]; readonly motes: number }[];
}

export class SelvaThings {
  private readonly live: Phaser.GameObjects.Graphics;
  private readonly threads: Phaser.GameObjects.Graphics;
  private readonly air: Phaser.GameObjects.Graphics;
  private fx: readonly CenoteFx[] = [];
  drawn: SelvaDrawn = { fx: [], threads: [], air: [] };

  constructor(
    scene: Phaser.Scene,
    private readonly level: Level,
  ) {
    const back = scene.add.graphics().setDepth(WATER_DEPTH);
    const veil = scene.add.graphics().setDepth(VEIL_DEPTH).fillStyle(RIVER_COLOURS.top, 0.35);
    for (const b of riverBands(level)) {
      back.fillStyle(RIVER_COLOURS[b.tone], 1).fillRect(b.x, b.y, b.w, b.h);
      veil.fillRect(b.x, b.y, b.w, b.h);
    }
    this.live = scene.add.graphics().setDepth(VEIL_DEPTH);
    this.threads = scene.add.graphics().setDepth(THREAD_DEPTH);
    this.air = scene.add.graphics().setDepth(AIR_DEPTH);
  }

  /** After a simulation step: what it began, a step older what it had. */
  step(before: RunState, after: RunState): void {
    this.fx = stepRiverFx(this.fx, before, after, this.level);
  }

  /** Draws this run state, the view's left edge at `viewX` (game px). */
  draw(run: RunState, viewX: number): void {
    const to = viewX + BASE_WIDTH;
    this.live.clear();
    for (const r of this.level.rios ?? []) {
      const [x0, x1, y] = [r.col0 * TILE, (r.col1 + 1) * TILE, r.row * TILE];
      if (x1 < viewX || x0 > to) continue;
      for (const s of riverLight(r, run.clock)) this.live.fillStyle(RIVER_COLOURS.warm, s.alpha).fillRect(s.x, s.y, s.w, s.h);
      for (let at = Math.max(x0, Math.floor((viewX - 8) / WAVE_BIT) * WAVE_BIT); at < Math.min(x1, to + 8); at += WAVE_BIT) {
        // Still water has no waves of its own, only those of a splash.
        const top = y + waveAt(at, r.still ? 0 : run.clock, this.fx);
        this.live.fillStyle(RIVER_COLOURS.glint, 0.95).fillRect(at, top, WAVE_BIT, 1).fillStyle(RIVER_COLOURS.top, 1).fillRect(at, top + 1, WAVE_BIT, 2);
      }
    }
    for (const e of this.fx) for (const d of fxDrops(e, this.level)) this.live.fillStyle(d.tone === 'foam' ? RIVER_COLOURS.glint : RIVER_COLOURS.top, d.alpha).fillRect(Math.round(d.x - d.size / 2), Math.round(d.y - d.size / 2), d.size, d.size);
    this.threads.clear().fillStyle(RIVER_COLOURS.thread, 0.9);
    const threads = this.level.enemies.flatMap((def, i) => {
      if (def.kind !== 'tejedora') return [];
      const t = threadOf(def, run.enemies[i]!);
      if (t) this.threads.fillRect(t.x, t.y, t.w, t.h);
      return [t?.h ?? 0];
    });
    this.air.clear();
    const air = airNow(this.level, run).map((c) => {
      const columns = airColumns(c, this.level, run.crumbles);
      const seen = columns.filter((a) => a.x + TILE > viewX && a.x < to);
      for (const a of seen) for (const h of airHaze(a)) this.air.fillStyle(RIVER_COLOURS.glint, h.alpha).fillRect(h.x, h.y, h.w, h.h);
      const motes = seen.flatMap((a) => airMotes(a, run.clock));
      for (const m of motes) if (m.kind === 'streak') this.air.fillStyle(RIVER_COLOURS.deep, m.alpha / 2).fillRect(m.x + 1, m.y + 1, 1, m.h);
      for (const m of motes) this.air.fillStyle(m.kind === 'leaf' ? (m.x % 2 === 0 ? RIVER_COLOURS.leaf : RIVER_COLOURS.leafDark) : RIVER_COLOURS.glint, m.alpha).fillRect(m.x, m.y, m.w, m.h);
      return { tops: columns.map((a) => a.top), motes: motes.length };
    });
    this.drawn = { fx: this.fx.map((e) => e.kind), threads, air };
  }
}
