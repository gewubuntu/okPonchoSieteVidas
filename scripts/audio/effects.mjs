// GDD-AUD-02: the other sound effects (jump, land, claw, stomp, hilo pickup, life lost, meow, tick, Don Zopilote's hiss, grunt and
// defeat, GDD-BOS-02, and La Catorce's cycle, her hits and her defeat, GDD-BOS-04), synthesised from code as
// placeholders until real audio exists (Open Question 9). Each is a mono Float64Array in -0.8 to 0.8 (La Catorce's quieter, by the peak
// each is given), under a second long, deterministic (noise is seeded) and fading to silence at the end, but for the armour's loop, which
// has no fade. `scripts/audio/make-sfx.mjs` encodes them.
import { SAMPLE_RATE } from './ofrenda.mjs';

export const JUMP = { duration: 0.15, from: 330, to: 880 };
export const LAND = { duration: 0.12, hz: 110, tau: 0.04, burst: 0.03 };
export const CLAW = { duration: 0.18, from: 1500, to: 5000, rise: 0.04 };
export const STOMP = { duration: 0.2, from: 520, to: 140, click: 0.01 };
/** G5. */
export const HILO = { duration: 0.3, hz: 783.99, tau: 0.12 };
/** Ten plucks, E5 down by a whole tone each. */
export const LIFE_LOST = { duration: 0.85, plucks: 10, spacing: 0.08, hz: 659.25, tau: 0.06 };
/** A short wooden tick for the level clear screen's lines (GDD-AUD-02, GDD-UI-02): a high sine that dies fast, and a click. */
export const TICK = { duration: 0.06, hz: 1800, tau: 0.01, click: 0.002 };
export const MEOW = { duration: 0.5, start: 450, peak: 700, peakAt: 0.15, end: 380, attack: 0.03 };
/** Don Zopilote's own sounds (GDD-AUD-02, GDD-BOS-02); a vulture only hisses and grunts. The hiss: noise band-passed at `hz` with a rasp (amplitude modulation at `rasp` Hz), a quick `attack`, decaying with `tau`. */
export const HISS = { duration: 0.4, hz: 3000, rasp: 35, attack: 0.02, tau: 0.12 };
/** The grunt: a sawtooth gliding `from` to `to` Hz with `noise` of low-passed noise, decaying with `tau`. */
export const GRUNT = { duration: 0.25, from: 95, to: 70, noise: 0.15, attack: 0.01, tau: 0.12 };
/** His defeat, a long deflating hiss: noise whose low-pass cutoff falls `from` to `to` Hz while it fades. */
export const BOSS_DEFEAT_SFX = { duration: 0.9, from: 4000, to: 300, attack: 0.01 };

/**
 * La Catorce's cycle sounds (GDD-BOS-04, the main session's readings, Proposed; the lengths are the GDD's). The whistle: two notes in turn, `first` (D5) to `switchAt`, then `second` (F#5), each
 * a sine with a second and a third partial (`partials`) and `breath` of band-passed noise, with an `attack`; the scene plays it faster for her later phases. La purga's wet hiss: noise
 * band-passed at `hz` with a bubbling amplitude (two wobbles, `wobble` Hz). The chuff: noise low-passed at `hz` with a thump at `thump` Hz, a fast `attack` and decay `tau`. The idle hiss:
 * the chuff in its first `chuff` seconds, then a soft high hiss at `hz` fading with `tau`, `hiss` as loud as the chuff. The brake's squeal: a tone `from` to `to` Hz with vibrato (`vibrato` of
 * the pitch at `rate` Hz) and noise. The same with the clang: the squeal to `squealEnd`, then from `clangAt` the iron clang, partials of `clang` times `hz` decaying with the taus in
 * `taus`. The creak: a sawtooth `from` to `to` Hz in stick-slip pulses (`pulses` a second), with grit, a short burst of noise now and then, one in about `grit` samples (`burst` samples long, `gritLevel` as loud as the sawtooth's `saw`). The firebox's bang: a noise burst
 * and inharmonic partials of `partials` times `hz`, decaying with `tau`. The armour: noise band-passed at `hz`, a loop of `duration` seconds whose last `fade` seconds are crossfaded
 * into its first; its `seed` is one for which a raw cut of the render would show as a jump the loop's test can see. Each `peak` is the level the sound is scaled to (the others' is 0.8).
 */
export const WHISTLE = { duration: 0.5, first: 587.33, second: 739.99, switchAt: 0.18, attack: 0.015, partials: [1, 0.3, 0.1], breath: 0.12, peak: 0.6 };
export const PURGA = { duration: 0.3, hz: 1500, attack: 0.015, tau: 0.25, wobble: [31, 53], peak: 0.35 };
export const CHUFF = { duration: 0.12, hz: 600, thump: 100, attack: 0.004, tau: 0.03, peak: 0.4 };
export const IDLE = { duration: 0.8, chuff: 0.12, hz: 3500, hiss: 0.6, tau: 0.3, peak: 0.35 };
export const BRAKE = { duration: 0.5, from: 2700, to: 2500, vibrato: 0.02, rate: 7, noise: 0.12, attack: 0.03, peak: 0.6 };
export const BRAKE_CLANG = { duration: 0.8, squealEnd: 0.32, clangAt: 0.3, hz: 220, clang: [1, 2.76, 5.4, 8.93], taus: [0.25, 0.18, 0.12, 0.07], peak: 0.6 };
export const CREAK = { duration: 0.7, from: 90, to: 70, pulses: 11, grit: 450, burst: 30, saw: 2, gritLevel: 8, peak: 0.5 };
export const FIREBOX = { duration: 0.45, hz: 140, partials: [1, 1.59, 2.14, 2.65], tau: 0.1, burst: 0.02, peak: 0.6 };
export const ARMOUR = { duration: 0.8, render: 0.85, fade: 0.05, hz: 4000, seed: 2333, peak: 0.3 };

/**
 * La Catorce's hits and her defeat (GDD-BOS-04, the main session's readings, Proposed; the lengths are the GDD's). The crash: wood crashing on iron with her whistle cracking, as loud to the ear
 * as the loudest of Poncho's own sounds: a thump at `thump` Hz and a burst of splintering noise (`wood`, `splinters` a second, in the first `woodTau` seconds), over an iron strike (partials of `iron` times `hz`, weighted by `ironAmps`, decaying with
 * `ironTaus`), and a blip of her whistle at `crack` Hz (D5) that breaks up into noise over `crackFor` seconds, all pushed through a saturation of `drive` so that it is dense, and scaled to `peak`: dense noise that its encoding
 * lifts by up to about 1.9 times (MP3), so 0.5 keeps the shipped files under full scale (0.954 measured) (user, 2026-12-05: "Clean, B (Recommended)"), as loud to the ear as Poncho's jump.
 * The clang: a flat strike, partials of `clang` times `hz`, a hard attack and a fast decay with `taus`, no noise. The splinter: sparse crackles (`rate` a second at first, falling with `rateTau`),
 * each a burst of `burst` samples of noise, low-passed at `hz` and decaying with `tau`: dull. The whistle's fall: her whistle's tone gliding an octave down, `from` (A#5, her phase 3 whistle's
 * high note) to `to` (A#4) in exponential steps over the sound, with a breath of `breath` growing to `breathEnd` and the tone fading over its last `fade` seconds. The sigh: noise band-passed from
 * `from` to `to` Hz with a slow `attack` and a decay `tau`. The bell: one stroke, partials of `partials` times `hz` (C5) with the amplitudes `amps`, each decaying with its own of `taus`.
 */
export const CRASH = { duration: 0.7, thump: 120, thumpTau: 0.07, wood: 9, woodTau: 0.09, splinters: 900, hz: 180, iron: [1, 2.76, 5.4, 8.93], ironAmps: [1, 0.3, 0.25, 0.15], ironTaus: [0.3, 0.2, 0.12, 0.07], crack: 587.33, crackFor: 0.25, drive: 0.5, peak: 0.5 };
export const CLANG = { duration: 0.25, hz: 330, clang: [1, 2.76, 5.4], amps: [1, 0.6, 0.35], taus: [0.06, 0.04, 0.025], peak: 0.55 };
export const SPLINTER = { duration: 0.45, rate: 700, rateTau: 0.14, burst: 150, hz: 1200, tau: 0.15, peak: 0.5 };
export const WHISTLE_FALL = { duration: 0.9, from: 932.33, to: 466.16, attack: 0.02, breath: 0.1, breathEnd: 0.6, fade: 0.3, peak: 0.55 };
export const SIGH = { duration: 0.95, from: 900, to: 400, attack: 0.25, tau: 0.3, peak: 0.4 };
export const BELL = { duration: 0.95, hz: 523.25, partials: [0.5, 1, 1.19, 1.5, 2, 2.5], amps: [0.6, 1, 0.5, 0.35, 0.3, 0.15], taus: [0.55, 0.5, 0.35, 0.28, 0.2, 0.12], peak: 0.6 };

/**
 * The hoist's chain rattle (GDD-BOS-04 phase H2, GDD-AUD-02; the main session's reading, Proposed; its length is the hoist's, 0.5 s): a chain paying out over a pulley, a run of small, bright iron
 * clinks close together under the lowering. Each clink is a ping at `lo` to `hi` Hz (its own pitch, with a partial of `ring` times that, `ringAmp` as loud) decaying with `tau`, with a click of noise
 * in its first `click` seconds; their amplitudes run `softest` to 1. They come `rate` a second at first, thinning to `rateEnd` by the end as the chain slows with the cart, each gap its own
 * (`jitter` of its length either way), never a regular row. Held, with a fast `attack`, and quieter than her crash and her clang by its `peak`.
 */
