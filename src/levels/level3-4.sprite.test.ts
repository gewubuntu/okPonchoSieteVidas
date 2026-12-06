import { describe, expect, it } from 'vitest';
import { CATORCE_ART } from '../config/tuning';
import { catorcePlate } from '../sim/catorce';
import { catorceFxLook, catorceTells, heldCart, stepCatorceFx, stepCatorceStops, stopsFresh, type CatorceFx, type CatorceStops } from '../ui/catorceFx';
import { catorcePose } from '../ui/catorcePose';
import { CATORCE_FX_FRAMES, CATORCE_FX_LOOKS, CATORCE_LOOKS } from '../ui/catorceLooks';
import { runBot } from './bots';
import { base, fightTasks } from './level3-4.drive';
import { LEVEL_3_4 } from './level3-4';

// GDD-BOS-04, L-059: the frames of assets/sprites/boss/la-catorce.png (scripts/art/catorce.test.mjs pins their reach: everything inside her
// 64 x 32 box but the slam's squash, half a px ahead of her front) and of assets/sprites/boss/catorce-plume.png, over the real
// fight: the floor-free bot's whole fight (`level3-4.bot.test.ts`, 1367 steps to the clear), every look her pose picks on the way. The room she
// has: the screen, x 0 to 480, the floor's top, y 224, and for the plume the gap between her box's top and home's underside (y 176). And her defeat's polish
// (GDD-BOS-04, the plan's readings, Proposed): the three looks of her headlamp's fade, her plate that tumbles to the floor and the column of steam, over the bot's
// defeat of her on step 1307 (the level is clear 60 steps after it, step 1367).
const DEF = LEVEL_3_4.catorce!;
const HOME_UNDERSIDE = 176;
const FLOOR = 224;

