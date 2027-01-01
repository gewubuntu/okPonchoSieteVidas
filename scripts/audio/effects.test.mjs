import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { decodedPeak, hasFfmpeg, SHIPPED_PEAK } from './decoded.mjs';
import * as effects from './effects.mjs';
import {
  renderArmourLoop, renderBell, renderBossDefeat, renderBrake, renderBrakeClang, renderChuff, renderClaw, renderClang, renderCrash, renderCreak, renderFirebox, renderGrunt, renderHilo, renderHiss, renderIdle, renderJump,
  renderLand, renderLifeLost, renderMeow, renderPurga, renderRattle, renderSigh, renderSplinter, renderStomp, renderTick, renderWhistle, renderWhistleFall,
  renderBreach, renderCrust, renderStrawRing, renderStrawBreak, renderDiveSnap, renderSplash,
  renderDrip, renderFeelers, renderShell, renderCloud, renderPlunge, renderToll, renderRain, renderWhirl, renderEel,
  renderBellFall, renderHum, renderTunk, renderRingCracked, renderRingHoarse, renderRingPure, renderSip, renderPour, renderBoil,
  renderSillar, renderCroak, renderBubbles, renderQuiver, renderUpdraft,
  renderGrowl, renderRoar, renderClawsIn, renderRubble, renderPurr,
} from './effects.mjs';
import { renderOfrenda, SAMPLE_RATE, toWav } from './ofrenda.mjs';

/** Measures a rendered sound. `level` is the energy of one frequency in a stretch (Goertzel), as an amplitude. */
const probe = (samples) => ({
  samples,
  level(hz, from, seconds) {
    const a = Math.floor(from * SAMPLE_RATE);
    const n = Math.floor(seconds * SAMPLE_RATE);
    let re = 0;
    let im = 0;
    for (let i = 0; i < n; i++) {
      const w = (2 * Math.PI * hz * i) / SAMPLE_RATE;
      re += samples[a + i] * Math.cos(w);
      im += samples[a + i] * Math.sin(w);
    }
    return (2 * Math.hypot(re, im)) / n;
  },
  rms(from, seconds) {
    const a = Math.floor(from * SAMPLE_RATE);
    const n = Math.floor(seconds * SAMPLE_RATE);
    let sum = 0;
    for (let i = 0; i < n; i++) sum += samples[a + i] ** 2;
    return Math.sqrt(sum / n);
  },
});

// The durations are written out from GDD-AUD-02, not read back from the module under test.
const sounds = [
  ['jump', renderJump, 0.15],
  ['land', renderLand, 0.12],
  ['claw', renderClaw, 0.18],
  ['stomp', renderStomp, 0.2],
  ['hilo', renderHilo, 0.3],
  ['life lost', renderLifeLost, 0.85],
  ['meow', renderMeow, 0.5],
  ['tick', renderTick, 0.06],
  ['hiss', renderHiss, 0.4],
  ['grunt', renderGrunt, 0.25],
  ['boss defeat', renderBossDefeat, 0.9],
  // GDD-BOS-04, La Catorce's cycle (the lengths are the GDD's, written out here).
  ['whistle', renderWhistle, 0.5],
  ['purga', renderPurga, 0.3],
  ['chuff', renderChuff, 0.12],
  ['idle', renderIdle, 0.8],
  ['brake', renderBrake, 0.5],
  ['brake clang', renderBrakeClang, 0.8],
  ['creak', renderCreak, 0.7],
  ['firebox', renderFirebox, 0.45],
  // GDD-BOS-04, her hits' and defeat's sounds (phase D4b, the main session's readings, Proposed).
  ['crash', renderCrash, 0.7],
  ['clang', renderClang, 0.25],
  ['splinter', renderSplinter, 0.45],
  ['whistle fall', renderWhistleFall, 0.9],
  ['sigh', renderSigh, 0.95],
  ['bell', renderBell, 0.95],
  // GDD-BOS-04 phase H2: the hoist's chain rattle (the main session's reading, Proposed; its length is the hoist's, 0.5 s).
  ['rattle', renderRattle, 0.5],
  // GDD-MOV-10, GDD-WLD-24, GDD-WLD-25: the dive, the water and the crust.
  ['dive', renderDiveSnap, 0.14],
  ['splash', renderSplash, 0.55],
  ['breach', renderBreach, 0.4],
  ['crust', renderCrust, 0.6],
  // GDD-WLD-29: the popotes.
  ['ring', renderStrawRing, 0.7],
  ['straws', renderStrawBreak, 0.5],
  // GDD-ENM-06: a drip, the Dama Blanca's warning and the Jicotea's shell.
  ['drip', renderDrip, 0.35],
  ['feelers', renderFeelers, 0.5],
  ['shell', renderShell, 0.7],
  // GDD-WLD-24, GDD-WLD-30, GDD-ENM-06: the cloud, the tap in the salt, the bell and its rain, the Anguila's warning and strike.
  ['cloud', renderCloud, 0.45],
  ['plunge', renderPlunge, 0.35],
  ['toll', renderToll, 0.95],
  ['rain', renderRain, 0.9],
  ['whirl', renderWhirl, 0.5],
  ['eel', renderEel, 0.3],
  // GDD-WLD-31, GDD-ENM-05: a loose stone wakes, a Rana opens her eyes.
  ['sillar', renderSillar, 0.75],
  ['croak', renderCroak, 0.3],
  // GDD-ENM-05: a Pejelagarto rings the water, a Tejedora's thread quivers.
  ['bubbles', renderBubbles, 0.5],
  ['quiver', renderQuiver, 0.5],
  // GDD-WLD-20: rising air fills his poncho.
  ['updraft', renderUpdraft, 0.6],
  // GDD-BOS-05: Balam's growl, roar and claws, what he breaks, and his purr.
  ['growl', renderGrowl, 0.55],
  ['roar', renderRoar, 0.95],
  ['clawsIn', renderClawsIn, 0.35],
  ['rubble', renderRubble, 0.95],
  ['purr', renderPurr, 0.96],
  // GDD-BOS-06: La Ronca's fall, hum, tunk and true rings, her drinking, the pour and the boil.
  ['bellFall', renderBellFall, 0.8],
  ['hum', renderHum, 0.45],
  ['tunk', renderTunk, 0.2],
  ['ringCracked', renderRingCracked, 0.95],
  ['ringHoarse', renderRingHoarse, 0.95],
  ['ringPure', renderRingPure, 0.95],
  ['sip', renderSip, 0.9],
  ['pour', renderPour, 0.8],
  ['boil', renderBoil, 0.4],
];

