// Encodes the generated sound effects into assets/audio/sfx/ as Ogg Vorbis and MP3 (browsers differ on which they play), a loop as Ogg Vorbis and WAV (`LOOPS`).
// Needs ffmpeg on the PATH. The encoded files are committed, so only run this after changing a sound, and name the files to encode
// (`node scripts/audio/make-sfx.mjs whistle brake-clang`): with none named it encodes them all, which rewrites every committed file.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  renderArmourLoop, renderBell, renderBossDefeat, renderBrake, renderBrakeClang, renderChuff, renderClaw, renderClang, renderCrash, renderCreak, renderFirebox, renderGrunt, renderHilo, renderHiss, renderIdle, renderJump,
  renderLand, renderLifeLost, renderMeow, renderPurga, renderRattle, renderSigh, renderSplinter, renderStomp, renderTick, renderWhistle, renderWhistleFall,
  renderBreach, renderCrust, renderStrawRing, renderStrawBreak, renderDiveSnap, renderSplash,
  renderDrip, renderFeelers, renderShell,
  renderCloud, renderPlunge, renderToll, renderRain, renderWhirl, renderEel,
  renderBellFall, renderHum, renderTunk, renderRingCracked, renderRingHoarse, renderRingPure, renderSip, renderPour, renderBoil,
  renderSillar, renderCroak, renderBubbles, renderQuiver, renderUpdraft,
  renderGrowl, renderRoar, renderClawsIn, renderRubble, renderPurr,
} from './effects.mjs';
import { decodedPeak, SHIPPED_PEAK } from './decoded.mjs';
import { renderOfrenda, toWav } from './ofrenda.mjs';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'audio', 'sfx');
mkdirSync(outDir, { recursive: true });
/** [file name, samples] */
const sounds = [
  ['ofrenda', renderOfrenda()],
  ['jump', renderJump()],
  ['land', renderLand()],
  ['claw', renderClaw()],
  ['stomp', renderStomp()],
  ['hilo', renderHilo()],
  ['life-lost', renderLifeLost()],
  ['meow', renderMeow()],
  ['tick', renderTick()],
  ['hiss', renderHiss()],
  ['grunt', renderGrunt()],
  ['boss-defeat', renderBossDefeat()],
  // GDD-BOS-04: La Catorce's cycle sounds; the armour's is a loop.
  ['whistle', renderWhistle()],
  ['purga', renderPurga()],
  ['chuff', renderChuff()],
  ['idle', renderIdle()],
  ['brake', renderBrake()],
  ['brake-clang', renderBrakeClang()],
  ['creak', renderCreak()],
  ['firebox', renderFirebox()],
  ['armour', renderArmourLoop()],
  // GDD-BOS-04: her hits' and her defeat's sounds.
  ['crash', renderCrash()],
  ['clang', renderClang()],
  ['splinter', renderSplinter()],
  ['whistle-fall', renderWhistleFall()],
  ['sigh', renderSigh()],
  ['bell', renderBell()],
  // GDD-BOS-04 phase H2: the hoist's chain rattle.
  ['rattle', renderRattle()],
  // GDD-MOV-10, GDD-WLD-24, GDD-WLD-25: the dive, the water and the crust.
  ['dive', renderDiveSnap()],
  ['splash', renderSplash()],
  ['breach', renderBreach()],
  ['crust', renderCrust()],
  // GDD-WLD-29: a popote rings and breaks.
  ['ring', renderStrawRing()],
  ['straws', renderStrawBreak()],
  // GDD-ENM-06: a drip, a Dama Blanca's warning and the knock on a Jicotea.
  ['drip', renderDrip()],
  ['feelers', renderFeelers()],
  ['shell', renderShell()],
  // GDD-WLD-24, GDD-WLD-30, GDD-ENM-06: the cloud, the tap in the salt, the bell and its rain, the Anguila's warning and strike.
  ['cloud', renderCloud()],
  ['plunge', renderPlunge()],
  ['toll', renderToll()],
  ['rain', renderRain()],
  ['whirl', renderWhirl()],
  ['eel', renderEel()],
  // GDD-WLD-31, GDD-ENM-05: a loose stone wakes, a Rana opens her eyes.
  ['sillar', renderSillar()],
  ['croak', renderCroak()],
  // GDD-ENM-05: a Pejelagarto rings the water, a Tejedora's thread quivers.
  ['bubbles', renderBubbles()],
  ['quiver', renderQuiver()],
  // GDD-WLD-20: rising air fills his poncho.
  ['updraft', renderUpdraft()],
  // GDD-BOS-05: Balam's growl, roar and claws, what he breaks, and his purr.
  ['growl', renderGrowl()],
  ['roar', renderRoar()],
  ['clawsIn', renderClawsIn()],
  ['rubble', renderRubble()],
  ['purr', renderPurr()],
  // GDD-BOS-06: La Ronca's fall, hum, tunk and true rings, her drinking, the pour and the boil.
  ['bellFall', renderBellFall()],
  ['hum', renderHum()],
  ['tunk', renderTunk()],
  ['ringCracked', renderRingCracked()],
  ['ringHoarse', renderRingHoarse()],
  ['ringPure', renderRingPure()],
  ['sip', renderSip()],
  ['pour', renderPour()],
  ['boil', renderBoil()],
];

/**
 * GDD-AUD-02: a loop ships as Ogg and WAV, not MP3: an MP3's encoder pads its start and end, which a browser that does not read its gapless header plays
 * as a tick on every turn of the loop; a WAV holds the samples exactly.
 */
const LOOPS = new Set(['armour']);

const wanted = process.argv.slice(2);
for (const name of wanted) {
  if (!sounds.some(([known]) => known === name)) {
    console.error(`no sound named ${name}`);
    process.exit(1);
  }
}

for (const [name, samples] of sounds) {
  if (wanted.length > 0 && !wanted.includes(name)) continue;
  const wav = toWav(samples);
  if (LOOPS.has(name)) {
    const file = join(outDir, `${name}.wav`);
    writeFileSync(file, wav);
    console.log(`wrote ${file}`);
  }
  for (const [ext, codec] of [['ogg', ['-c:a', 'libvorbis', '-q:a', '4']], ...(LOOPS.has(name) ? [] : [['mp3', ['-c:a', 'libmp3lame', '-q:a', '4']]])]) {
    const file = join(outDir, `${name}.${ext}`);
    const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'wav', '-i', 'pipe:0', ...codec, file], { input: wav });
    if (r.status !== 0) {
      console.error(`ffmpeg failed for ${file}: ${r.stderr?.toString() ?? r.error}`);
      process.exit(1);
    }
    // L-123: the file as it plays, not its render; an encoding that comes back over full scale would be clipped by the browser.
    const peak = decodedPeak(file);
    if (peak > SHIPPED_PEAK) {
      console.error(`${file} decodes to a peak of ${peak.toFixed(3)}, over ${SHIPPED_PEAK}: the browser would clip it. Lower the render's peak.`);
      process.exit(1);
    }
    console.log(`wrote ${file}`);
  }
}
