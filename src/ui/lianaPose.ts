// GDD-WLD-19: where a liana is drawn between two steps. The vine hangs from its anchor and is turned about it toward the grip; the grip is
// drawn at the straight blend of the two steps' grips, the blend Poncho's body is drawn at, so a hanging Poncho's top middle and the drawn
// grip's middle agree on every frame. Pure, no Phaser: the scene draws what this says.
import { gripAt, type Liana, type LianaState } from '../sim/liana';

/**
 * GDD-WLD-19, GDD-ART-05: the vine's depth, scenery over the decor plants (0.5) and under the tiles (1), so the anchor's tile hides the top a
 * turn pushes into it; the grip's, a touchable thing over the tiles and under Poncho (3), so his hat stays whole over it while he hangs. The
 * main session's, Proposed; the grip stays under him until his hanging frame decides it (user, 2026-12-13: "Wait for the frame").
 */
export const LIANA_VINE_DEPTH = 0.9;
export const LIANA_GRIP_DEPTH = 1.5;

/**
 * The grip's middle between the step before (`was`) and this one (`now`), `alpha` of the way (0 to 1), and the vine's rotation for Phaser
 * (clockwise on screen, y down): turning the downward vine by φ puts its end at (-L sin φ, L cos φ), so an end at (L sin a, L cos a) is φ = -a.
 */
export function lianaPose(def: Liana, was: LianaState, now: LianaState, alpha: number): { grip: { x: number; y: number }; rotation: number } {
  const from = gripAt(def, was);
  const to = gripAt(def, now);
  const grip = { x: from.x + (to.x - from.x) * alpha, y: from.y + (to.y - from.y) * alpha };
  return { grip, rotation: -Math.atan2(grip.x - def.x, grip.y - def.y) };
}
