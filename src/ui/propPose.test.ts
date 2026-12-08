import { describe, expect, it } from 'vitest';
import {
  EXIT_LOOKS,
  HILO_LOOKS,
  OFRENDA_LOOKS,
  PINATA_LOOKS,
  VELADORA_LOOKS,
  exitFrame,
  hiloFrame,
  hiloHudFrame,
  ofrendaFrame,
  pinataFrame,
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
  });
});
