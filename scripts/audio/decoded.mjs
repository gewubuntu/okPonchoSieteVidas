// GDD-AUD-02 (L-123): what a shipped sound file plays, not what its render was. A lossy encoding (Vorbis, MP3) shifts the phases of what it keeps, and a dense
// noise near full scale comes back over it (the crash, GDD-BOS-04, came back 1.85 times its render): the browser then clips it. Needs ffmpeg on the PATH.
import { spawnSync } from 'node:child_process';

/** Whether ffmpeg runs here. */
export const hasFfmpeg = () => spawnSync('ffmpeg', ['-version']).status === 0;

/** The highest absolute sample of `file` decoded by ffmpeg to 32-bit float, mono, where 1 is full scale. */
export function decodedPeak(file) {
  const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-i', file, '-f', 'f32le', '-ac', '1', 'pipe:1'], { maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`ffmpeg could not decode ${file}: ${r.stderr?.toString() ?? r.error}`);
  const out = r.stdout;
  const samples = new Float32Array(out.buffer, out.byteOffset, Math.floor(out.length / 4));
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  return peak;
}

/** A shipped file's decoded peak may reach this and no further (full scale, less a hair for the next encoder's rounding). */
export const SHIPPED_PEAK = 0.99;