describe('GDD-BOS-04 3-4 her sprite', () => {
  it('GDD-BOS-04 3-4 her frame fits the room at every step of the fight', () => {
    const b = runBot(fightTasks(), base(), LEVEL_3_4, 4000);
    expect(b.end.phase).toBe('clear');
    expect(b.states).toHaveLength(1367);
    const looks = new Set<string>();
    for (const [i, r] of [base(), ...b.states].entries()) {
      const pose = catorcePose(DEF, r.catorce!);
      const at = `step ${i} ${pose.look}`;
      looks.add(pose.look);
      expect(CATORCE_LOOKS, at).toContain(pose.look);
      // Her drawn reach: her box, and up to 1 px ahead of her front in the slam's squash (half a px as drawn; she has turned by then, so ahead is into the room).
      const ahead = pose.look.startsWith('slam') ? 1 : 0;
      const x0 = pose.body.x0 - (pose.left ? ahead : 0);
      const x1 = pose.body.x1 + (pose.left ? 0 : ahead);
      expect([x0 >= 0, x1 <= 480, pose.body.y1 <= FLOOR], at).toEqual([true, true, true]);
      if (pose.plume) {
        expect([pose.plume.box.y0 >= HOME_UNDERSIDE, pose.plume.box.y1 <= pose.body.y0 + 4], `${at} plume`).toEqual([true, true]);
      }
    }
    // Every kind of look is posed over the fight: the sim reaches them all.
    const kinds = new Set([...looks].map((l) => l.replace(/\d.*$/, '')));
    expect(kinds).toEqual(new Set(['defeated', 'defeatedWhite', 'hurt', 'hurtWhite', 'rest', 'run', 'slam', 'slamRed', 'spin', 'spinRed', 'wreck', 'wreckCold', 'wreckOut', 'wreckEmber']));
    expect(looks.has('slamRed1')).toBe(true);
  });

  it('GDD-BOS-04 3-4 her headlamp fades through its looks and her plate stays in the room and rests on the floor before the clear screen', () => {
    // Over her real defeat (step 1307 to the clear on 1367): her looks in turn are the white, plain, then the three fade looks and the wreck, each from the age it starts (8, 16, 24,
    // 30), her frame in the room at every one; the plate, a 12 by 12 frame on its bottom middle (the turned drawing 6 across and 11.5 up), is inside the screen and above the floor, first
    // touches it at age 14 and rests there from 18.
    const b = runBot(fightTasks(), base(), LEVEL_3_4, 4000);
    const all = [base(), ...b.states];
    const seen: [string, number][] = [];
    for (const [i, r] of all.entries()) {
      const c = r.catorce!;
      if (c.mode !== 'defeated') continue;
      const pose = catorcePose(DEF, c);
      if (seen.at(-1)?.[0] !== pose.look) seen.push([pose.look, c.age]);
      expect([pose.body.x0 >= 0, pose.body.x1 <= 480, pose.body.y1 <= FLOOR], `step ${i} ${pose.look}`).toEqual([true, true, true]);
      const plate = catorcePlate(DEF, c)!;
      const at = `step ${i} age ${c.age} plate`;
      const [w, h] = [CATORCE_ART.plate.w, CATORCE_ART.plate.h];
      expect([plate.x - w / 2 >= 0, plate.x + w / 2 <= 480, plate.y <= FLOOR, plate.y - h >= 0], at).toEqual([true, true, true, true]);
      expect([plate.touched, plate.resting], at).toEqual([c.age >= 14, c.age >= 18]);
      // Resting on the floor before the clear screen (age 60): the last states.
      if (c.age >= 18) expect(plate.y, at).toBe(FLOOR);
    }
    expect(seen).toEqual([['defeatedWhite', 0], ['defeated', 4], ['wreckCold', 8], ['wreckOut', 16], ['wreckEmber', 24], ['wreck', 30]]);
    expect(all.at(-1)!.catorce!.age).toBe(60);
  });

  it('GDD-BOS-04 her effects stay on screen and few over the whole fight', () => {
    // The tells' particles and la purga, over the bot's whole fight (L-059): each look is one of the effects sheet's, its middle (dust, shoes, grit and la purga
    // by their bottoms, on the floor) is on the screen, there are never more than 27 at once, and every kind is seen, the hits' impact stars, planks, nails, coal rings and shards among them: the shoes and the motes (the bot reaches
    // phase 3, so the stops break) and the grit (phase 2's slams warn the home tiles). The peak was 24 before the shoes, motes and grit; measured over this fight it is 26 (3 puffs, 10 brake sparks, 1 dust, 2 shoes, 8 motes, 2 grit), the bound as far as needed; the hits' polish does not raise it:  a scoring cart's burst is at most 6 planks, 4 nails, 1 coal ring and 3 shards with the 2 smoke rings of her rest (16 at step 353). Her defeat's column of steam raises it to 27, measured over this fight, the bound as far as needed: 25 puffs of steam at once (on and off from her age 49 to 57, steps 1356 to 1364) and the 2 shoes, which lie until a life is lost, the burst's pieces and the rings long gone by then. The three scoring carts of the fight (steps 352, 877 and 1307) hold a star and burst; no cart of this fight breaks on her without scoring (the bot rides each one off from the left rail into her), so the halves are not seen here (the unit tests of `src/ui/catorceFx.test.ts` cover them), nor are they in the fight.
    const b = runBot(fightTasks(), base(), LEVEL_3_4, 4000);
    expect(b.states).toHaveLength(1367);
    const all = [base(), ...b.states];
    let fx: readonly CatorceFx[] = [];
    let stops: CatorceStops = stopsFresh;
    let most = 0;
    const kinds = new Set<string>();
    const held: number[] = [];
    for (const [i, r] of all.entries()) {
      if (i > 0) {
        if (heldCart(all[i - 1]!, r, LEVEL_3_4)) held.push(i);
        stops = stepCatorceStops(stops, r, DEF).stops;
        fx = stepCatorceFx(fx, all[i - 1]!, r, LEVEL_3_4, stops);
      }
      most = Math.max(most, fx.length);
      for (const p of fx) {
        const look = catorceFxLook(p);
        const at = `step ${i} ${p.kind} ${p.i} age ${p.age}`;
        kinds.add(p.kind);
        expect(CATORCE_FX_LOOKS, at).toContain(look.look);
        expect([look.y >= 0, look.y <= FLOOR], at).toEqual([true, true]);
        // The shed's walls stop them (`stepCatorceFx`): every middle inside x 0 to 480, phase 3's wall slams included.
        expect([look.x >= 0, look.x <= 480], at).toEqual([true, true]);
        // The steam's whole cell is between the walls too (the column stands over her middle stud, 31.75 px or more from the left wall).
        if (p.kind === 'steam') {
          const cell = CATORCE_FX_FRAMES[look.look];
          expect([look.x - cell.w / 2 >= 0, look.x + cell.w / 2 <= 480], at).toEqual([true, true]);
        }
      }
      const tells = catorceTells(DEF, r.catorce!);
      if (tells.purga) expect([tells.purga.box.x0 >= 0, tells.purga.box.x1 <= 480, tells.purga.box.y1], `step ${i} purga`).toEqual([true, true, FLOOR]);
    }
    expect(most, 'the most at once').toBeLessThanOrEqual(27);
    expect(kinds).toEqual(new Set(['ring', 'puff', 'brake', 'dust', 'shoe', 'mote', 'grit', 'impact', 'plank', 'nail', 'coal', 'shard', 'steam', 'sling']));  // the carts' hoist (GDD-BOS-04): the empty sling of rail 0's cart on its two returns (steps 509 and 1034)
    // The star is held on the three hits' steps and no other.
    expect(held).toEqual([352, 877, 1307]);
    // Her phase 3 breaks both wheel stops by the end of the fight, and they stay broken.
    expect(stops).toEqual([true, true]);
  });
});