for (const [name, render, seconds] of sounds) {
  describe(`GDD-AUD-02 ${name} sound`, () => {
    const p = probe(render());

    it('is under one second long', () => {
      expect(p.samples.length / SAMPLE_RATE).toBeCloseTo(seconds, 3);
      expect(p.samples.length).toBe(Math.floor(seconds * SAMPLE_RATE));
      expect(p.samples.length / SAMPLE_RATE).toBeLessThan(1);
    });

    it('is not silent', () => {
      expect(p.rms(0, seconds / 3)).toBeGreaterThan(0.05);
    });

    it('ends in silence, so playback does not click at the end', () => {
      expect(Math.abs(p.samples[p.samples.length - 1])).toBeLessThan(1e-3);
    });

    it('stays within range and is deterministic', () => {
      expect(p.samples.every((s) => Math.abs(s) <= 0.8 + 1e-9)).toBe(true);
      expect(toWav(render()).equals(toWav(p.samples))).toBe(true);
    });
  });
}

describe('GDD-AUD-02 jump sound', () => {
  const p = probe(renderJump());
  it('rises in pitch', () => {
    // A chirp from low to high: 400 Hz is heard early and not late, 800 Hz the other way round.
    expect(p.level(400, 0, 0.04)).toBeGreaterThan(p.level(400, 0.09, 0.04));
    expect(p.level(800, 0.09, 0.04)).toBeGreaterThan(p.level(800, 0, 0.04));
  });
});

describe('GDD-AUD-02 land sound', () => {
  const p = probe(renderLand());
  it('is low', () => {
    expect(p.level(110, 0.01, 0.04)).toBeGreaterThan(0.1);
    expect(p.level(3000, 0.01, 0.04)).toBeLessThan(p.level(110, 0.01, 0.04));
  });
});

describe('GDD-AUD-02 claw sound', () => {
  const p = probe(renderClaw());
  it('is noisy and high', () => {
    let crossings = 0;
    const n = Math.floor(0.1 * SAMPLE_RATE);
    for (let i = 1; i < n; i++) if (Math.sign(p.samples[i]) !== Math.sign(p.samples[i - 1])) crossings++;
    expect(crossings / 0.1).toBeGreaterThan(4000);
  });
});

describe('GDD-AUD-02 stomp sound', () => {
  const p = probe(renderStomp());
  it('falls in pitch', () => {
    expect(p.level(500, 0, 0.04)).toBeGreaterThan(p.level(500, 0.12, 0.05));
    expect(p.level(150, 0.12, 0.05)).toBeGreaterThan(p.level(150, 0, 0.04));
  });
});

describe('GDD-AUD-02 hilo pickup sound', () => {
  const p = probe(renderHilo());
  it('plays G5', () => {
    const g5 = p.level(783.99, 0.01, 0.07);
    expect(g5).toBeGreaterThan(0.2);
    expect(g5).toBeGreaterThan(p.level(659.25, 0.01, 0.07));
    expect(g5).toBeGreaterThan(p.level(880, 0.01, 0.07));
  });
});

describe('GDD-AUD-02 life lost sound', () => {
  const p = probe(renderLifeLost());
  it('falls in pitch, in separate plucks', () => {
    expect(p.level(659.25, 0, 0.07)).toBeGreaterThan(p.level(659.25, 0.6, 0.07));
    // The ninth pluck (0.64 s) is eight whole tones below the first, C4: it is heard late and not early.
    expect(p.level(261.63, 0.64, 0.07)).toBeGreaterThan(p.level(261.63, 0, 0.07));
    // The level in 10 ms windows: a pluck every 0.08 s is a peak with a dip either side of it.
    const windows = Array.from({ length: 85 }, (_, i) => p.rms(i * 0.01, 0.01));
    const peaks = windows.filter((w, i) => i >= 3 && i < 82 && windows.slice(i - 3, i + 4).every((o) => o <= w));
    expect(peaks.length).toBeGreaterThanOrEqual(8);
    expect(p.rms(0.6, 0.05)).toBeGreaterThan(0.01);
  });
});

describe('GDD-AUD-02 meow sound', () => {
  const p = probe(renderMeow());
  /** Which of the three pitches is strongest in a stretch. */
  const strongest = (from, seconds) => {
    const levels = [450, 700, 380].map((hz) => p.level(hz, from, seconds));
    return [450, 700, 380][levels.indexOf(Math.max(...levels))];
  };
  it('glides up then down', () => {
    expect(strongest(0, 0.05)).toBe(450);
    expect(strongest(0.12, 0.06)).toBe(700);
    expect(strongest(0.42, 0.05)).toBe(380);
  });
});