export const RATTLE = { duration: 0.5, rate: 45, rateEnd: 12, jitter: 0.6, lo: 2500, hi: 4500, ring: 2.76, ringAmp: 0.3, tau: 0.018, click: 0.001, softest: 0.6, attack: 0.005, fade: 0.15, peak: 0.4 };

const TAU = 2 * Math.PI;

/**
 * El Clavado and the cenote (GDD-MOV-10, GDD-WLD-24, GDD-WLD-25; the main session's, Proposed). The dive: cloth snapping shut, band-passed noise falling `from`
 * to `to` Hz. The splash: noise whose low-pass falls `from` to `to` Hz over a plunge of a sine `plunge` Hz falling to `plungeTo`, then `bubbles`, short rising
 * blips at those times. The breach, out of the water: the same turned round, noise opening `from` to `to` over a sine rising `rise` to `riseTo` Hz. The crust: a
 * low thump at `thump` Hz, a hard crack, then pebbles, about `rate` a second and fewer with `rateTau`.
 */
export const DIVE_SNAP = { duration: 0.14, from: 2600, to: 700, attack: 0.004, tau: 0.035, peak: 0.55 };
export const SPLASH = { duration: 0.55, from: 4200, to: 450, tau: 0.12, plunge: 190, plungeTo: 60, plungeTau: 0.09, bubbles: [0.2, 0.28, 0.35, 0.44], peak: 0.7 };
export const BREACH = { duration: 0.4, from: 500, to: 3600, attack: 0.02, tau: 0.12, rise: 180, riseTo: 520, peak: 0.6 };
export const CRUST = { duration: 0.6, thump: 85, thumpTau: 0.09, crackHz: 1800, crackTau: 0.02, rate: 420, rateTau: 0.16, peak: 0.75 };

/**
 * The popotes (GDD-WLD-29; the main session's, Proposed), hollow straws of stone. The ring: they hum against each other, four soft high tones that start one
 * after another at `at`, each shivering at `shiver` Hz. The break: `count` thin clinks between `lo` and `hi` Hz, close together at first, falling away over `spread`.
 */
export const STRAW_RING = { duration: 0.7, hz: [1318.5, 1568, 1975.5, 2349.3], at: [0, 0.05, 0.11, 0.18], tau: 0.22, shiver: 17, peak: 0.34 };
export const STRAW_BREAK = { duration: 0.5, count: 16, lo: 1900, hi: 5200, spread: 0.3, tau: 0.035, tick: 0.002, peak: 0.55 };

/**
 * 5-2's (GDD-ENM-06; the main session's, Proposed). The drip: a sine that jumps from `from` to `to` Hz, as a drop's bubble rings, and its echo at `echo` seconds,
 * `echoAmp` as loud. The feelers, a Dama's warning: `clicks`, hard dry ticks at those times, each a short ping at its own `hz`, higher every time, over a low
 * swell at `swell` Hz that grows to the end. The shell: a dive's knock on a Jicotea's back, two hollow tones of `knock` Hz, then her long low groan sliding `groan` to `groanTo` Hz.
 */
export const DRIP = { duration: 0.35, from: 900, to: 1900, rise: 0.03, tau: 0.045, echo: 0.13, echoAmp: 0.35, peak: 0.3 };
export const FEELERS = { duration: 0.5, clicks: [0, 0.09, 0.17, 0.24, 0.3], hz: [1100, 1240, 1400, 1580, 1780], tau: 0.018, swell: 92, peak: 0.5 };
export const SHELL = { duration: 0.7, knock: [210, 338], knockTau: 0.05, groan: 130, groanTo: 72, groanAt: 0.06, groanTau: 0.28, peak: 0.65 };

/**
 * 5-3's (GDD-WLD-24, GDD-WLD-30, GDD-ENM-06; the main session's, Proposed). The cloud: a soft breath, noise that opens from `from` to `to` Hz and closes again.
 * The plunge, a tap's dive in the salt: a dull thump sliding from `thump` to `thumpTo` Hz and `bubbles` after it. The toll, La Ronca far below: a bell of `hz`
 * under water, its tone swaying `sway` times a second. The rain: `count` clinks between `lo` and `hi` Hz that come thicker towards the end, over a hiss that
 * grows. The whirl, an Anguila's warning: water turning, a gurgle that climbs from `from` to `to` Hz and beats faster, from `beat` to `beatTo` a second. The eel, her strike: a snap and a wet rush up.
 */
export const CLOUD = { duration: 0.45, from: 500, to: 1500, swell: 0.12, tau: 0.13, peak: 0.4 };
export const PLUNGE = { duration: 0.35, thump: 170, thumpTo: 70, tau: 0.07, bubbles: [0.08, 0.14, 0.19, 0.25], peak: 0.55 };
export const TOLL = { duration: 0.95, hz: 146.8, partials: [0.5, 1, 1.19, 1.5, 2, 2.5], amps: [0.7, 1, 0.6, 0.35, 0.3, 0.1], taus: [0.6, 0.5, 0.4, 0.25, 0.18, 0.08], sway: 5, peak: 0.6 };
export const RAIN = { duration: 0.9, count: 34, lo: 1700, hi: 4800, tau: 0.03, hiss: 3000, peak: 0.5 };
export const WHIRL = { duration: 0.5, from: 160, to: 420, beat: 9, beatTo: 22, peak: 0.5 };
export const EEL = { duration: 0.3, snap: 0.004, from: 260, to: 900, tau: 0.08, peak: 0.65 };

/**
 * La Ronca's (GDD-BOS-06; the main session's, Proposed). Her fall: a boom sliding from `boom` to `boomTo` Hz, the water she throws up, and her bronze shivering at `hz` in it. Her lip's
 * hum: two tones `apart` Hz apart that beat, growing to the end. A tunk: a launch too slow, two dull knocks with no ring in them. Her three true rings, on D4: cracked (every partial split
 * `split` apart and a buzz over it), hoarse (a breath `breath` as loud as the bell) and pure (a clean bell). The sip: water sucked up in gulps, `gulp` a second, faster to `gulpTo`. The
 * pour: a rush that falls from `from` to `to` Hz, with glugs. The boil: bubbles thrown up all at once.
 */
export const BELL_FALL = { duration: 0.8, boom: 130, boomTo: 38, boomTau: 0.2, from: 3600, to: 300, waterTau: 0.18, hz: 146.8, peak: 0.75 };
export const HUM = { duration: 0.45, hz: 146.8, apart: 13, from: 0.25, peak: 0.55 };
export const TUNK = { duration: 0.2, hz: [196, 311], tau: 0.03, peak: 0.6 };
export const TRUE_RING = { duration: 0.95, hz: 293.7, partials: [0.5, 1, 1.19, 1.5, 2, 2.5, 3], amps: [0.6, 1, 0.5, 0.35, 0.4, 0.15, 0.1], taus: [0.7, 0.6, 0.45, 0.35, 0.3, 0.15, 0.1], split: 0.035, breath: 1.6, peak: 0.7 };
export const SIP = { duration: 0.9, from: 260, to: 620, gulp: 7, gulpTo: 13, peak: 0.45 };
export const POUR = { duration: 0.8, from: 2600, to: 700, glug: 9, peak: 0.5 };
export const BOIL = { duration: 0.4, count: 16, lo: 260, hi: 900, spread: 0.2, peak: 0.55 };

/**
 * 4-1's (GDD-WLD-31, GDD-ENM-05; the main session's, Proposed). The sillar, a loose stone waking: `knocks` dry stone knocks that come faster and louder over
 * its 0.5 s of warning (`warn`), each two tones between `lo` and `hi` Hz, then the stone goes, a low crunch at `crunch` Hz. The croak, a Rana opening her eyes:
 * two short chocks at the times `at`, each a burst of `pulses` pulses a second at `hz`, the second higher.
 */
export const SILLAR = { duration: 0.75, warn: 0.5, knocks: 9, lo: 340, hi: 620, tau: 0.026, crunch: 95, crunchTau: 0.06, peak: 0.6 };
export const CROAK = { duration: 0.3, at: [0, 0.13], hz: [880, 1120], pulses: 95, tau: 0.035, peak: 0.45 };

/**
 * 4-2's (GDD-ENM-05; the main session's, Proposed). The bubbles, a Pejelagarto under the surface: `count` bloops over its 0.5 s of rings, each a tone that slides up
 * from between `lo` and `hi` Hz, faster and higher to the end. The quiver, a Tejedora's thread: a plucked string at `hz`, shaken `shake` times a second, rising to `to` Hz.
 * The updraft, rising air filling the poncho (GDD-WLD-20): wind through a band that climbs from `from` to `to` Hz, and one flap of cloth at its start.
 */
export const BUBBLES = { duration: 0.5, count: 7, lo: 240, hi: 620, slide: 2600, tau: 0.03, peak: 0.5 };
export const UPDRAFT = { duration: 0.6, from: 380, to: 1500, q: 1.6, swell: 0.16, flap: 120, peak: 0.45 };
export const QUIVER = { duration: 0.5, hz: 330, to: 440, shake: 24, peak: 0.45 };

