import { describe, expect, it } from 'vitest';
import {
  CRUMBLE_LOOKS,
  CRUSHER_LOOKS,
  DOOR_LOOKS,
  EXIT_LOOKS,
  FRAGILE_LOOKS,
  HILO_LOOKS,
  KEY_LOOKS,
  OFRENDA_LOOKS,
  PINATA_LOOKS,
  PLATFORM_LOOKS,
  SPIKE_LOOKS,
  SPIKE_WORLDS,
  SPRING_LOOKS,
  VELADORA_LOOKS,
  crusherTileFrame,
  doorTileFrame,
  exitFrame,
  hiloFrame,
  hiloHudFrame,
  keyFrame,
  keyHudFrame,
  ofrendaFrame,
  pinataFrame,
  platformTileFrame,
  spikeFrame,
  veladoraFrame,
} from './propPose';

describe('GDD-ART-01, GDD-WLD-04, GDD-LIFE-03, GDD-WLD-05, GDD-PWR-05, GDD-WLD-03 propPose', () => {
  it('GDD-WLD-04 hiloFrame cycles 5 serape colours and 3 animation phases with stagger, and stays static when saved', () => {
    // Index 0 (red, base 0): phaseSteps = 14, phases = 3
    expect(hiloFrame(0, 0, false)).toBe(0);
    expect(hiloFrame(0, 13, false)).toBe(0);
    expect(hiloFrame(0, 14, false)).toBe(1);
    expect(hiloFrame(0, 28, false)).toBe(2);
    expect(hiloFrame(0, 42, false)).toBe(0);
    // Stagger = 4 steps per index: index 1 (yellow, base 3) advances to phase 1 at clock 10 (10 + 4 = 14)
    expect(hiloFrame(1, 9, false)).toBe(3);
    expect(hiloFrame(1, 10, false)).toBe(4);
    // Colour wraps modulo 5
    expect(hiloFrame(5, 0, false)).toBe(1); // 0 + 5*4 = 20 -> floor(20/14) % 3 = 1 -> red1
    expect(hiloFrame(5, 22, false)).toBe(0); // 22 + 20 = 42 -> floor(42/14) % 3 = 0 -> red0
    // Saved hilos stay static at phase 0 of their colour (blue = 3 -> 9)
    expect(hiloFrame(3, 0, true)).toBe(9);
    expect(hiloFrame(3, 28, true)).toBe(9);
    expect(hiloFrame(4, 14, true)).toBe(12);
    // Negative indices still wrap cleanly into 0..4
    expect(hiloFrame(-1, 0, true)).toBe(12);
  });

  it('GDD-UI-01 hiloHudFrame picks the static yellow hilo frame', () => {
    expect(hiloHudFrame()).toBe(3);
    expect(HILO_LOOKS[hiloHudFrame()]).toBe('yellow0');
  });

  it('GDD-LIFE-03 veladoraFrame cycles all 3 flame frames at phaseSteps cadence', () => {
    expect(veladoraFrame(0)).toBe(0);
    expect(veladoraFrame(9)).toBe(0);
    expect(veladoraFrame(10)).toBe(1);
    expect(veladoraFrame(19)).toBe(1);
    expect(veladoraFrame(20)).toBe(2);
    expect(veladoraFrame(30)).toBe(0);
  });

  it('GDD-WLD-05 ofrendaFrame returns unlit (0) when unused and cycles lit0..lit2 (1..3) when used', () => {
    expect(ofrendaFrame(false, 0)).toBe(0);
    expect(ofrendaFrame(false, 25)).toBe(0);
    expect(ofrendaFrame(true, 0)).toBe(1);
    expect(ofrendaFrame(true, 9)).toBe(1);
    expect(ofrendaFrame(true, 10)).toBe(2);
    expect(ofrendaFrame(true, 20)).toBe(3);
    expect(ofrendaFrame(true, 30)).toBe(1);
  });

  it('GDD-PWR-05 pinataFrame picks normal0..1, special0..1 with stagger, and open (4) regardless of special when open', () => {
    // Normal: phaseSteps = 24, phases = 2, staggerSteps = 6
    expect(pinataFrame(false, false, 0, 0)).toBe(0);
    expect(pinataFrame(false, false, 23, 0)).toBe(0);
    expect(pinataFrame(false, false, 24, 0)).toBe(1);
    expect(pinataFrame(false, false, 48, 0)).toBe(0);
    // Default index = 0
    expect(pinataFrame(false, false, 18)).toBe(0);
    // Stagger: index 1 shifts phase earlier by 6 steps (18 + 6 = 24 -> phase 1)
    expect(pinataFrame(false, false, 17, 1)).toBe(0);
    expect(pinataFrame(false, false, 18, 1)).toBe(1);
    // Special: frames 2..3
    expect(pinataFrame(false, true, 0, 0)).toBe(2);
    expect(pinataFrame(false, true, 24, 0)).toBe(3);
    expect(pinataFrame(false, true, 18, 1)).toBe(3);
    // Open always picks frame 4 regardless of special or clock
    expect(pinataFrame(true, false, 0, 0)).toBe(4);
    expect(pinataFrame(true, false, 24, 0)).toBe(4);
    expect(pinataFrame(true, true, 0, 0)).toBe(4);
    expect(pinataFrame(true, true, 24, 1)).toBe(4);
  });

  it('GDD-WLD-03 exitFrame cycles 3 pennant frames per world art set at phaseSteps cadence', () => {
    expect(exitFrame('desierto', 0)).toBe(0);
    expect(exitFrame('desierto', 11)).toBe(0);
    expect(exitFrame('desierto', 12)).toBe(1);
    expect(exitFrame('desierto', 23)).toBe(1);
    expect(exitFrame('desierto', 24)).toBe(2);
    expect(exitFrame('desierto', 36)).toBe(0);

    expect(exitFrame('mercado', 0)).toBe(3);
    expect(exitFrame('mercado', 11)).toBe(3);
    expect(exitFrame('mercado', 12)).toBe(4);
    expect(exitFrame('mercado', 24)).toBe(5);
    expect(exitFrame('mercado', 36)).toBe(3);

    expect(exitFrame('sierra', 0)).toBe(6);
    expect(exitFrame('sierra', 11)).toBe(6);
    expect(exitFrame('sierra', 12)).toBe(7);
    expect(exitFrame('sierra', 24)).toBe(8);
    expect(exitFrame('sierra', 36)).toBe(6);
  });

  it('GDD-WLD-05, GDD-ART-06 spikeFrame picks the world-adapted spike frame', () => {
    expect(SPIKE_WORLDS).toEqual(['desierto', 'mercado', 'sierra']);
    expect(spikeFrame('desierto')).toBe(0);
    expect(spikeFrame('mercado')).toBe(1);
    expect(spikeFrame('sierra')).toBe(2);
  });

  it('GDD-WLD-03 a world with no exit or spikes of its own draws the desert\'s', () => {
    // The Selva's exit and spikes are not drawn yet: "any unimplemented world" draws the desert's.
    expect([0, 12, 24, 36].map((c) => exitFrame('selva', c))).toEqual([0, 1, 2, 0]);
    expect([0, 12, 24, 36].map((c) => exitFrame('selva', c))).toEqual([0, 12, 24, 36].map((c) => exitFrame('desierto', c)));
    expect(spikeFrame('selva')).toBe(0);
    expect(spikeFrame('selva')).toBe(spikeFrame('desierto'));
    // The drawn worlds keep their own.
    expect(spikeFrame('sierra')).toBe(2);
    expect(exitFrame('sierra', 0)).toBe(6);
  });

  it('GDD-WLD-05 platformTileFrame picks left, mid and right caps for widths 1 to 4', () => {
    expect([platformTileFrame(0, 1)]).toEqual([1]);
    expect([platformTileFrame(0, 2), platformTileFrame(1, 2)]).toEqual([0, 2]);
    expect([platformTileFrame(0, 3), platformTileFrame(1, 3), platformTileFrame(2, 3)]).toEqual([0, 1, 2]);
    expect([platformTileFrame(0, 4), platformTileFrame(1, 4), platformTileFrame(2, 4), platformTileFrame(3, 4)]).toEqual([0, 1, 1, 2]);
  });

  it('GDD-WLD-05 crusherTileFrame picks single, top, mid and bottom frames for heights 1 to 3', () => {
    expect([crusherTileFrame(0, 1)]).toEqual([0]);
    expect([crusherTileFrame(0, 2), crusherTileFrame(1, 2)]).toEqual([1, 3]);
    expect([crusherTileFrame(0, 3), crusherTileFrame(1, 3), crusherTileFrame(2, 3)]).toEqual([1, 2, 3]);
  });

  it('GDD-WLD-05 doorTileFrame picks top, mid, lock and bottom frames for heights 1 to 4', () => {
    expect([doorTileFrame(0, 1)]).toEqual([2]);
    expect([doorTileFrame(0, 2), doorTileFrame(1, 2)]).toEqual([2, 3]);
    expect([doorTileFrame(0, 3), doorTileFrame(1, 3), doorTileFrame(2, 3)]).toEqual([0, 2, 3]);
    expect([doorTileFrame(0, 4), doorTileFrame(1, 4), doorTileFrame(2, 4), doorTileFrame(3, 4)]).toEqual([0, 2, 1, 3]);
  });

  it('GDD-WLD-05 keyFrame cycles 3 animation phases with stagger and wraps', () => {
    expect(keyFrame(0, 0)).toBe(0);
    expect(keyFrame(0, 13)).toBe(0);
    expect(keyFrame(0, 14)).toBe(1);
    expect(keyFrame(0, 27)).toBe(1);
    expect(keyFrame(0, 28)).toBe(2);
    expect(keyFrame(0, 42)).toBe(0);
    // Stagger = 4 steps per index: index 1 advances to phase 1 at clock 10 (10 + 4 = 14)
    expect(keyFrame(1, 9)).toBe(0);
    expect(keyFrame(1, 10)).toBe(1);
    expect(keyFrame(2, 6)).toBe(1);
  });

  it('GDD-UI-01 keyHudFrame picks the static key0 frame', () => {
    expect(keyHudFrame()).toBe(0);
    expect(KEY_LOOKS[keyHudFrame()]).toBe('key0');
  });

  it('GDD-ART-01 prop look tables list every frame in sheet order', () => {
    expect(HILO_LOOKS).toEqual([
      'red0', 'red1', 'red2',
      'yellow0', 'yellow1', 'yellow2',
      'green0', 'green1', 'green2',
      'blue0', 'blue1', 'blue2',
      'pink0', 'pink1', 'pink2',
    ]);
    expect(VELADORA_LOOKS).toEqual(['veladora0', 'veladora1', 'veladora2']);
    expect(OFRENDA_LOOKS).toEqual(['unlit', 'lit0', 'lit1', 'lit2']);
    expect(PINATA_LOOKS).toEqual(['normal0', 'normal1', 'special0', 'special1', 'open']);
    expect(EXIT_LOOKS).toEqual([
      'desierto0', 'desierto1', 'desierto2',
      'mercado0', 'mercado1', 'mercado2',
      'sierra0', 'sierra1', 'sierra2',
    ]);
    expect(SPIKE_LOOKS).toEqual(['desierto', 'mercado', 'sierra']);
    expect(SPRING_LOOKS).toEqual(['spring0']);
    expect(PLATFORM_LOOKS).toEqual(['left', 'mid', 'right']);
    expect(CRUSHER_LOOKS).toEqual(['single', 'top', 'mid', 'bottom']);
    expect(DOOR_LOOKS).toEqual(['top', 'mid', 'lock', 'bottom']);
    expect(KEY_LOOKS).toEqual(['key0', 'key1', 'key2']);
    expect(FRAGILE_LOOKS).toEqual(['fragile0']);
    expect(CRUMBLE_LOOKS).toEqual(['rest', 'flash']);
  });
});