describe('GDD-AUD-02 tick sound', () => {
  const p = probe(renderTick());
  it('is a short tone and not only a click', () => {
    // L-011: the energy sits in a decaying tone after the first 2 ms, which fades by the end.
    expect(p.rms(0.002, 0.02)).toBeGreaterThan(0.1);
    expect(p.rms(0.002, 0.02)).toBeGreaterThan(3 * p.rms(0.05, 0.01));
    // The peak is not only in the first 2 ms: the tone itself reaches half the full level (0.8) in the 2 to 8 ms stretch.
    const tonePeak = Math.max(...Array.from(p.samples.slice(Math.floor(0.002 * SAMPLE_RATE), Math.floor(0.008 * SAMPLE_RATE)), Math.abs));
    expect(tonePeak).toBeGreaterThan(0.4);
  });
  it('is high and wooden', () => {
    const wood = Math.max(...[1600, 1800, 2000].map((hz) => p.level(hz, 0.002, 0.03)));
    expect(wood).toBeGreaterThan(0.05);
    expect(wood).toBeGreaterThan(p.level(400, 0.002, 0.03));
  });
});

/** Zero crossings a second of `samples` between `from` and `to` seconds: a noise's brightness, a tone's pitch times two. */
const crossingRate = (samples, from, to) => {
  let crossings = 0;
  for (let i = Math.floor(from * SAMPLE_RATE) + 1; i < Math.floor(to * SAMPLE_RATE); i++) if (Math.sign(samples[i]) !== Math.sign(samples[i - 1])) crossings++;
  return crossings / (to - from);
};

describe('GDD-AUD-02 hiss sound', () => {
  const p = probe(renderHiss());
  it('is noisy and high, well above the stomp', () => {
    // A band around 3 kHz crosses zero thousands of times a second; the stomp, a tone sliding from 520 to 140 Hz, about a thousand.
    const hiss = crossingRate(p.samples, 0, 0.1);
    expect(hiss).toBeGreaterThan(4000);
    expect(hiss).toBeGreaterThan(3 * crossingRate(renderStomp(), 0, 0.1));
  });
  it('has a quick attack and dies away', () => {
    expect(p.rms(0.02, 0.1)).toBeGreaterThan(5 * p.rms(0.3, 0.05));
    expect(p.rms(0, 0.002)).toBeLessThan(0.3 * p.rms(0.02, 0.1));
  });
  it('rasps at about 35 Hz: a swell about every 29 ms', () => {
    // The level in 5 ms windows peaks every 1 / 35 s = 5.7 windows; a window that is the loudest within 3 either side is a swell.
    const windows = Array.from({ length: 80 }, (_, i) => p.rms(i * 0.005, 0.005));
    const swells = windows.map((w, i) => (i >= 3 && i < 77 && windows.slice(i - 3, i + 4).every((o) => o <= w) ? i : -1)).filter((i) => i >= 0);
    expect(swells.length).toBeGreaterThanOrEqual(9);
    expect(swells.length).toBeLessThanOrEqual(14);
    const gaps = swells.slice(1).map((w, i) => w - swells[i]);
    expect(gaps.reduce((a, b) => a + b, 0) / gaps.length).toBeGreaterThan(5);
    expect(gaps.reduce((a, b) => a + b, 0) / gaps.length).toBeLessThan(7);
  });
});

describe('GDD-AUD-02 grunt sound', () => {
  const p = probe(renderGrunt());
  /** The fundamental in a stretch, from the lag at which the signal best matches itself, between 50 and 130 Hz. */
  const pitch = (from, to) => {
    const a = Math.floor(from * SAMPLE_RATE);
    const b = Math.floor(to * SAMPLE_RATE);
    let best = 0;
    let bestLag = 0;
    for (let lag = Math.floor(SAMPLE_RATE / 130); lag <= Math.floor(SAMPLE_RATE / 50); lag++) {
      let c = 0;
      for (let i = a; i + lag < b; i++) c += p.samples[i] * p.samples[i + lag];
      if (c > best) {
        best = c;
        bestLag = lag;
      }
    }
    return SAMPLE_RATE / bestLag;
  };
  it('is low: a few hundred crossings a second, not thousands', () => {
    expect(crossingRate(p.samples, 0, 0.25)).toBeLessThan(1000);
    expect(p.level(90, 0.01, 0.06)).toBeGreaterThan(3 * p.level(3000, 0.01, 0.06));
  });
  it('glides from 95 down to 70 Hz', () => {
    expect(pitch(0.01, 0.07)).toBeGreaterThan(88);
    expect(pitch(0.01, 0.07)).toBeLessThan(100);
    expect(pitch(0.17, 0.23)).toBeGreaterThan(66);
    expect(pitch(0.17, 0.23)).toBeLessThan(80);
  });
});

describe('GDD-AUD-02 boss defeat sound', () => {
  const p = probe(renderBossDefeat());
  it('gets darker: its first quarter crosses zero far more often than its last', () => {
    // The cutoff falls from 4 kHz to 300 Hz: bright noise at first (thousands of crossings a second), a low rumble at the end.
    const first = crossingRate(p.samples, 0, 0.225);
    const last = crossingRate(p.samples, 0.675, 0.9);
    expect(first).toBeGreaterThan(3000);
    expect(last).toBeLessThan(1500);
    expect(first).toBeGreaterThan(3 * last);
  });
  it('fades while it falls', () => {
    expect(p.rms(0, 0.2)).toBeGreaterThan(2 * p.rms(0.4, 0.2));
    expect(p.rms(0.4, 0.2)).toBeGreaterThan(2 * p.rms(0.7, 0.1));
  });
});

// GDD-BOS-04, GDD-AUD-02: La Catorce's cycle sounds (phase D4a, the main session's readings, Proposed). Measured on the samples (L-011); the notes, the lengths and the
// peaks are the GDD's and the plan's, written out here.
const peakOf = (samples) => samples.reduce((m, s) => Math.max(m, Math.abs(s)), 0);