/**
 * Balam's (GDD-BOS-05; the main session's, Proposed), a big cat of stone. The growl, his telegraph: a low throat at `hz`, beating `beat` times a second, that swells
 * to its end. The roar: the same throat wide open, from `from` up to `to` Hz and down, with the stones it shakes. The claws going into a wall: a scrape down through
 * stone and a thud. The rubble: blocks landing one after another at `at`. The purr, when the curse is off him: soft strokes at `beat` a second, breathing in and out.
 */
export const GROWL = { duration: 0.55, hz: 62, beat: 27, mouth: 420, peak: 0.6 };
export const ROAR = { duration: 0.95, from: 90, to: 150, beat: 33, mouth: 760, peak: 0.8 };
export const CLAWS_IN = { duration: 0.35, scrape: 0.07, from: 3400, to: 900, thud: 78, peak: 0.75 };
export const RUBBLE = { duration: 0.95, at: [0, 0.09, 0.16, 0.25, 0.34, 0.46, 0.6], thump: 62, peak: 0.8 };
export const PURR = { duration: 0.96, hz: 48, beat: 24, breath: 0.48, peak: 0.5 };

/** Seeded white noise in -1 to 1, like ofrenda.mjs. */
function noiseSource(seed) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
}

/** Fades the last `seconds` to 0 and scales the peak to `level` (0.8 unless given). */
function finish(out, seconds, level = 0.8) {
  const fade = Math.floor(seconds * SAMPLE_RATE);
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  const peak = out.reduce((m, s) => Math.max(m, Math.abs(s)), 0);
  return out.map((s) => (s / peak) * level);
}

const buffer = (seconds) => new Float64Array(Math.floor(seconds * SAMPLE_RATE));

/** A short rising chirp: a sine with a little third harmonic sweeping up exponentially. */
export function renderJump() {
  const out = buffer(JUMP.duration);
  const ratio = JUMP.to / JUMP.from;
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    phase += (TAU * JUMP.from * ratio ** (t / JUMP.duration)) / SAMPLE_RATE;
    const envelope = Math.min(1, t / 0.005) * Math.exp(-t / 0.15);
    out[i] = envelope * (Math.sin(phase) + 0.3 * Math.sin(3 * phase));
  }
  return finish(out, 0.02);
}

/** A soft thump: a low sine that dies fast, and a short burst of low-passed noise. */
export function renderLand() {
  const out = buffer(LAND.duration);
  const noise = noiseSource(2024);
  let low = 0;
  const burst = Math.floor(LAND.burst * SAMPLE_RATE);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    out[i] = Math.exp(-t / LAND.tau) * Math.min(1, t / 0.002) * Math.sin(TAU * LAND.hz * t);
    if (i < burst) {
      low += 0.2 * (noise() - low);
      out[i] += 0.8 * low * (1 - i / burst);
    }
  }
  return finish(out, 0.02);
}

/** A swish: noise through a resonant band-pass whose centre sweeps up. */
export function renderClaw() {
  const out = buffer(CLAW.duration);
  const noise = noiseSource(7);
  const q = 1 / 6;
  let low = 0;
  let band = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const centre = CLAW.from + (CLAW.to - CLAW.from) * (t / CLAW.duration);
    const f = 2 * Math.sin((Math.PI * centre) / SAMPLE_RATE);
    const high = noise() - low - q * band;
    band += f * high;
    low += f * band;
    const envelope = t < CLAW.rise ? t / CLAW.rise : Math.exp(-(t - CLAW.rise) / 0.06);
    out[i] = envelope * band;
  }
  return finish(out, 0.03);
}

/** A springy thud: a sine sweeping down fast, with a click at the start. */
export function renderStomp() {
  const out = buffer(STOMP.duration);
  const noise = noiseSource(99);
  const ratio = STOMP.to / STOMP.from;
  const click = Math.floor(STOMP.click * SAMPLE_RATE);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    phase += (TAU * STOMP.from * ratio ** (t / STOMP.duration)) / SAMPLE_RATE;
    out[i] = Math.exp(-t / 0.12) * Math.min(1, t / 0.003) * Math.sin(phase);
    if (i < click) out[i] += 0.5 * noise() * (1 - i / click);
  }
  return finish(out, 0.03);
}

/** Adds one plucked note (decaying partials 1, 2 and 3) to `out`, starting at `start` seconds. */
function pluck(out, start, hz, tau) {
  const first = Math.floor(start * SAMPLE_RATE);
  for (let i = 0; first + i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const tail = Math.exp(-t / tau);
    if (tail < 1e-4) break;
    const attack = Math.min(1, t / 0.002);
    out[first + i] += attack * tail * (Math.sin(TAU * hz * t) + 0.5 * Math.sin(TAU * 2 * hz * t) + 0.25 * Math.sin(TAU * 3 * hz * t));
  }
}

/** A plucked thread at G5. The scene plays it faster for the higher notes of the hilo scale. */
export function renderHilo() {
  const out = buffer(HILO.duration);
  pluck(out, 0, HILO.hz, HILO.tau);
  return finish(out, 0.05);
}

/** An unravelling thread: a fast run of plucks falling in pitch, a whole tone each. */
export function renderLifeLost() {
  const out = buffer(LIFE_LOST.duration);
  for (let k = 0; k < LIFE_LOST.plucks; k++) pluck(out, k * LIFE_LOST.spacing, LIFE_LOST.hz * 2 ** (-k * 2 / 12), LIFE_LOST.tau);
  return finish(out, 0.06);
}

/** The pitch of the meow at `t` seconds: up to the peak, easing in, then down to the end, easing out. */
const meowPitch = (t) => {
  if (t < MEOW.peakAt) return MEOW.start + (MEOW.peak - MEOW.start) * (t / MEOW.peakAt) ** 2;
  const u = (t - MEOW.peakAt) / (MEOW.duration - MEOW.peakAt);
  return MEOW.end + (MEOW.peak - MEOW.end) * (1 - u) ** 2;
};

/** A short meow: a bright harmonic source gliding up and down, with a formant around 1200 Hz. */
export function renderMeow() {
  const out = buffer(MEOW.duration);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const hz = meowPitch(t);
    phase += (TAU * hz) / SAMPLE_RATE;
    let sample = 0;
    for (let n = 1; n <= 8; n++) sample += ((1 + 2 * Math.exp(-(((n * hz - 1200) / 400) ** 2))) / n) * Math.sin(n * phase);
    out[i] = Math.min(1, t / MEOW.attack) * (1 - t / MEOW.duration) * sample;
  }
  return finish(out, 0.01);
}

/** A short wooden tick: a fast-decaying sine around 1.8 kHz with a 2 ms noise click at the start. */
export function renderTick() {
  const out = buffer(TICK.duration);
  const noise = noiseSource(31);
  const click = Math.floor(TICK.click * SAMPLE_RATE);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    out[i] = Math.exp(-t / TICK.tau) * Math.min(1, t / 0.0005) * Math.sin(TAU * TICK.hz * t);
    if (i < click) out[i] += 0.6 * noise() * (1 - i / click);
  }
  return finish(out, 0.01);
}

/** A raspy hiss: noise through a resonant band-pass at 3 kHz, chopped at 35 Hz, with a quick attack and a decay. */
export function renderHiss() {
  const out = buffer(HISS.duration);
  const noise = noiseSource(404);
  const f = 2 * Math.sin((Math.PI * HISS.hz) / SAMPLE_RATE);
  const q = 1 / 4;
  let low = 0;
  let band = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const high = noise() - low - q * band;
    band += f * high;
    low += f * band;
    const envelope = t < HISS.attack ? t / HISS.attack : Math.exp(-(t - HISS.attack) / HISS.tau);
    const rasp = 0.55 + 0.45 * Math.sin(TAU * HISS.rasp * t);
    out[i] = envelope * rasp * band;
  }
  return finish(out, 0.05);
}

/** A low guttural grunt: a sawtooth gliding down from 95 to 70 Hz, softened by a low-pass, with a little low-passed noise. */
export function renderGrunt() {
  const out = buffer(GRUNT.duration);
  const noise = noiseSource(515);
  const ratio = GRUNT.to / GRUNT.from;
  let cycle = 0;
  let soft = 0;
  let hum = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    cycle = (cycle + (GRUNT.from * ratio ** (t / GRUNT.duration)) / SAMPLE_RATE) % 1;
    soft += 0.15 * (2 * cycle - 1 - soft);
    hum += 0.1 * (noise() - hum);
    out[i] = Math.min(1, t / GRUNT.attack) * Math.exp(-t / GRUNT.tau) * (soft + GRUNT.noise * hum);
  }
  return finish(out, 0.03);
}

/** A long deflating hiss: noise through two low-passes whose cutoff falls from 4 kHz to 300 Hz, fading out. */
export function renderBossDefeat() {
  const out = buffer(BOSS_DEFEAT_SFX.duration);
  const noise = noiseSource(626);
  const ratio = BOSS_DEFEAT_SFX.to / BOSS_DEFEAT_SFX.from;
  let a = 0;
  let b = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const cutoff = BOSS_DEFEAT_SFX.from * ratio ** (t / BOSS_DEFEAT_SFX.duration);
    const k = 1 - Math.exp((-TAU * cutoff) / SAMPLE_RATE);
    a += k * (noise() - a);
    b += k * (a - b);
    out[i] = Math.min(1, t / BOSS_DEFEAT_SFX.attack) * (1 - t / BOSS_DEFEAT_SFX.duration) * b;
  }
  return finish(out, 0.05);
}


