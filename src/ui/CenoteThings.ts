// GDD-WLD-24, GDD-WLD-25, GDD-WLD-29, GDD-MOV-10: draws the cenote's water, its dark, the crusts, the popotes and the splashes from `cenoteLook.ts`, and 5-2's
// creatures, bubbles, drips, roots and dark hall (GDD-ENM-06, GDD-WLD-27) from `rioLook.ts`, and 5-3's cloud, Anguila, straws and bones (GDD-WLD-28, GDD-WLD-30)
// from `aguasLook.ts`, as plain shapes until World 5 is drawn (Open Question 73). The dark and the water's back are behind the ground tiles, so rock covers them; a thin veil of water is
// drawn over Poncho, so he is seen to be in it and never made dark (GDD-WLD-24).
import type Phaser from 'phaser';
import { BASE_WIDTH, TILE } from '../config/tuning';
import type { Level, RunState } from '../sim/run';
import type { TileGrid } from '../sim/tilemap';
import { withPools } from '../sim/water';
import { AGUAS_COLOURS, clouds, eelBits, hundidoBits, mistBits, rainBits, saltRects, trembleAt } from './aguasLook';
import { backingRects, crackLines, currentStreaks, diveLines, fxDrops, shiverAt, stepCenoteFx, strawsOf, surfaces, waterRects, waveAt, type CenoteFx, type FxTone } from './cenoteLook';
import { damaBits, dripBits, hallDark, jicoteaBits, litAfter, muroBits, ojoBits, RIO_COLOURS, rootBits, roofOver, wormBits, type Bit } from './rioLook';

/** The cenote's colours and brushes, `RoncaThings.ts`' too. */
export const COLOURS = { night: 0x12232c, beam: 0x6f9184, deep: 0x0f6f7f, veil: 0x3fd8cf, foam: 0xe6fffa, water: 0x7fe9de, crust: 0xf0d9a4, crustLight: 0xfff3cf, crustDark: 0xb98a4c, crack: 0x6e4a26, line: 0xfff3dc, straw: 0xe4dcc6, strawLight: 0xfffbea, strawDark: 0xa89a7c } as const;
export const TONES: Readonly<Record<FxTone, number>> = { foam: COLOURS.foam, water: COLOURS.water, crust: COLOURS.crust, crustDark: COLOURS.crustDark, straw: COLOURS.straw, strawDark: COLOURS.strawDark, mist: AGUAS_COLOURS.mist };
/** `a` turned into `b` by `t`, 0 to 1, each channel on its own. */
export const mix = (a: number, b: number, t: number): number => [16, 8, 0].reduce((sum, at) => sum | (Math.round(((a >> at) & 255) * (1 - t) + ((b >> at) & 255) * t) << at), 0);
/** Behind the decor and the ground (1), over the backdrop. */
const SHADE_DEPTH = 0.2;
const WATER_DEPTH = 0.3;
/** The salt's dark over the water's back, and the drowned things in it. */
const SALT_DEPTH = 0.32;
const DROWNED_DEPTH = 0.35;
const CRUST_DEPTH = 1.05;
const LINES_DEPTH = 2.8;
/** A hall's dark, over the ground and what lies there (2) and under Poncho (3) and the creatures, so neither is ever dark. */
const HALL_DEPTH = 2.6;
/** The Jicoteas, the Damas and the drips, behind Poncho. */
const CREATURE_DEPTH = 2.85;
/** The cloud's bank of mist, behind the creatures and Poncho; its thin veil is over them both. */
const MIST_DEPTH = 2.7;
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
  /** One flag per upright crust: drawn whole? */
  readonly walls: boolean[];
  /** The Jicoteas and the Damas in view. */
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