describe('GDD-AUD-02 the sounds made before La Catorce\'s are as they were', () => {
  // The peak argument `finish` gained is 0.8 unless given: each older render's WAV bytes hash as they did before it (taken from the render on the commit before).
  const before = {
    renderJump: 'd86b0efa93784fe7c9f2904461491f07a6799f91c34783a7893b41d75babc6ce',
    renderLand: '9d40dd0db9085f6e951f2fcedd93ddb1c963d0bbc987c5087e5d95cc9048af7a',
    renderClaw: '3e1552bb93e837a0fced954420873f352f401495824edb176e0cdf9d04f6ec70',
    renderStomp: '983f841e16fb3ca83c5d93d02cc86f80537b39fc87edd69df21c2e880f05111f',
    renderHilo: '839272e46192f99e1cd7e7d913b6cd254bac61e04b2f75ae6382e730c66d5c8e',
    renderLifeLost: 'a5dde49d86dae386b72495259ef8985fb5ee0cb228dc308505984427b289fa19',
    renderMeow: '7ed37ad7fd50ad14bd85ec8f682a456f637f829003289eafc60d402a5c52ab73',
    renderTick: 'add1615387c5f812d68232458ef97e07af177b7d46f22027e4bba32def54705f',
    renderHiss: '8ec886424e43924fd7ba27651a04887bdc9b53bb2fbed0ca8ee367cb9fa43185',
    renderGrunt: 'fc8ded305c39c0e5d2abe48c0c430dc8bc20f8bbe1281c63c4deb28383ad56ff',
    renderBossDefeat: '3e34d65138a898804e65f53c3ca81bcdccba732e31881660edfbe7d2b3fcec77',
    // La Catorce's cycle (phase D4a, merged), taken from the render on the commit before the hits' and defeat's sounds were added.
    renderWhistle: 'e09497ea62a9c70871ee706509ce12cb969f73fd3167d61a6e33e29f09ce0c04',
    renderPurga: '5a1d00c6809a0fcbfbc147d09619db600d6edb70ef5e83508e28a081413fcee0',
    renderChuff: '06127b20b24b5ac6f43235f94f3f9a4a4dba515593bd0bfe3935022844ef1442',
    renderIdle: 'ff2bf51351f057429830cef70248c18a24bc6b9decb95fcce84bb1678a29388a',
    renderBrake: 'dee6848cbb3e8b4349a8b8adc4e1095ebba9004d01df3f9912fd1b8a0c424555',
    renderBrakeClang: '23c3a9ce38ae043004ef3817562e01b942b9f30277bc92e2aeaade6e10a69aba',
    renderCreak: 'bbfa7a393d4752d18bfb3b7bd990d65ff704942259844ad396e434336b13cc17',
    renderFirebox: 'bdcb1dca86ad470360545355231825a724d74092a502a6b2143efd03f194aee5',
    renderArmourLoop: 'aa18ab22b9bcc3bcf227990a84cd0ab46d342a195da288fcf4fdf5848e1ef584',
  };
  const renders = {
    renderJump, renderLand, renderClaw, renderStomp, renderHilo, renderLifeLost, renderMeow, renderTick, renderHiss, renderGrunt, renderBossDefeat,
    renderWhistle, renderPurga, renderChuff, renderIdle, renderBrake, renderBrakeClang, renderCreak, renderFirebox, renderArmourLoop,
  };
  for (const [name, hash] of Object.entries(before)) {
    it(`${name} is byte for byte what it was`, () => {
      expect(createHash('sha256').update(toWav(renders[name]())).digest('hex')).toBe(hash);
    });
  }
});

describe('GDD-AUD-02 La Catorce\'s sounds peak at their levels', () => {
  // The levels of the plan (Proposed): the crash at 0.5, which its encoding lifts to just under full scale (user, 2026-12-05: "Clean, B (Recommended)"; the shipped files'
  // own test below); her cycle's at 0.6 or under, and la purga and the idle hiss quietest.
  const levels = [
    ['crash', renderCrash, 0.5],
    ['clang', renderClang, 0.55],
    ['splinter', renderSplinter, 0.5],
    ['whistle fall', renderWhistleFall, 0.55],
    ['sigh', renderSigh, 0.4],
    ['bell', renderBell, 0.6],
    ['rattle', renderRattle, 0.4],
    ['whistle', renderWhistle, 0.6],
    ['brake', renderBrake, 0.6],
    ['brake clang', renderBrakeClang, 0.6],
    ['firebox', renderFirebox, 0.6],
    ['creak', renderCreak, 0.5],
    ['chuff', renderChuff, 0.4],
    ['purga', renderPurga, 0.35],
    ['idle', renderIdle, 0.35],
    ['armour loop', renderArmourLoop, 0.3],
  ];
  for (const [name, render, peak] of levels) {
    it(`${name} peaks at ${peak}`, () => {
      expect(peakOf(render())).toBeCloseTo(peak, 4);
    });
  }
  it('la purga and the idle hiss are quieter than the whistle they sound under', () => {
    expect(peakOf(renderPurga())).toBeLessThan(peakOf(renderWhistle()));
    expect(peakOf(renderIdle())).toBeLessThan(peakOf(renderWhistle()));
  });
});

describe('GDD-AUD-02 whistle sound', () => {
  const p = probe(renderWhistle());
  it('plays D5 then F#5, two notes in turn', () => {
    // D5 is 587.33 Hz and F#5 739.99 Hz: the first note is heard early and not late, the second the other way round.
    expect(p.level(587.33, 0.03, 0.12)).toBeGreaterThan(3 * p.level(739.99, 0.03, 0.12));
    expect(p.level(739.99, 0.25, 0.2)).toBeGreaterThan(3 * p.level(587.33, 0.25, 0.2));
    expect(p.level(587.33, 0.03, 0.12)).toBeGreaterThan(0.1);
    expect(p.level(739.99, 0.25, 0.2)).toBeGreaterThan(0.1);
  });
});

describe('GDD-AUD-02 brake sound', () => {
  const p = probe(renderBrake());
  it('is a squeal near 2.6 kHz', () => {
    expect(p.level(2600, 0, 0.3)).toBeGreaterThan(10 * p.level(800, 0, 0.3));
    expect(p.level(2600, 0, 0.3)).toBeGreaterThan(0.01);
  });
});