/** A band-pass over noise: a resonant state-variable filter at `hz` (`q` low is wide), called once a sample with the noise, giving the band. */
function bandPass(hz, q) {
  const f = 2 * Math.sin((Math.PI * hz) / SAMPLE_RATE);
  let low = 0;
  let band = 0;
  return (x) => {
    const high = x - low - q * band;
    band += f * high;
    low += f * band;
    return band;
  };
}

/** A two-pole low-pass at `hz`, called once a sample. */
function lowPass(hz) {
  const k = 1 - Math.exp((-TAU * hz) / SAMPLE_RATE);
  let a = 0;
  let b = 0;
  return (x) => {
    a += k * (x - a);
    b += k * (a - b);
    return b;
  };
}

/** A whistle's tone at `phase`, the running phase of its fundamental, with its partials. */
const tone = (phase) => WHISTLE.partials.reduce((sum, amount, k) => sum + amount * Math.sin((k + 1) * phase), 0);

/** A steam whistle, two notes in turn, D5 then F#5, each with a short attack, a breath of noise and a gentle swell. The scene plays it faster for her later phases. */
export function renderWhistle() {
  const out = buffer(WHISTLE.duration);
  const noise = noiseSource(1414);
  const breath = [bandPass(WHISTLE.first, 1 / 8), bandPass(WHISTLE.second, 1 / 8)];
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const second = t >= WHISTLE.switchAt;
    const hz = second ? WHISTLE.second : WHISTLE.first;
    // The first note stops short of the second's start, the second dies away slowly.
    const into = second ? t - WHISTLE.switchAt : t;
    const gate = second ? 1 - 0.3 * (into / (WHISTLE.duration - WHISTLE.switchAt)) : Math.min(1, (WHISTLE.switchAt - t) / 0.01);
    const envelope = Math.min(1, into / WHISTLE.attack) * gate;
    phase += (TAU * hz) / SAMPLE_RATE;
    const n = noise();
    out[i] = envelope * (tone(phase) + WHISTLE.breath * 6 * breath[second ? 1 : 0](n));
  }
  return finish(out, 0.05, WHISTLE.peak);
}

/** La purga: a short wet hiss, noise band-passed near 1.5 kHz and chopped by two bubbling wobbles, fading. */
export function renderPurga() {
  const out = buffer(PURGA.duration);
  const noise = noiseSource(1515);
  const band = bandPass(PURGA.hz, 1 / 3);
  const [slow, quick] = PURGA.wobble;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const bubble = 0.5 + 0.3 * Math.sin(TAU * slow * t) + 0.2 * Math.sin(TAU * quick * t + 1);
    out[i] = Math.min(1, t / PURGA.attack) * Math.exp(-t / PURGA.tau) * bubble * band(noise());
  }
  return finish(out, 0.05, PURGA.peak);
}

/** The chuff body: low-passed noise with a low thump under it, a fast attack and a fast decay, over `seconds` of `out`'s start. */
function chuffInto(out, noise, filter, seconds, peak) {
  const n = Math.min(out.length, Math.floor(seconds * SAMPLE_RATE));
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    out[i] += peak * Math.min(1, t / CHUFF.attack) * Math.exp(-t / CHUFF.tau) * (4 * filter(noise()) + 0.6 * Math.sin(TAU * CHUFF.thump * t));
  }
}

/** A chuff of steam: a burst of noise low-passed at 600 Hz with a thump, quick to rise and to die. */
export function renderChuff() {
  const out = buffer(CHUFF.duration);
  chuffInto(out, noiseSource(1616), lowPass(CHUFF.hz), CHUFF.duration, 1);
  return finish(out, 0.02, CHUFF.peak);
}

/** A slow idle hiss with one chuff of the smoke ring: the chuff in its first 0.12 s, then a soft high hiss fading. */
export function renderIdle() {
  const out = buffer(IDLE.duration);
  const noise = noiseSource(1717);
  chuffInto(out, noise, lowPass(CHUFF.hz), IDLE.chuff, 1);
  const hiss = bandPass(IDLE.hz, 1 / 2);
  const from = Math.floor(IDLE.chuff * SAMPLE_RATE);
  for (let i = from; i < out.length; i++) {
    const t = (i - from) / SAMPLE_RATE;
    out[i] += IDLE.hiss * Math.min(1, t / 0.02) * Math.exp(-t / IDLE.tau) * hiss(noise());
  }
  return finish(out, 0.08, IDLE.peak);
}

/** The brake's squeal at `phase`, the running phase of its tone: the tone with a second partial, in a little band-passed noise (`hiss`). */
const squeal = (phase, hiss) => Math.sin(phase) + 0.3 * Math.sin(2 * phase) + BRAKE.noise * 6 * hiss;

/** A brake squeal: a tone near 2.6 kHz falling a little, with vibrato and noise, rising fast and dying at the end. */
export function renderBrake() {
  const out = buffer(BRAKE.duration);
  const noise = noiseSource(1818);
  const hiss = bandPass(2600, 1 / 6);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const hz = (BRAKE.from + (BRAKE.to - BRAKE.from) * (t / BRAKE.duration)) * (1 + BRAKE.vibrato * Math.sin(TAU * BRAKE.rate * t));
    phase += (TAU * hz) / SAMPLE_RATE;
    out[i] = Math.min(1, t / BRAKE.attack) * (1 - 0.3 * (t / BRAKE.duration)) * squeal(phase, hiss(noise()));
  }
  return finish(out, 0.08, BRAKE.peak);
}

/** The squeal ending in an iron clang: the brake's squeal, cut at 0.32 s, and from 0.3 s a struck iron, inharmonic partials of 220 Hz decaying, in a click of noise. */
export function renderBrakeClang() {
  const out = buffer(BRAKE_CLANG.duration);
  const noise = noiseSource(1919);
  const hiss = bandPass(2600, 1 / 6);
  const clack = lowPass(3000);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const hz = (BRAKE.from + (BRAKE.to - BRAKE.from) * (t / BRAKE.duration)) * (1 + BRAKE.vibrato * Math.sin(TAU * BRAKE.rate * t));
    phase += (TAU * hz) / SAMPLE_RATE;
    const cut = Math.max(0, Math.min(1, (BRAKE_CLANG.squealEnd - t) / 0.04));
    out[i] = 0.5 * Math.min(1, t / BRAKE.attack) * cut * squeal(phase, hiss(noise()));
    const since = t - BRAKE_CLANG.clangAt;
    if (since >= 0) {
      const strike = Math.min(1, since / 0.002);
      const struck = BRAKE_CLANG.clang.reduce((sum, ratio, k) => sum + Math.exp(-since / BRAKE_CLANG.taus[k]) * Math.sin(TAU * BRAKE_CLANG.hz * ratio * since) / (1 + 0.5 * k), 0);
      out[i] += strike * (1.5 * struck + 3 * Math.exp(-since / 0.01) * clack(noise()));
    }
  }
  return finish(out, 0.1, BRAKE_CLANG.peak);
}

/** A timber creak: a low sawtooth gliding 90 to 70 Hz in stick-slip pulses, softened, with sparse bursts of noise (the grit) pattering over it. */
export function renderCreak() {
  const out = buffer(CREAK.duration);
  const noise = noiseSource(2020);
  const chance = noiseSource(2121);
  const ratio = CREAK.to / CREAK.from;
  let cycle = 0;
  let soft = 0;
  let left = 0;
  let size = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    cycle = (cycle + (CREAK.from * ratio ** (t / CREAK.duration)) / SAMPLE_RATE) % 1;
    soft += 0.2 * (2 * cycle - 1 - soft);
    const stick = 0.45 + 0.55 * Math.abs(Math.sin(Math.PI * CREAK.pulses * t)) ** 3;
    out[i] = Math.min(1, t / 0.03) * stick * soft * CREAK.saw;
    // The grit: now and then a burst of noise, each of its own size, dying over its `burst` samples.
    const roll = (chance() + 1) / 2;
    if (left === 0 && roll < 1 / CREAK.grit) {
      left = CREAK.burst;
      size = 0.5 + roll * CREAK.grit * 0.5;
    }
    if (left > 0) out[i] += CREAK.gritLevel * size * (left / CREAK.burst) * noise() * Math.min(1, t / 0.03);
    if (left > 0) left--;
  }
  return finish(out, 0.08, CREAK.peak);
}

/** The firebox door's iron bang: a burst of noise and low inharmonic partials near 140 Hz, struck at once and dying fast. */
export function renderFirebox() {
  const out = buffer(FIREBOX.duration);
  const noise = noiseSource(2222);
  const clack = lowPass(2500);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const struck = FIREBOX.partials.reduce((sum, ratio, k) => sum + Math.sin(TAU * FIREBOX.hz * ratio * t) / (1 + 0.4 * k), 0);
    out[i] = Math.min(1, t / 0.002) * (Math.exp(-t / FIREBOX.tau) * struck + 3 * Math.exp(-t / FIREBOX.burst) * clack(noise()));
  }
  return finish(out, 0.05, FIREBOX.peak);
}

/**
 * The armour's steady hiss, a loop of 0.8 s with no fade at its ends: noise band-passed near 4 kHz, rendered 0.85 s and its last 0.05 s crossfaded (equal power) into its first, so
 * the last sample leads into the first as any two neighbours do.
 */