export class CenoteThings {
  private readonly crusts: Phaser.GameObjects.Graphics[];
  private readonly straws: Phaser.GameObjects.Graphics[];
  private readonly live: Phaser.GameObjects.Graphics;
  private readonly lines: Phaser.GameObjects.Graphics;
  private readonly tops: ReturnType<typeof surfaces>;
  private readonly walls: Phaser.GameObjects.Graphics[];
  /** Each root's drawing and its span across, so that only those in view are drawn; the drowned things' too. */
  private readonly roots: { readonly g: Phaser.GameObjects.Graphics; readonly x0: number; readonly x1: number }[];
  private readonly drowned: typeof this.roots;
  private readonly halls: Phaser.GameObjects.Graphics[];
  private readonly glow: Phaser.GameObjects.Graphics;
  private readonly creatures: Phaser.GameObjects.Graphics;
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
    if (level.salts) {
      const salt = scene.add.graphics().setDepth(SALT_DEPTH).fillStyle(AGUAS_COLOURS.salt, 0.6);
      for (const r of saltRects(level)) salt.fillRect(r.x, r.y, r.w, r.h);
    }
    this.drowned = (level.hundidos ?? []).map((h) => {
      const g = scene.add.graphics().setDepth(DROWNED_DEPTH);
      paintIn(AGUAS_COLOURS, g, hundidoBits(h));
      return { g, x0: h.col0 * TILE, x1: (h.col1 + 1) * TILE };
    });
    this.clouds = clouds(level);
    this.wet = withPools(level.world, level.pools ?? []);
    this.mist = scene.add.graphics().setDepth(MIST_DEPTH);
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
    this.walls = (level.muros ?? []).map((m) => {
      const g = scene.add.graphics().setDepth(CRUST_DEPTH);
      paint(g, muroBits(m));
      return g;
    });
    this.roots = (level.raices ?? []).map((r) => {
      const g = scene.add.graphics().setDepth(CRUST_DEPTH);
      paint(g, rootBits(r));
      return { g, x0: r.col0 * TILE, x1: (r.col1 + 1) * TILE };
    });
    this.halls = (level.salas ?? []).map((r) =>
      scene.add.graphics().setDepth(HALL_DEPTH).fillStyle(COLOURS.night, 1).fillRect(r.col0 * TILE, 0, (r.col1 - r.col0 + 1) * TILE, level.world.height * TILE),
    );
    this.lit = this.halls.map(() => null);
    this.glow = scene.add.graphics().setDepth(HALL_DEPTH + 0.01);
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
    for (const r of [...this.roots, ...this.drowned]) r.g.setVisible(inView(r.x0, r.x1));
    this.glow.clear();
    this.halls.forEach((g, i) => {
      const r = this.level.salas![i]!;
      g.setAlpha(hallDark(this.lit[i]!)).setVisible(inView(r.col0 * TILE, (r.col1 + 1) * TILE));
      if (g.visible) paint(this.glow, wormBits(this.level, r, run.clock, this.lit[i]!));
    });
    this.creatures.clear();
    let creatures = 0;
    (this.level.jicoteas ?? []).forEach((j, i) => {
      if (!inView(j.x - 32, j.x + 32)) return;
      creatures++;
      paint(this.creatures, jicoteaBits(j, run.jicoteas![i]!, run.clock));
    });
    (this.level.damas ?? []).forEach((d, i) => {
      const s = run.damas![i]!;
      if (!inView(s.x - 64, s.x + 64)) return;
      creatures++;
      paint(this.creatures, damaBits(d, s, run.clock));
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
      if (!inView(s.x - 32, s.x + 32)) return;
      creatures++;
      paintIn(AGUAS_COLOURS, this.live, eelBits(a, s, run.clock, (px) => !this.level.world.solidTile(Math.floor(px / TILE), a.y / TILE)));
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
    this.drawn = { crusts: this.crusts.map((g) => g.visible), straws: this.straws.map((g) => g.visible), fx: this.fx.map((e) => e.kind), diveLines: lines.length, walls: this.walls.map((g) => g.visible), creatures, damas: (run.damas ?? []).map((d) => d.phase), jicoteas: [...(run.jicoteas ?? [])], halls: this.lit.map(hallDark), eels: (run.anguilas ?? []).map((a) => a.phase), mist, rain };
  }
}
