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

/** GDD-WLD-03, GDD-ART-06: 3-frame pennant/decoration cycle per world art set (`desierto`, `mercado`, `sierra`) on the exit portal. */
export function exitFrame(set: ArtSet, clock: number): number {
  const worldIndex = EXIT_WORLDS.indexOf(set);
  return worldIndex * PROPS_ART.exit.phases + (Math.floor(clock / PROPS_ART.exit.phaseSteps) % PROPS_ART.exit.phases);
}