export function renderArmourLoop() {
  const length = Math.floor(ARMOUR.duration * SAMPLE_RATE);
  const tail = Math.floor(ARMOUR.fade * SAMPLE_RATE);
  const source = buffer(ARMOUR.render);
  const noise = noiseSource(ARMOUR.seed);
  const band = bandPass(ARMOUR.hz, 1 / 3);
  for (let i = 0; i < source.length; i++) source[i] = band(noise());
  const out = buffer(ARMOUR.duration);
  for (let i = 0; i < length; i++) {
    if (i >= tail) out[i] = source[i];
    else out[i] = source[length + i] * Math.cos((Math.PI / 2) * (i / tail)) + source[i] * Math.sin((Math.PI / 2) * (i / tail));
  }
  return finish(out, 0, ARMOUR.peak);
}

/** An iron strike at `t` seconds: partials of `ratios` times `hz`, each decaying with its `taus` and weighted by `amps` (1 each unless given), struck at once. */
const struck = (t, hz, ratios, taus, amps = ratios.map(() => 1)) => ratios.reduce((sum, ratio, k) => sum + amps[k] * Math.exp(-t / taus[k]) * Math.sin(TAU * hz * ratio * t), 0);

/**
 * The crash: wood crashing on iron with her whistle cracking. A thump and splintering noise (sparse spikes of noise, each its own size) over the iron's inharmonic strike, and a blip of
 * D5 that gives way to noise, saturated so it is dense (as loud to the ear as the loudest of Poncho's own sounds).
 */
export function renderCrash() {
  const out = buffer(CRASH.duration);
  const noise = noiseSource(2424);
  const chance = noiseSource(2525);
  const crackBreath = bandPass(CRASH.crack, 1 / 6);
  const splinter = lowPass(5000);
  let left = 0;
  let size = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const strike = Math.min(1, t / 0.0015);
    // Wood: noise through the first moments, and spikes of it, each a short burst of its own size.
    const roll = (chance() + 1) / 2;
    const chanceNow = (CRASH.splinters * Math.exp(-t / CRASH.woodTau)) / SAMPLE_RATE;
    if (left === 0 && roll < chanceNow) {
      left = 40;
      size = 2 + (6 * roll) / chanceNow;
    }
    const spikes = left > 0 ? size * (left-- / 40) * noise() : 0;
    const wood = CRASH.wood * Math.exp(-t / CRASH.woodTau) * (splinter(noise()) + 0.5 * noise()) + spikes;
    const thump = 1 * Math.exp(-t / CRASH.thumpTau) * Math.sin(TAU * CRASH.thump * t);
    const iron = 0.8 * struck(t, CRASH.hz, CRASH.iron, CRASH.ironTaus, CRASH.ironAmps);
    // Her whistle: a blip of D5 that is noise by the end of `crackFor`.
    const crack = t < CRASH.crackFor ? 0.5 * ((1 - t / CRASH.crackFor) ** 2 * Math.sin(TAU * CRASH.crack * t) + (t / CRASH.crackFor) * (1 - t / CRASH.crackFor) * 6 * crackBreath(noise())) : 0;
    out[i] = Math.tanh(CRASH.drive * strike * (wood + thump + iron + crack));
  }
  return finish(out, 0.1, CRASH.peak);
}

/** A flat clang: three inharmonic partials near 330 Hz struck hard and dying fast, with no noise. */
export function renderClang() {
  const out = buffer(CLANG.duration);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    out[i] = Math.min(1, t / 0.0005) * struck(t, CLANG.hz, CLANG.clang, CLANG.taus, CLANG.amps);
  }
  return finish(out, 0.03, CLANG.peak);
}

/** A dull splintering: sparse crackles, each a short burst of noise, through a low-pass near 1.2 kHz, thinning out and decaying. */
export function renderSplinter() {
  const out = buffer(SPLINTER.duration);
  const noise = noiseSource(2626);
  const chance = noiseSource(2727);
  const soft = lowPass(SPLINTER.hz);
  let left = 0;
  let size = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const roll = (chance() + 1) / 2;
    const chanceNow = (SPLINTER.rate * Math.exp(-t / SPLINTER.rateTau)) / SAMPLE_RATE;
    if (left === 0 && roll < chanceNow) {
      left = SPLINTER.burst;
      size = 0.4 + (0.6 * roll) / chanceNow;
    }
    const crackle = left > 0 ? size * (left-- / SPLINTER.burst) * noise() : 0;
    out[i] = Math.exp(-t / SPLINTER.tau) * soft(crackle);
  }
  return finish(out, 0.05, SPLINTER.peak);
}

/**
 * Her long falling whistle: the whistle's tone (a sine with its partials) gliding an octave down in exponential steps from A#5 to A#4 over the sound, in a breath of noise that grows as the
 * tone fades away at the end.
 */
export function renderWhistleFall() {
  const out = buffer(WHISTLE_FALL.duration);
  const noise = noiseSource(2828);
  const ratio = WHISTLE_FALL.to / WHISTLE_FALL.from;
  let phase = 0;
  let low = 0;
  let band = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const u = t / WHISTLE_FALL.duration;
    const hz = WHISTLE_FALL.from * ratio ** u;
    phase += (TAU * hz) / SAMPLE_RATE;
    // The breath: noise band-passed at the tone's pitch, louder as the sound goes on.
    const f = 2 * Math.sin((Math.PI * hz) / SAMPLE_RATE);
    const high = noise() - low - band / 8;
    band += f * high;
    low += f * band;
    const breath = (WHISTLE_FALL.breath + (WHISTLE_FALL.breathEnd - WHISTLE_FALL.breath) * u) * 6;
    const fading = Math.max(0, 1 - (WHISTLE_FALL.duration - t) / WHISTLE_FALL.fade);
    out[i] = Math.min(1, t / WHISTLE_FALL.attack) * ((1 - 0.7 * fading) * tone(phase) + breath * band);
  }
  return finish(out, 0.05, WHISTLE_FALL.peak);
}

/** A long breath of steam: noise band-passed from 900 Hz falling to 400 Hz, a slow attack that peaks near 0.25 s and a long decay. */
export function renderSigh() {
  const out = buffer(SIGH.duration);
  const noise = noiseSource(2929);
  const ratio = SIGH.to / SIGH.from;
  let low = 0;
  let band = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const f = 2 * Math.sin((Math.PI * SIGH.from * ratio ** (t / SIGH.duration)) / SAMPLE_RATE);
    const high = noise() - low - band / 3;
    band += f * high;
    low += f * band;
    out[i] = (t < SIGH.attack ? t / SIGH.attack : Math.exp(-(t - SIGH.attack) / SIGH.tau)) * band;
  }
  return finish(out, 0.1, SIGH.peak);
}

/** One bell stroke: partials of C5 and its relatives struck at once, the higher ones dying first. */
export function renderBell() {
  const out = buffer(BELL.duration);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    out[i] = Math.min(1, t / 0.001) * struck(t, BELL.hz, BELL.partials, BELL.taus, BELL.amps);
  }
  return finish(out, 0.12, BELL.peak);
}

/**
 * The chain's rattle: small iron clinks, each its own pitch and loudness (seeded), their gaps longer as the sound goes on, over a fast attack and a fade over the last 0.15 s.
 */
export function renderRattle() {
  const out = buffer(RATTLE.duration);
  const noise = noiseSource(3030);
  const draw = noiseSource(3131);
  const unit = () => (draw() + 1) / 2;
  let at = 0;
  while (at < RATTLE.duration) {
    const start = Math.floor(at * SAMPLE_RATE);
    const hz = RATTLE.lo + (RATTLE.hi - RATTLE.lo) * unit();
    const amp = RATTLE.softest + (1 - RATTLE.softest) * unit();
    const click = Math.floor(RATTLE.click * SAMPLE_RATE);
    for (let i = start; i < out.length; i++) {
      const t = (i - start) / SAMPLE_RATE;
      if (t > 8 * RATTLE.tau) break;
      const ping = Math.sin(TAU * hz * t) + RATTLE.ringAmp * Math.sin(TAU * hz * RATTLE.ring * t);
      out[i] += amp * Math.exp(-t / RATTLE.tau) * (ping + (i - start < click ? 2 * noise() * (1 - (i - start) / click) : 0));
    }
    const rate = RATTLE.rate + (RATTLE.rateEnd - RATTLE.rate) * (at / RATTLE.duration);
    at += (1 + RATTLE.jitter * (2 * unit() - 1)) / rate;
  }
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    out[i] *= Math.min(1, t / RATTLE.attack);
  }
  return finish(out, RATTLE.fade, RATTLE.peak);
}

/** El Clavado's start (GDD-MOV-10): cloth snapping shut. */
export function renderDiveSnap() {
  const out = buffer(DIVE_SNAP.duration);
  const noise = noiseSource(71);
  const q = 1 / 3;
  let low = 0;
  let band = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const f = 2 * Math.sin((Math.PI * DIVE_SNAP.from * (DIVE_SNAP.to / DIVE_SNAP.from) ** (t / DIVE_SNAP.duration)) / SAMPLE_RATE);
    const high = noise() - low - q * band;
    band += f * high;
    low += f * band;
    out[i] = Math.min(1, t / DIVE_SNAP.attack) * Math.exp(-Math.max(0, t - DIVE_SNAP.attack) / DIVE_SNAP.tau) * band;
  }
  return finish(out, 0.02, DIVE_SNAP.peak);
}