describe('GDD-AUD-02 brake clang sound', () => {
  const p = probe(renderBrakeClang());
  it('squeals as the brake does, then ends in an iron clang on a 220 Hz fundamental', () => {
    expect(p.level(2600, 0, 0.25)).toBeGreaterThan(3 * p.level(800, 0, 0.25));
    // The clang's fundamental (and its partials 2.76, 5.40 and 8.93 times it) comes after 0.3 s: strong after 0.35 s, far weaker over the squeal's first 0.2 s.
    expect(p.level(220, 0.35, 0.1)).toBeGreaterThan(4 * p.level(220, 0, 0.2));
    expect(p.level(220, 0.35, 0.1)).toBeGreaterThan(0.03);
    expect(p.level(220 * 2.76, 0.35, 0.1)).toBeGreaterThan(4 * p.level(220 * 2.76, 0, 0.2));
  });
});

describe('GDD-AUD-02 chuff sound', () => {
  const p = probe(renderChuff());
  it('is low: a burst of noise under 600 Hz', () => {
    expect(p.level(300, 0, 0.1)).toBeGreaterThan(5 * p.level(4000, 0, 0.1));
    expect(crossingRate(p.samples, 0, 0.08)).toBeLessThan(2000);
  });
  it('is quick: its first 30 ms hold most of it', () => {
    expect(p.rms(0, 0.03)).toBeGreaterThan(3 * p.rms(0.08, 0.04));
  });
});

describe('GDD-AUD-02 purga sound', () => {
  const p = probe(renderPurga());
  it('is a wet hiss around 1.5 kHz that bubbles', () => {
    // Most of its energy is round 1.5 kHz (1 to 2.2 kHz), little above 4 kHz.
    const around = Math.hypot(...[1000, 1300, 1600, 1900, 2200].map((hz) => p.level(hz, 0.02, 0.26)));
    const above = Math.hypot(...[4000, 4500, 5000, 5500, 6000].map((hz) => p.level(hz, 0.02, 0.26)));
    expect(around).toBeGreaterThan(3 * above);
    // The bubbling: the level in 10 ms windows rises and falls (a swell has a dip either side), not a steady hiss.
    const windows = Array.from({ length: 25 }, (_, i) => p.rms(0.02 + i * 0.01, 0.01));
    const swells = windows.filter((w, i) => i >= 2 && i < 23 && windows.slice(i - 2, i + 3).every((o) => o <= w));
    expect(swells.length).toBeGreaterThanOrEqual(2);
  });
});

describe('GDD-AUD-02 idle sound', () => {
  const p = probe(renderIdle());
  it('is a chuff in its first 0.12 s, then a soft high hiss fading', () => {
    // The chuff is low (a few hundred crossings a second, as the chuff's own), the hiss after it high; the hiss fades out.
    expect(crossingRate(p.samples, 0, 0.1)).toBeLessThan(2000);
    expect(crossingRate(p.samples, 0.2, 0.5)).toBeGreaterThan(4000);
    expect(p.rms(0.15, 0.2)).toBeGreaterThan(0.01);
    expect(p.rms(0.15, 0.2)).toBeGreaterThan(2 * p.rms(0.65, 0.1));
  });
});

describe('GDD-AUD-02 creak sound', () => {
  const p = probe(renderCreak());
  it('is a low timber creak around 80 Hz', () => {
    const low = Math.max(...[70, 80, 90].map((hz) => p.level(hz, 0, 0.35)));
    expect(low).toBeGreaterThan(0.015);
    expect(low).toBeGreaterThan(10 * p.level(2500, 0, 0.35));
  });
  it('has grit pattering under it: loud clicks over the low part', () => {
    // The grit is sparse noise clicks: a few 1 ms windows far above the creak's own level there.
    const windows = Array.from({ length: 600 }, (_, i) => p.rms(0.05 + i * 0.001, 0.001));
    const typical = [...windows].sort((a, b) => a - b)[300];
    expect(windows.filter((w) => w > 3 * typical).length).toBeGreaterThanOrEqual(3);
  });
  it('lets each grit burst die out before the next one starts: the render is pinned', () => {
    // A burst never restarts while one still sounds, a rule no statistic of the render shows: the WAV bytes of the render (the sound's seed and numbers, taken from this run).
    expect(createHash('sha256').update(toWav(renderCreak())).digest('hex')).toBe('bbfa7a393d4752d18bfb3b7bd990d65ff704942259844ad396e434336b13cc17');
  });
});

describe('GDD-AUD-02 firebox sound', () => {
  const p = probe(renderFirebox());
  it('is an iron bang: loudest at once, then dying fast', () => {
    expect(p.rms(0, 0.05)).toBeGreaterThan(3 * p.rms(0.3, 0.15));
    expect(p.level(140, 0, 0.1)).toBeGreaterThan(0.03);
  });
});

