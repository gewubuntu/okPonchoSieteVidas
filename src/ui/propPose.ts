// GDD-ART-01, GDD-WLD-04, GDD-LIFE-03, GDD-WLD-05, GDD-PWR-05, GDD-WLD-03:
// pure look tables and frame selectors for the five shared gameplay prop sprite sheets under assets/sprites/props/.
import { PROPS_ART } from '../config/tuning';
import type { ArtSet } from './scenery/looks';

export const HILO_LOOKS = [
  'red0', 'red1', 'red2',
  'yellow0', 'yellow1', 'yellow2',
  'green0', 'green1', 'green2',
  'blue0', 'blue1', 'blue2',
  'pink0', 'pink1', 'pink2',
] as const;

export const VELADORA_LOOKS = ['veladora0', 'veladora1', 'veladora2'] as const;

export const OFRENDA_LOOKS = ['unlit', 'lit0', 'lit1', 'lit2'] as const;

export const PINATA_LOOKS = ['normal0', 'normal1', 'special0', 'special1', 'open'] as const;

export const EXIT_WORLDS: readonly ArtSet[] = ['desierto', 'mercado', 'sierra'] as const;

export const EXIT_LOOKS = [
  'desierto0', 'desierto1', 'desierto2',
  'mercado0', 'mercado1', 'mercado2',
  'sierra0', 'sierra1', 'sierra2',
] as const;

/** GDD-WLD-04: serape colour by index (5 colours), 3-frame bob/glint with per-hilo stagger; saved hilos stay static at phase 0. */
export function hiloFrame(index: number, clock: number, saved: boolean): number {
  const colour = ((index % PROPS_ART.hilo.colours) + PROPS_ART.hilo.colours) % PROPS_ART.hilo.colours;
  if (saved) return colour * PROPS_ART.hilo.phases;
  const phase = Math.floor((clock + index * PROPS_ART.hilo.staggerSteps) / PROPS_ART.hilo.phaseSteps) % PROPS_ART.hilo.phases;
  return colour * PROPS_ART.hilo.phases + phase;
}

/** GDD-UI-01: static yellow hilo frame (`yellow0`) for the HUD counter icon. */
export function hiloHudFrame(): number {
  return PROPS_ART.hilo.phases;
}

/** GDD-LIFE-03: 3-frame candle flame flicker for the veladora pickup. */
export function veladoraFrame(clock: number): number {
  return Math.floor(clock / PROPS_ART.veladora.phaseSteps) % PROPS_ART.veladora.phases;
}

/** GDD-WLD-05: unlit (0) before activation, then 3-frame candle flame flicker (1..3) once lit. */
export function ofrendaFrame(used: boolean, clock: number): number {
  if (!used) return 0;
  return 1 + (Math.floor(clock / PROPS_ART.ofrenda.phaseSteps) % PROPS_ART.ofrenda.litPhases);
}

/** GDD-PWR-05: broken pot (4) when open, else 2-frame tassel sway for normal (0..1) or Chile Fantasma special (2..3) with stagger. */
export function pinataFrame(open: boolean, special: boolean, clock: number, index = 0): number {
  if (open) return 4;
  const base = special ? 2 : 0;
  const phase = Math.floor((clock + index * PROPS_ART.pinata.staggerSteps) / PROPS_ART.pinata.phaseSteps) % PROPS_ART.pinata.phases;
  return base + phase;
}

/**
 * GDD-WLD-03: the index of a set's exit and spike frames: its place in `EXIT_WORLDS`, or 0, the desert's, for a set with none of its own
 * ("any unimplemented world" draws the desert's).
 */
const exitWorld = (set: ArtSet): number => Math.max(0, EXIT_WORLDS.indexOf(set));

/**
 * GDD-WLD-03, GDD-ART-06: 3-frame pennant/decoration cycle per world art set (`desierto`, `mercado`, `sierra`) on the exit portal; a set
 * with no exit of its own cycles the desert's (`exitWorld`).
 */
export function exitFrame(set: ArtSet, clock: number): number {
  const worldIndex = exitWorld(set);
  return worldIndex * PROPS_ART.exit.phases + (Math.floor(clock / PROPS_ART.exit.phaseSteps) % PROPS_ART.exit.phases);
}

export const SPIKE_WORLDS: readonly ArtSet[] = EXIT_WORLDS;
export const SPIKE_LOOKS = ['desierto', 'mercado', 'sierra'] as const;
export const SPRING_LOOKS = ['spring0'] as const;
export const PLATFORM_LOOKS = ['left', 'mid', 'right'] as const;
export const CRUSHER_LOOKS = ['single', 'top', 'mid', 'bottom'] as const;
export const DOOR_LOOKS = ['top', 'mid', 'lock', 'bottom'] as const;
export const KEY_LOOKS = ['key0', 'key1', 'key2'] as const;
export const FRAGILE_LOOKS = ['fragile0'] as const;
export const CRUMBLE_LOOKS = ['rest', 'flash'] as const;

/** GDD-WLD-05, GDD-ART-06: world-adapted spike frame (`desierto`, `mercado`, `sierra`); a set with no spikes of its own draws the desert's (`exitWorld`). */
export function spikeFrame(set: ArtSet): number {
  return exitWorld(set);
}

/** GDD-WLD-05: left cap (0), tiling middle (1), and right cap (2) for moving platforms. */
export function platformTileFrame(colIndex: number, tileCount: number): number {
  if (colIndex === 0 && tileCount > 1) return 0;
  if (colIndex === tileCount - 1 && tileCount > 1) return 2;
  return 1;
}

/** GDD-WLD-05: single (0) for 1-tile tall crushers, else top (1), mid (2), bottom (3). */
export function crusherTileFrame(rowIndex: number, rowCount: number): number {
  if (rowCount === 1) return 0;
  if (rowIndex === 0) return 1;
  if (rowIndex === rowCount - 1) return 3;
  return 2;
}

/** GDD-WLD-05: lock plate (2) on the middle/upper-middle tile, else top (0), bottom (3), mid (1). */
export function doorTileFrame(rowIndex: number, rowCount: number): number {
  if (rowIndex === Math.floor((rowCount - 1) / 2)) return 2;
  if (rowIndex === 0) return 0;
  if (rowIndex === rowCount - 1) return 3;
  return 1;
}

/** GDD-WLD-05: 3-frame skeleton key bob/glint with per-key stagger. */
export function keyFrame(index: number, clock: number): number {
  return Math.floor((clock + index * PROPS_ART.key.staggerSteps) / PROPS_ART.key.phaseSteps) % PROPS_ART.key.phases;
}

/** GDD-UI-01: static skeleton key frame (`key0`) for the HUD. */
export function keyHudFrame(): number {
  return 0;
}