/** Noise through a two-pole low-pass whose cutoff glides `from` to `to` Hz over the sound. */
function glidingNoise(noise, from, to, duration) {
  let a = 0;
  let b = 0;
  return (t) => {
    const k = 1 - Math.exp((-TAU * from * (to / from) ** Math.min(1, t / duration)) / SAMPLE_RATE);
    a += k * (noise() - a);
    b += k * (a - b);
    return b;
  };
}

/** Into the water (GDD-WLD-24): the slap, the plunge and a few bubbles. */
export function renderSplash() {
  const out = buffer(SPLASH.duration);
  const water = glidingNoise(noiseSource(23), SPLASH.from, SPLASH.to, SPLASH.duration * 0.6);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    phase += (TAU * (SPLASH.plungeTo + (SPLASH.plunge - SPLASH.plungeTo) * Math.exp(-t / 0.08))) / SAMPLE_RATE;
    out[i] = Math.min(1, t / 0.003) * (2.2 * Math.exp(-t / SPLASH.tau) * water(t) + 0.55 * Math.exp(-t / SPLASH.plungeTau) * Math.sin(phase));
    SPLASH.bubbles.forEach((at, k) => {
      const since = t - at;
      if (since >= 0 && since < 0.06) out[i] += 0.16 * Math.sin(Math.PI * (since / 0.06)) * Math.sin(TAU * (380 + 70 * k + 4500 * since) * since);
    });
  }
  return finish(out, 0.05, SPLASH.peak);
}

/** Out of the water (GDD-WLD-24): a rush that opens up as he is thrown out. */
export function renderBreach() {
  const out = buffer(BREACH.duration);
  const water = glidingNoise(noiseSource(41), BREACH.from, BREACH.to, 0.16);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    phase += (TAU * (BREACH.rise + (BREACH.riseTo - BREACH.rise) * Math.min(1, t / 0.2))) / SAMPLE_RATE;
    const envelope = Math.min(1, t / BREACH.attack) * Math.exp(-Math.max(0, t - 0.05) / BREACH.tau);
    out[i] = envelope * (2 * water(t) + 0.3 * Math.sin(phase));
  }
  return finish(out, 0.05, BREACH.peak);
}

/** A popote rings as he comes near (GDD-WLD-29): high tones one after another, shivering. */
export function renderStrawRing() {
  const out = buffer(STRAW_RING.duration);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    out[i] = STRAW_RING.hz.reduce((sum, hz, k) => {
      const since = t - STRAW_RING.at[k];
      if (since <= 0) return sum;
      const shiver = 0.75 + 0.25 * Math.sin(TAU * STRAW_RING.shiver * since + k);
      return sum + Math.min(1, since / 0.004) * Math.exp(-since / STRAW_RING.tau) * shiver * (Math.sin(TAU * hz * since) + 0.25 * Math.sin(TAU * hz * 2.76 * since));
    }, 0);
  }
  return finish(out, 0.12, STRAW_RING.peak);
}

/** A popote breaks (GDD-WLD-29): thin clinks, many at once, then a few. */
export function renderStrawBreak() {
  const out = buffer(STRAW_BREAK.duration);
  const noise = noiseSource(53);
  const chance = () => (noise() + 1) / 2;
  const clinks = Array.from({ length: STRAW_BREAK.count }, (_, k) => ({ at: STRAW_BREAK.spread * (k / STRAW_BREAK.count) ** 1.8, hz: STRAW_BREAK.lo + (STRAW_BREAK.hi - STRAW_BREAK.lo) * chance(), amp: 0.45 + 0.55 * chance() }));
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const hiss = noise();
    out[i] = clinks.reduce((sum, c) => {
      const since = t - c.at;
      if (since < 0) return sum;
      const click = since < STRAW_BREAK.tick ? 0.6 * hiss : 0;
      return sum + c.amp * (click + Math.exp(-since / STRAW_BREAK.tau) * (Math.sin(TAU * c.hz * since) + 0.4 * Math.sin(TAU * c.hz * 1.51 * since)));
    }, 0);
  }
  return finish(out, 0.08, STRAW_BREAK.peak);
}

/** A drip from the roof meets the water (GDD-ENM-06): one high plink and its echo in the cave. */
export function renderDrip() {
  const out = buffer(DRIP.duration);
  const plink = (since) => {
    if (since <= 0) return 0;
    const up = Math.min(1, since / DRIP.rise);
    const phase = TAU * (DRIP.from * since + (DRIP.to - DRIP.from) * (up * since - (up * Math.min(since, DRIP.rise)) / 2));
    return Math.min(1, since / 0.002) * Math.exp(-since / DRIP.tau) * Math.sin(phase);
  };
  for (let i = 0; i < out.length; i++) out[i] = plink(i / SAMPLE_RATE) + DRIP.echoAmp * plink(i / SAMPLE_RATE - DRIP.echo);
  return finish(out, 0.05, DRIP.peak);
}

/** A Dama Blanca has heard something (GDD-ENM-06): her feelers click, faster and higher, over a swell. */
export function renderFeelers() {
  const out = buffer(FEELERS.duration);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const swell = 0.45 * Math.min(1, t / 0.35) * (Math.sin(TAU * FEELERS.swell * t) + 0.4 * Math.sin(TAU * FEELERS.swell * 2 * t));
    out[i] = FEELERS.clicks.reduce((sum, at, k) => {
      const since = t - at;
      return since < 0 ? sum : sum + Math.min(1, since / 0.001) * Math.exp(-since / FEELERS.tau) * (Math.sin(TAU * FEELERS.hz[k] * since) + 0.5 * Math.sin(TAU * FEELERS.hz[k] * 2.4 * since));
    }, swell);
  }
  return finish(out, 0.12, FEELERS.peak);
}

/** A dive lands on a Jicotea (GDD-ENM-06): a hollow knock on her shell and her groan on the way down. */
export function renderShell() {
  const out = buffer(SHELL.duration);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const knock = Math.min(1, t / 0.001) * Math.exp(-t / SHELL.knockTau) * SHELL.knock.reduce((sum, hz) => sum + Math.sin(TAU * hz * t), 0);
    phase += (TAU * (SHELL.groanTo + (SHELL.groan - SHELL.groanTo) * Math.exp(-t / 0.25))) / SAMPLE_RATE;
    const since = Math.max(0, t - SHELL.groanAt);
    const groan = Math.min(1, since / 0.05) * Math.exp(-since / SHELL.groanTau) * (Math.sin(phase) + 0.5 * Math.sin(2 * phase) + 0.3 * Math.sin(3 * phase));
    out[i] = 0.8 * knock + 0.6 * groan;
  }
  return finish(out, 0.1, SHELL.peak);
}

/** He goes through the cloud (GDD-WLD-24): a breath. */
export function renderCloud() {
  const out = buffer(CLOUD.duration);
  const noise = noiseSource(29);
  let low = 0;
  let lower = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const amp = t < CLOUD.swell ? (t / CLOUD.swell) ** 1.5 : Math.exp(-(t - CLOUD.swell) / CLOUD.tau);
    const k = 1 - Math.exp((-TAU * (CLOUD.from + (CLOUD.to - CLOUD.from) * amp)) / SAMPLE_RATE);
    low += k * (noise() - low);
    lower += k * (low - lower);
    out[i] = amp * lower;
  }
  return finish(out, 0.08, CLOUD.peak);
}

/** A tap's dive in the salt (GDD-WLD-24): a dull thump, and the bubbles it leaves. */
export function renderPlunge() {
  const out = buffer(PLUNGE.duration);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    phase += (TAU * (PLUNGE.thumpTo + (PLUNGE.thump - PLUNGE.thumpTo) * Math.exp(-t / 0.06))) / SAMPLE_RATE;
    const thump = Math.min(1, t / 0.004) * Math.exp(-t / PLUNGE.tau) * (Math.sin(phase) + 0.4 * Math.sin(2 * phase));
    out[i] = PLUNGE.bubbles.reduce((sum, at, k) => {
      const since = t - at;
      return since < 0 ? sum : sum + 0.4 * Math.min(1, since / 0.003) * Math.exp(-since / 0.02) * Math.sin(TAU * ((420 + 70 * k) * since + 3200 * since * since));
    }, thump);
  }
  return finish(out, 0.05, PLUNGE.peak);
}

/** La Ronca tolls far below (GDD-WLD-30): a low bell under water. */
export function renderToll() {
  const out = buffer(TOLL.duration);
  const dull = lowPass(1100);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const sway = 1 - 0.18 * (1 - Math.cos(TAU * TOLL.sway * t));
    out[i] = dull(Math.min(1, t / 0.006) * sway * struck(t, TOLL.hz, TOLL.partials, TOLL.taus, TOLL.amps));
  }
  return finish(out, 0.15, TOLL.peak);
}

/** The straws fall (GDD-WLD-30): clinks on the way down, thicker and thicker, over a hiss that grows until they are in the water. */
export function renderRain() {
  const out = buffer(RAIN.duration);
  const noise = noiseSource(71);
  const chance = () => (noise() + 1) / 2;
  const clinks = Array.from({ length: RAIN.count }, (_, k) => ({ at: 0.78 * RAIN.duration * (k / RAIN.count) ** 0.6, hz: RAIN.lo + (RAIN.hi - RAIN.lo) * chance(), amp: 0.3 + 0.7 * chance() }));
  const wash = bandPass(RAIN.hiss, 0.5);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const grown = Math.min(1, t / (0.7 * RAIN.duration)) ** 2 * Math.min(1, (RAIN.duration - t) / (0.25 * RAIN.duration));
    out[i] = clinks.reduce((sum, c) => {
      const since = t - c.at;
      return since < 0 || since > 0.25 ? sum : sum + c.amp * Math.min(1, since / 0.0005) * Math.exp(-since / RAIN.tau) * Math.sin(TAU * c.hz * since);
    }, 1.6 * grown * wash(noise()));
  }
  return finish(out, 0.1, RAIN.peak);
}