describe('GDD-AUD-02 armour loop sound', () => {
  const p = probe(renderArmourLoop());
  const jumps = Array.from({ length: p.samples.length - 1 }, (_, i) => Math.abs(p.samples[i + 1] - p.samples[i]));
  it('is exactly 0.8 s long', () => {
    expect(p.samples.length).toBe(Math.floor(0.8 * SAMPLE_RATE));
  });
  it('is a steady hiss at its start, middle and end: noise around 4 kHz', () => {
    for (const from of [0, 0.35, 0.7]) expect(p.rms(from, 0.1), `from ${from}`).toBeGreaterThan(0.03);
    expect(crossingRate(p.samples, 0, 0.8)).toBeGreaterThan(5000);
    expect(p.level(4000, 0, 0.8) + p.level(3800, 0, 0.8) + p.level(4200, 0, 0.8)).toBeGreaterThan(p.level(500, 0, 0.8) + p.level(300, 0, 0.8) + p.level(700, 0, 0.8));
  });
  it('has no fade at its ends', () => {
    expect(p.rms(0.75, 0.05)).toBeGreaterThan(0.5 * p.rms(0.375, 0.05));
    expect(p.rms(0, 0.05)).toBeGreaterThan(0.5 * p.rms(0.375, 0.05));
  });
  it('leads from its last sample into its first as any two neighbours do', () => {
    const seam = Math.abs(p.samples[p.samples.length - 1] - p.samples[0]);
    // No bigger a jump than the biggest between neighbouring samples inside it, and, since a raw cut of noise is a jump of two unrelated samples, no bigger than the
    // jumps are typically (1.5 times their rms).
    expect(seam).toBeLessThanOrEqual(Math.max(...jumps));
    expect(seam).toBeLessThanOrEqual(1.5 * Math.sqrt(jumps.reduce((a, j) => a + j * j, 0) / jumps.length));
  });
  it('is deterministic', () => {
    expect(toWav(renderArmourLoop()).equals(toWav(p.samples))).toBe(true);
  });
  it('ships as Ogg and WAV, the WAV its render exactly, and no MP3, whose padded ends would tick on each turn', () => {
    const dir = fileURLToPath(new URL('../../assets/audio/sfx/', import.meta.url));
    expect(readFileSync(join(dir, 'armour.wav')).equals(toWav(renderArmourLoop()))).toBe(true);
    expect(existsSync(join(dir, 'armour.ogg'))).toBe(true);
    expect(existsSync(join(dir, 'armour.mp3'))).toBe(false);
  });
});

// L-123: every committed sound file as it plays, decoded, stays under full scale, so the browser never clips it (the crash's encoding came back 1.85 times its render, GDD-BOS-04).
// It needs ffmpeg, which `make-sfx.mjs` (the only maker of these files, and needing ffmpeg itself) also runs to refuse such a file; where ffmpeg is missing this test is skipped.
describe('GDD-AUD-02 shipped sound files', () => {
  const dir = fileURLToPath(new URL('../../assets/audio/sfx/', import.meta.url));
  const files = readdirSync(dir).filter((f) => /\.(ogg|mp3|wav)$/.test(f));
  it('allows full scale less a hair, never more', () => {
    expect(SHIPPED_PEAK).toBeLessThan(1);
    expect(SHIPPED_PEAK).toBeGreaterThan(0.95);
  });
  it.skipIf(!hasFfmpeg())('reads a decoded peak of either sign', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'peak-')), 'p.wav');
    writeFileSync(file, toWav(Float64Array.from([0, 0.25, -0.75, 0.5, 0])));
    expect(decodedPeak(file)).toBeCloseTo(0.75, 3);
  });
  it.skipIf(!hasFfmpeg())('every one decodes under full scale', () => {
    expect(files).toContain('crash.ogg');
    expect(files).toContain('crash.mp3');
    expect(files).toContain('rattle.ogg');
    expect(files).toContain('rattle.mp3');
    for (const f of files) expect(decodedPeak(join(dir, f)), f).toBeLessThanOrEqual(SHIPPED_PEAK);
  });
});

// GDD-BOS-04, GDD-AUD-02: La Catorce's hits' and defeat's sounds (phase D4b, the main session's readings, Proposed). Measured on the samples (L-011); the notes, the lengths and the
// peaks are the GDD's and the plan's, written out here. How loud a sound is to the ear: its loudest 50 ms window's rms, stepping 5 ms, after the K-weighting of loudness meters
// (ITU-R BS.1770: a high shelf of +4 dB from about 1.7 kHz and a high-pass at 38 Hz, worked out for this sample rate), so that a dense noise and a pure tone are compared as heard.
const biquad = (b0, b1, b2, a1, a2) => {
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  return (x) => {
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    [x2, x1, y2, y1] = [x1, x, y1, y];
    return y;
  };
};
const kWeight = (samples) => {
  const fs = SAMPLE_RATE;
  // The shelf.
  const A = 10 ** (3.999843853973347 / 40);
  let w0 = (2 * Math.PI * 1681.974450955533) / fs;
  let al = Math.sin(w0) / (2 * 0.7071752369554196);
  let c = Math.cos(w0);
  const r = 2 * Math.sqrt(A) * al;
  const s0 = A + 1 - (A - 1) * c + r;
  const shelf = biquad((A * (A + 1 + (A - 1) * c + r)) / s0, (-2 * A * (A - 1 + (A + 1) * c)) / s0, (A * (A + 1 + (A - 1) * c - r)) / s0, (2 * (A - 1 - (A + 1) * c)) / s0, (A + 1 - (A - 1) * c - r) / s0);
  // The high-pass.
  w0 = (2 * Math.PI * 38.13547087602444) / fs;
  al = Math.sin(w0) / (2 * 0.5003270373238773);
  c = Math.cos(w0);
  const h0 = 1 + al;
  const high = biquad((1 + c) / 2 / h0, -(1 + c) / h0, (1 + c) / 2 / h0, (-2 * c) / h0, (1 - al) / h0);
  return Float64Array.from(samples, (x) => high(shelf(x)));
};
const loudest = (samples) => {
  const p = probe(kWeight(samples));
  let best = 0;
  for (let from = 0; from + 0.05 <= samples.length / SAMPLE_RATE; from += 0.005) best = Math.max(best, p.rms(from, 0.05));
  return best;
};

