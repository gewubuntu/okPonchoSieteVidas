// World 5's water where it moves (GDD-WLD-24, GDD-ART-06): the arena's, from the bright surface down into the blue, and the net of light the waves throw.
import { P, Pix, hash } from './kit.mjs';
import { saltAt, toneAt } from './scene.mjs';

/** The water of the boss's arena, which rises and falls (GDD-BOS-06), from its surface down: the same tones as in every other level's picture. */
export function drawWater(wide, height) {
  const c = new Pix(wide, height);
  for (let y = 0; y < height; y++) for (let x = 0; x < wide; x++) { const [, tone, alpha] = toneAt(x, y, y); c.over(x, y, tone, alpha); }
  return c;
}

/** The salt under it, which comes up in phase 3: clear and dark, darker with every step down. */
export function drawSalt(wide, height) {
  const c = new Pix(wide, height);
  for (let y = 0; y < height; y++) for (let x = 0; x < wide; x++) c.over(x, y, P.night, saltAt(x, y, y));
  return c;
}

/** The net of light: bright threads where the waves gather it, see-through between, repeating both ways. */
export function drawNet(wide, tall, many = 16, seed = 1) {
  const c = new Pix(wide, tall);
  const knots = Array.from({ length: many }, (_, i) => [hash(i, seed) * wide, hash(i, seed + 1) * tall]);
  for (let y = 0; y < tall; y++) {
    for (let x = 0; x < wide; x++) {
      const bend = 2.5 * Math.sin((y / tall) * Math.PI * 4 + 1);
      const d = knots.map(([kx, ky]) => Math.hypot(((x + bend - kx + wide * 1.5) % wide) - wide / 2, 1.7 * (((y - ky + tall * 1.5) % tall) - tall / 2))).sort((a, b) => a - b);
      if (d[1] - d[0] < 1.3) c.set(x, y, P.foam);
    }
  }
  return c;
}