/** The mist whirls over an Anguila (GDD-ENM-06): water turning faster and faster. */
export function renderWhirl() {
  const out = buffer(WHIRL.duration);
  const noise = noiseSource(41);
  const wet = bandPass(700, 0.5);
  let phase = 0;
  let beat = 0;
  for (let i = 0; i < out.length; i++) {
    const done = i / out.length;
    phase += (TAU * (WHIRL.from + (WHIRL.to - WHIRL.from) * done)) / SAMPLE_RATE;
    beat += (TAU * (WHIRL.beat + (WHIRL.beatTo - WHIRL.beat) * done)) / SAMPLE_RATE;
    const turn = 0.55 + 0.45 * Math.sin(beat);
    out[i] = (0.4 + 0.6 * done) * Math.min(1, done / 0.05) * turn * (Math.sin(phase + 1.5 * Math.sin(beat)) + 0.5 * Math.sin(2 * phase) + 1.2 * wet(noise()));
  }
  return finish(out, 0.06, WHIRL.peak);
}

/** An Anguila strikes (GDD-ENM-06): a snap, and the rush of her going up. */
export function renderEel() {
  const out = buffer(EEL.duration);
  const noise = noiseSource(83);
  const rush = bandPass(1500, 0.6);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const hiss = noise();
    phase += (TAU * (EEL.from + (EEL.to - EEL.from) * Math.min(1, t / 0.07))) / SAMPLE_RATE;
    const snap = t < EEL.snap ? 0.9 * hiss : 0;
    out[i] = snap + Math.min(1, t / 0.002) * Math.exp(-t / EEL.tau) * (0.9 * Math.sin(phase) + 0.35 * Math.sin(3 * phase)) + 1.4 * Math.exp(-t / 0.06) * rush(hiss);
  }
  return finish(out, 0.05, EEL.peak);
}

/** A loose stone wakes and goes (GDD-WLD-31): stone knocking on stone, faster and faster, then a crunch. */
export function renderSillar() {
  const out = buffer(SILLAR.duration);
  const noise = noiseSource(61);
  const chance = () => (noise() + 1) / 2;
  const knocks = Array.from({ length: SILLAR.knocks }, (_, k) => ({ at: SILLAR.warn * Math.sqrt(k / SILLAR.knocks), hz: SILLAR.lo + (SILLAR.hi - SILLAR.lo) * chance(), amp: 0.6 + (0.4 * k) / SILLAR.knocks }));
  const grit = bandPass(1400, 0.7);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const rough = grit(noise());
    const gone = t - SILLAR.warn;
    const crunch = gone < 0 ? 0 : Math.min(1, gone / 0.003) * Math.exp(-gone / SILLAR.crunchTau) * (0.9 * Math.sin(TAU * SILLAR.crunch * gone) + 1.3 * rough);
    out[i] = knocks.reduce((sum, c) => {
      const since = t - c.at;
      return since < 0 || since > 0.12 ? sum : sum + c.amp * Math.exp(-since / SILLAR.tau) * (Math.sin(TAU * c.hz * since) + 0.5 * Math.sin(TAU * c.hz * 2.63 * since) + (since < 0.003 ? rough : 0));
    }, crunch);
  }
  return finish(out, 0.08, SILLAR.peak);
}

/** A Rana opens her eyes (GDD-ENM-05): chock, chock. */
export function renderCroak() {
  const out = buffer(CROAK.duration);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    out[i] = CROAK.at.reduce((sum, at, k) => {
      const since = t - at;
      if (since < 0) return sum;
      const pulse = 0.5 + 0.5 * Math.cos(TAU * CROAK.pulses * since);
      return sum + Math.min(1, since / 0.002) * Math.exp(-since / CROAK.tau) * pulse * (Math.sin(TAU * CROAK.hz[k] * since) + 0.35 * Math.sin(TAU * 2.1 * CROAK.hz[k] * since));
    }, 0);
  }
  return finish(out, 0.05, CROAK.peak);
}

/** A Pejelagarto's rings (GDD-ENM-05): bloops that come faster and higher. */
export function renderBubbles() {
  const out = buffer(BUBBLES.duration);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    for (let k = 0; k < BUBBLES.count; k++) {
      const part = k / (BUBBLES.count - 1);
      const since = t - (BUBBLES.duration - 0.1) * part ** 0.7;
      if (since < 0) continue;
      const hz = BUBBLES.lo + (BUBBLES.hi - BUBBLES.lo) * part;
      out[i] += (0.6 + 0.4 * part) * Math.min(1, since / 0.003) * Math.exp(-since / BUBBLES.tau) * Math.sin(TAU * (hz + BUBBLES.slide * since) * since);
    }
  }
  return finish(out, 0.04, BUBBLES.peak);
}

/** Rising air takes his open poncho (GDD-WLD-20): a flap of cloth, and a rush of wind that climbs and lets go. */
export function renderUpdraft() {
  const out = buffer(UPDRAFT.duration);
  const noise = noiseSource(67);
  const bands = Array.from({ length: 6 }, (_, k) => bandPass(UPDRAFT.from * (UPDRAFT.to / UPDRAFT.from) ** (k / 5), UPDRAFT.q));
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const at = Math.min(5, (t / (UPDRAFT.duration * 0.75)) * 5);
    const n = noise();
    const wind = bands.reduce((sum, band, k) => sum + Math.max(0, 1 - Math.abs(k - at)) * band(n), 0);
    const envelope = Math.min(1, t / UPDRAFT.swell) * Math.min(1, (UPDRAFT.duration - t) / 0.3);
    out[i] = envelope * wind + 0.25 * Math.min(1, t / 0.004) * Math.exp(-t / 0.035) * Math.sin(TAU * UPDRAFT.flap * t);
  }
  return finish(out, 0.1, UPDRAFT.peak);
}

/** A Tejedora's thread quivers (GDD-ENM-05): a thin string, shaken and drawn tighter. */
export function renderQuiver() {
  const out = buffer(QUIVER.duration);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    phase += (TAU * (QUIVER.hz + ((QUIVER.to - QUIVER.hz) * t) / QUIVER.duration)) / SAMPLE_RATE;
    const pluck = (t * QUIVER.shake) % 1;
    out[i] = Math.min(1, t / 0.01) * (0.25 + 0.75 * Math.exp(-pluck * 4)) * (Math.sin(phase) + 0.5 * Math.sin(2 * phase) + 0.3 * Math.sin(3.01 * phase) + 0.15 * Math.sin(5 * phase));
  }
  return finish(out, 0.08, QUIVER.peak);
}

/** A crust breaks under a dive (GDD-WLD-25): a thump, a crack and falling pebbles. */
export function renderCrust() {
  const out = buffer(CRUST.duration);
  const noise = noiseSource(97);
  const crack = lowPass(CRUST.crackHz);
  const pebble = bandPass(1300, 0.4);
  let grain = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    if ((noise() + 1) / 2 < (CRUST.rate * Math.exp(-t / CRUST.rateTau)) / SAMPLE_RATE) grain = 1;
    grain *= 0.985;
    out[i] =
      0.9 * Math.exp(-t / CRUST.thumpTau) * Math.sin(TAU * CRUST.thump * t) +
      2.4 * Math.exp(-t / CRUST.crackTau) * crack(noise()) +
      0.8 * Math.exp(-t / 0.22) * pebble(grain * noise());
  }
  return finish(out, 0.05, CRUST.peak);
}

/** A big cat's throat (GDD-BOS-05): a buzz at `hz(t)` and breath, both beating `beat` times a second, through a mouth of `mouth` Hz. */
function throat(seed, hz, beat, mouth) {
  const noise = noiseSource(seed);
  const low = lowPass(mouth);
  const chest = bandPass(mouth * 0.45, 0.5);
  let phase = 0;
  return (t) => {
    phase += hz(t) / SAMPLE_RATE;
    const buzz = 2 * (phase % 1) - 1;
    const flutter = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(TAU * beat * t + 0.6 * Math.sin(TAU * 5 * t))) ** 2;
    const raw = flutter * (0.8 * buzz + 0.55 * noise());
    return low(raw) + 0.5 * chest(raw);
  };
}

/** Balam crouches (GDD-BOS-05): a growl that swells to its end. */
export function renderGrowl() {
  const out = buffer(GROWL.duration);
  const voice = throat(31, (t) => GROWL.hz * (1 + 0.25 * (t / GROWL.duration)), GROWL.beat, GROWL.mouth);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    out[i] = (0.35 + 0.65 * (t / GROWL.duration)) * Math.min(1, t / 0.04) * voice(t);
  }
  return finish(out, 0.08, GROWL.peak);
}