describe('GDD-AUD-02 crash sound, as loud as the loudest of Poncho\'s own', () => {
  const p = probe(renderCrash());
  // Every render in the module (her cycle's, Poncho's, the boss's) and the ofrenda's, except the crash: every sound that can play in 3-4.
  const others = [...Object.entries(effects).filter(([name, f]) => /^render[A-Z]/.test(name) && typeof f === 'function' && name !== 'renderCrash').map(([name, f]) => [name, f]), ['renderOfrenda', renderOfrenda]];
  it('is as loud to the ear as the jump, the loudest of the rest, and louder than every other', () => {
    // Sanity on the list: it holds Poncho's, the boss's, her cycle's and the ofrenda's.
    const names = others.map(([name]) => name);
    for (const name of ['renderJump', 'renderBossDefeat', 'renderBrakeClang', 'renderArmourLoop', 'renderOfrenda', 'renderBell']) expect(names, name).toContain(name);
    expect(others.length).toBeGreaterThanOrEqual(25);
    const crash = loudest(p.samples);
    // Measured (K-weighted): the crash 0.530 and the jump 0.551, then the hilo 0.417. The jump is the loudest of the rest; the crash is within a twentieth of it and over every other
    // by a fifth.
    const rest = others.map(([name, f]) => [name, loudest(f())]).sort((a, b) => b[1] - a[1]);
    expect(rest[0][0]).toBe('renderJump');
    expect(crash).toBeGreaterThan(0.95 * rest[0][1]);
    for (const [name, level] of rest.slice(1)) expect(crash, name).toBeGreaterThan(1.2 * level);
  });
  it('is broadband: wood and iron, not a tone', () => {
    // A band is five neighbouring frequencies, a tenth of its centre apart, so that one bin of noise does not stand for it (as the purga's test measures).
    const band = (hz) => Math.hypot(...[0.9, 0.95, 1, 1.05, 1.1].map((k) => p.level(hz * k, 0, 0.2)));
    const top = Math.max(...[100, 150, 200, 300, 500, 800, 1200, 2000, 3000, 5000, 8000].map(band));
    expect(band(300)).toBeGreaterThan(0.1 * top);
    expect(band(3000)).toBeGreaterThan(0.1 * top);
  });
  it('has her whistle crack in its first moments: D5 early, not late', () => {
    expect(p.level(587.33, 0.02, 0.13)).toBeGreaterThan(p.level(587.33, 0.4, 0.15));
  });
});

describe('GDD-AUD-02 clang sound, short and dry, never the crash', () => {
  const p = probe(renderClang());
  it('dies at once: no tail', () => {
    expect(p.rms(0.15, 0.1)).toBeLessThan(0.1 * p.rms(0, 0.05));
  });
  it('is quieter than the crash', () => {
    expect(loudest(p.samples)).toBeLessThan(0.5 * loudest(renderCrash()));
  });
  it('rings low and flat: 330 Hz over a bright 3 kHz', () => {
    expect(p.level(330, 0, 0.1)).toBeGreaterThan(p.level(3000, 0, 0.1));
  });
});

describe('GDD-AUD-02 splinter sound, dull', () => {
  const p = probe(renderSplinter());
  it('is low, not bright: 400 Hz over 4 kHz', () => {
    expect(p.level(400, 0, 0.3)).toBeGreaterThan(p.level(4000, 0, 0.3));
  });
});

describe('GDD-AUD-02 whistle fall sound, falling an octave from A#5', () => {
  const p = probe(renderWhistleFall());
  // A#5 is 932.33 Hz and A#4 466.16 Hz over the 0.9 s of the sound, an octave's glide in equal steps of ratio: 932.33 * 0.5 ** (t / 0.9).
  const at = (t) => 932.33 * 0.5 ** (t / 0.9);
  it('starts on A#5 and ends near A#4', () => {
    expect(p.level(932.33, 0, 0.1)).toBeGreaterThan(p.level(466.16, 0, 0.1));
    // Over 0.8 to 0.9 s the glide is at 466.16 * 2 ** ((0.9 - 0.85) / 0.9), about 484.4 Hz.
    expect(at(0.85)).toBeCloseTo(466.16 * 2 ** (0.05 / 0.9), 1);
    expect(p.level(at(0.85), 0.8, 0.1)).toBeGreaterThan(p.level(932.33, 0.8, 0.1));
    expect(p.level(at(0.85), 0.8, 0.1)).toBeGreaterThan(p.level(at(0.85), 0, 0.1));
  });
  it('is between them in the middle: E5 at 0.45 s, above both ends', () => {
    expect(at(0.45)).toBeCloseTo(659.26, 1);
    const middle = p.level(at(0.45), 0.4, 0.1);
    expect(middle).toBeGreaterThan(p.level(932.33, 0.4, 0.1));
    expect(middle).toBeGreaterThan(p.level(466.16, 0.4, 0.1));
    // And it was not there at the start nor at the end.
    expect(middle).toBeGreaterThan(p.level(at(0.45), 0, 0.1));
    expect(middle).toBeGreaterThan(p.level(at(0.45), 0.8, 0.1));
  });
});

describe('GDD-AUD-02 sigh sound, a slow breath', () => {
  const p = probe(renderSigh());
  it('swells: its rms over 0.2 to 0.3 s is more than twice its first 30 ms', () => {
    expect(p.rms(0.2, 0.1)).toBeGreaterThan(2 * p.rms(0, 0.03));
  });
  it('is a breath of noise, not a tone, and darkens as it goes', () => {
    expect(crossingRate(p.samples, 0.05, 0.35)).toBeGreaterThan(crossingRate(p.samples, 0.6, 0.9));
    expect(crossingRate(p.samples, 0.05, 0.35)).toBeGreaterThan(1000);
  });
});

describe('GDD-AUD-02 bell sound, one stroke', () => {
  const p = probe(renderBell());
  it('rings C5: the fundamental over 300 and 800 Hz', () => {
    expect(p.level(523.25, 0.05, 0.15)).toBeGreaterThan(p.level(300, 0.05, 0.15));
    expect(p.level(523.25, 0.05, 0.15)).toBeGreaterThan(p.level(800, 0.05, 0.15));
  });
  it('is struck once and dies away: the first 0.1 s over three times the 0.75 s on', () => {
    expect(p.rms(0, 0.1)).toBeGreaterThan(3 * p.rms(0.75, 0.1));
  });
  it('rings its higher partials out first: the octave above the fundamental falls away faster than it', () => {
    const early = p.level(1046.5, 0.05, 0.1) / p.level(523.25, 0.05, 0.1);
    const late = p.level(1046.5, 0.5, 0.1) / p.level(523.25, 0.5, 0.1);
    expect(late).toBeLessThan(0.5 * early);
  });
});