/** He roars in the middle of his hall (GDD-BOS-05). */
export function renderRoar() {
  const out = buffer(ROAR.duration);
  const arc = (t) => Math.sin(Math.PI * Math.min(1, t / ROAR.duration) ** 0.7);
  const voice = throat(43, (t) => ROAR.from + (ROAR.to - ROAR.from) * arc(t), ROAR.beat, ROAR.mouth);
  const stones = noiseSource(71);
  const hall = lowPass(140);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    out[i] = Math.min(1, t / 0.05) * (arc(t) ** 0.6 * voice(t) + 1.2 * arc(t) * hall(stones()));
  }
  return finish(out, 0.25, ROAR.peak);
}

/** His claws go in (GDD-BOS-05): three grooves torn down through stone, and the thud of him behind them. */
export function renderClawsIn() {
  const out = buffer(CLAWS_IN.duration);
  const grit = glidingNoise(noiseSource(59), CLAWS_IN.from, CLAWS_IN.to, CLAWS_IN.scrape);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const tear = t < CLAWS_IN.scrape ? 0.6 + 0.4 * Math.sin(TAU * 43 * t) : Math.exp(-(t - CLAWS_IN.scrape) / 0.03);
    const since = Math.max(0, t - 0.02);
    out[i] = Math.min(1, t / 0.002) * (1.5 * tear * grit(t) + 0.95 * Math.exp(-since / 0.07) * Math.sin(TAU * CLAWS_IN.thud * since * (1 + 0.5 * Math.exp(-since / 0.02))));
  }
  return finish(out, 0.05, CLAWS_IN.peak);
}

/** The pillars come down, or the floor breaks (GDD-BOS-05): blocks landing, each its own thump and crack. */
export function renderRubble() {
  const out = buffer(RUBBLE.duration);
  const noise = noiseSource(83);
  const crack = lowPass(1500);
  const dust = lowPass(500);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const n = noise();
    const [c, d] = [crack(n), dust(n)];
    out[i] = 0.5 * Math.min(1, t / 0.1) * Math.exp(-t / 0.5) * d;
    RUBBLE.at.forEach((at, k) => {
      const since = t - at;
      if (since < 0) return;
      const loud = 1 - 0.09 * k;
      out[i] += loud * (Math.exp(-since / 0.08) * Math.sin(TAU * (RUBBLE.thump + 9 * (k % 3)) * since) + 1.5 * Math.exp(-since / 0.018) * c);
    });
  }
  return finish(out, 0.2, RUBBLE.peak);
}

/** The curse is off him and he sits down again (GDD-BOS-05): a stone cat purrs, one breath in and one out. */
export function renderPurr() {
  const out = buffer(PURR.duration);
  const voice = throat(19, (t) => PURR.hz * (t < PURR.breath ? 1.08 : 1), PURR.beat, 300);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    out[i] = (0.35 + 0.65 * Math.abs(Math.sin((Math.PI * t) / PURR.breath))) * Math.min(1, t / 0.08) * voice(t);
  }
  return finish(out, 0.3, PURR.peak);
}

/** La Ronca comes down on the water (GDD-BOS-06): a boom, the water thrown up, and a shiver of bronze. */
export function renderBellFall() {
  const out = buffer(BELL_FALL.duration);
  const water = glidingNoise(noiseSource(53), BELL_FALL.from, BELL_FALL.to, BELL_FALL.duration * 0.6);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    phase += (TAU * (BELL_FALL.boomTo + (BELL_FALL.boom - BELL_FALL.boomTo) * Math.exp(-t / 0.09))) / SAMPLE_RATE;
    const shiver = 0.25 * struck(t, BELL_FALL.hz, TOLL.partials, TOLL.taus, TOLL.amps);
    out[i] = Math.min(1, t / 0.003) * (Math.exp(-t / BELL_FALL.boomTau) * Math.sin(phase) + 1.8 * Math.exp(-t / BELL_FALL.waterTau) * water(t) + shiver);
  }
  return finish(out, 0.1, BELL_FALL.peak);
}

/** Her lip trembles (GDD-BOS-06): a hum that beats and grows until she tolls. */
export function renderHum() {
  const out = buffer(HUM.duration);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const grown = HUM.from + (1 - HUM.from) * (t / HUM.duration) ** 1.5;
    const reed = (hz) => Math.sin(TAU * hz * t) + 0.5 * Math.sin(TAU * 2 * hz * t) + 0.3 * Math.sin(TAU * 3 * hz * t);
    out[i] = Math.min(1, t / 0.01) * grown * (reed(HUM.hz) + reed(HUM.hz + HUM.apart));
  }
  return finish(out, 0.04, HUM.peak);
}

/** He is in the clapper too slowly (GDD-BOS-06): it knocks and she does not ring. */
export function renderTunk() {
  const out = buffer(TUNK.duration);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    out[i] = Math.min(1, t / 0.001) * Math.exp(-t / TUNK.tau) * TUNK.hz.reduce((sum, hz) => sum + Math.sin(TAU * hz * t), 0);
  }
  return finish(out, 0.03, TUNK.peak);
}

/** A true ring of hers from `voice(t, i)` seconds in: a struck bell on D4 with what still ails her over it. */
function trueRing(voice) {
  const out = buffer(TRUE_RING.duration);
  for (let i = 0; i < out.length; i++) out[i] = voice(i / SAMPLE_RATE);
  return finish(out, 0.15, TRUE_RING.peak);
}

/** Her first true ring (GDD-BOS-06): cracked, each partial against itself a little sharp, with a buzz where the crack is. */
export function renderRingCracked() {
  const noise = noiseSource(61);
  const buzz = bandPass(2100, 0.5);
  return trueRing((t) => {
    const bell = struck(t, TRUE_RING.hz, TRUE_RING.partials, TRUE_RING.taus, TRUE_RING.amps) + 0.8 * struck(t, TRUE_RING.hz * (1 + TRUE_RING.split), TRUE_RING.partials, TRUE_RING.taus, TRUE_RING.amps);
    return Math.min(1, t / 0.001) * (bell + 1.5 * Math.exp(-t / 0.2) * Math.abs(Math.sin(TAU * 0.5 * TRUE_RING.hz * t)) * buzz(noise()));
  });
}

/** Her second (GDD-BOS-06): whole again and hoarse, half of it breath. */
export function renderRingHoarse() {
  const noise = noiseSource(67);
  const breath = bandPass(2 * TRUE_RING.hz, 0.35);
  return trueRing((t) => Math.min(1, t / 0.001) * (struck(t, TRUE_RING.hz, TRUE_RING.partials, TRUE_RING.taus, TRUE_RING.amps) + TRUE_RING.breath * Math.exp(-t / 0.35) * breath(noise())));
}

/** Her third and last, and each of the peal's (GDD-BOS-06): pure. */
export function renderRingPure() {
  return trueRing((t) => Math.min(1, t / 0.001) * (struck(t, TRUE_RING.hz, TRUE_RING.partials, TRUE_RING.taus, TRUE_RING.amps) + 0.25 * struck(t, TRUE_RING.hz * 4, [1], [0.5])));
}

/** She drinks (GDD-BOS-06): water sucked up in gulps. */
export function renderSip() {
  const out = buffer(SIP.duration);
  const noise = noiseSource(73);
  const wet = bandPass(900, 0.5);
  let phase = 0;
  let gulp = 0;
  for (let i = 0; i < out.length; i++) {
    const done = i / out.length;
    gulp += (TAU * (SIP.gulp + (SIP.gulpTo - SIP.gulp) * done)) / SAMPLE_RATE;
    const open = Math.max(0, Math.sin(gulp)) ** 0.7;
    phase += (TAU * (SIP.from + (SIP.to - SIP.from) * ((gulp / TAU) % 1))) / SAMPLE_RATE;
    out[i] = Math.min(1, done / 0.03) * (open * (Math.sin(phase) + 0.4 * Math.sin(2 * phase)) + (0.5 + 0.9 * open) * wet(noise()));
  }
  return finish(out, 0.08, SIP.peak);
}

/** He tips her over (GDD-BOS-06): all she drank pours out. */
export function renderPour() {
  const out = buffer(POUR.duration);
  const water = glidingNoise(noiseSource(79), POUR.from, POUR.to, POUR.duration);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const glug = (t * POUR.glug) % 1;
    phase += (TAU * (150 + 210 * glug)) / SAMPLE_RATE;
    out[i] = Math.min(1, t / 0.04) * (1 - 0.6 * (t / POUR.duration)) * (1.6 * water(t) + 0.5 * Math.sin(Math.PI * glug) * Math.sin(phase));
  }
  return finish(out, 0.2, POUR.peak);
}

/** The skin of the water is thrown up from wall to wall (GDD-BOS-06): bubbles bursting all at once. */
export function renderBoil() {
  const out = buffer(BOIL.duration);
  const noise = noiseSource(89);
  const chance = () => (noise() + 1) / 2;
  const bubbles = Array.from({ length: BOIL.count }, (_, k) => ({ at: BOIL.spread * (k / BOIL.count) ** 1.4, hz: BOIL.lo + (BOIL.hi - BOIL.lo) * chance(), amp: 0.5 + 0.5 * chance() }));
  const wash = bandPass(1800, 0.5);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    out[i] = bubbles.reduce((sum, b) => {
      const since = t - b.at;
      return since < 0 || since > 0.12 ? sum : sum + b.amp * Math.min(1, since / 0.002) * Math.exp(-since / 0.025) * Math.sin(TAU * (b.hz + 3500 * since) * since);
    }, 1.1 * Math.exp(-t / 0.12) * wash(noise()));
  }
  return finish(out, 0.06, BOIL.peak);
}