describe('GDD-AUD-02 rattle sound, a chain of small iron clinks', () => {
  const p = probe(renderRattle());
  it('is bright iron: 3 kHz over 300 Hz', () => {
    // A band is five neighbouring frequencies, a tenth of its centre apart, so that one bin of noise does not stand for it (as the crash's test measures).
    const band = (hz) => Math.hypot(...[0.9, 0.95, 1, 1.05, 1.1].map((k) => p.level(hz * k, 0, 0.3)));
    expect(band(3000)).toBeGreaterThan(band(300));
  });
  // Its clinks in 5 ms windows over the first 0.3 s.
  const windows = Array.from({ length: 60 }, (_, k) => p.rms(k * 0.005, 0.005));
  it('is a run of clinks, not a hiss: separate onsets with gaps between them', () => {
    const onsets = windows.filter((w, k) => windows.slice(Math.max(0, k - 2), k + 3).every((o) => o <= w)).length;
    expect(onsets).toBeGreaterThanOrEqual(8);
    expect(Math.max(...windows)).toBeGreaterThan(3 * Math.min(...windows));
    // Each clink dies in a few windows, so many windows are quiet between them: measured 13 under a quarter of the loudest (none when every clink rings ten times longer).
    expect(windows.filter((w) => w < 0.25 * Math.max(...windows)).length).toBeGreaterThanOrEqual(6);
  });
  it('is never a regular row: no two neighbouring gaps between clinks the same', () => {
    // Onsets in 1 ms windows: a window over twice the mean of the three before it (and not within 4 ms of the last onset).
    const n = Math.floor(SAMPLE_RATE / 1000);
    const w = Array.from({ length: Math.floor(p.samples.length / n) }, (_, k) => p.rms((k * n) / SAMPLE_RATE, n / SAMPLE_RATE));
    const at = [];
    for (let k = 3; k < w.length; k++) {
      if (w[k] > 2 * ((w[k - 1] + w[k - 2] + w[k - 3]) / 3) && w[k] > 0.02 && (at.length === 0 || k - at.at(-1) > 4)) at.push(k);
    }
    // Measured: 13 onsets, gaps of 23 28 19 36 39 43 24 43 35 59 46 70 ms, neighbours at least 3 ms apart (a row at a fixed rate has them within 1 ms).
    const gaps = at.slice(1).map((k, i) => k - at[i]);
    expect(gaps.length).toBeGreaterThanOrEqual(10);
    for (let i = 1; i < gaps.length; i++) expect(Math.abs(gaps[i] - gaps[i - 1]), `gaps ${i - 1} and ${i}`).toBeGreaterThanOrEqual(2);
  });
  it('thins as the cart lands: 0.3 to 0.45 s under 0.05 to 0.2 s', () => {
    expect(p.rms(0.3, 0.15)).toBeLessThan(p.rms(0.05, 0.15));
    // Its clinks come less often, not only softer under the fade: the onsets (loudest within 2 windows either side) in 0.3 to 0.45 s are at most half those in 0.05 to 0.2 s.
    // Measured 2 against 5 (a constant rate gives 5 against 6).
    const all = Array.from({ length: 100 }, (_, k) => p.rms(k * 0.005, 0.005));
    const onsets = (from, to) => all.slice(from, to).filter((w, k) => all.slice(Math.max(0, from + k - 2), from + k + 3).every((o) => o <= w)).length;
    expect(onsets(60, 90)).toBeLessThanOrEqual(0.5 * onsets(10, 40));
  });
  it('is quieter than the crash and the clang, so it never covers a hit', () => {
    // Measured (K-weighted): the rattle 0.109 at its peak of 0.4 (0.122 at 0.45, which was over), the clang 0.190, the crash 0.530.
    expect(loudest(p.samples)).toBeLessThan(0.6 * loudest(renderClang()));
    expect(loudest(p.samples)).toBeLessThan(0.6 * loudest(renderCrash()));
  });
});

describe('GDD-AUD-02 La Catorce\'s hits\' and defeat\'s renders are pinned', () => {
  // The WAV bytes of each render (the sound's seeds and numbers, taken from this run), for the rules no statistic of a render shows: a burst that never restarts while one still sounds,
  // the sparse spikes' chance, a filter's state. A deliberate retune of a sound changes its hash here, and only here.
  const pinned = {
    renderCrash: ['3db4ee84874acf1e42bfd8b1510198323a0747a31a4488cf80174add7ec9882a', renderCrash],
    renderClang: ['f7b12b5da5404da3cc8f486eff4e95a8db7b083d1e5bf2de2c234a1333db597b', renderClang],
    renderSplinter: ['8f69644f1b351ca3b46ebf2fb4c00789f9532ee396f506786093f594fb61d19a', renderSplinter],
    renderWhistleFall: ['ab7f3db9cb32cf88ad25368d96fa42c43665b89f2fbfda12d27c2b9ded7801c5', renderWhistleFall],
    renderSigh: ['042bd9f740536b0ac7c67a4b672e52c0c790da1c05b15ab52f2ceab63140b7ce', renderSigh],
    renderBell: ['4d15681adf1468218318faee5a288f357e0c8980b15ae773d157331816e14dde', renderBell],
  };
  for (const [name, [hash, render]] of Object.entries(pinned)) {
    it(`${name} is pinned to its render`, () => {
      expect(createHash('sha256').update(toWav(render())).digest('hex')).toBe(hash);
    });
  }
});
