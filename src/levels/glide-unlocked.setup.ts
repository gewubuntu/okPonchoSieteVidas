// GDD-PRG-01: the level tests of Worlds 0 to 2 run a second time (`npm run test:glide`) with the glide on, as it is in every level once
// 2-4 is cleared. A test that may not run with it on is listed in GLIDE_OFF_TESTS with its reason; `glide-unlocked.test.ts` fails when a
// listed test is gone.
// They run a third time, with World 3's (`npm run test:cling`, `vitest.cling.config.ts`), with the wall cling on as well, as it is in
// every level once 3-4 is cleared (user, 2026-12-07: "Everywhere, accept skips (Recommended)", whose option read "their tests play with
// it off and on"). There a test of either list keeps its own abilities (its level's, or those the test sets itself); CLING_OFF_TESTS holds those the wall
// cling changes,
// and `cling-unlocked.test.ts` fails when one of them is gone (of a test named by a template in a loop, when its fixed text is gone: the
// values the loop makes are not compared).
import { expect, vi } from 'vitest';
import type * as Movement from '../sim/movement';
import type { Abilities } from '../sim/movement';

/** Full names (`describe > test`) of the tests that keep their own abilities: their level's, or those the test sets itself. */
export const GLIDE_OFF_TESTS: ReadonlyMap<string, string> = new Map([
  [
    'GDD-WLD-06 playing 0-1 > GDD-TEC-09 0-1 the bot run replays from its record, plain and with the glide',
    "records and replays the plain run and its glided twin itself; with the glide mocked on, the plain run is the twin and the header's abilities are not what the replay is given",
  ],
  [
    'GDD-WLD-07 playing 1-1 > GDD-WLD-07 1-1 in Taco, a claw from the right end of the 2-tile wall opens the piñata at column 75, and a hop onto it takes the chile',
    'holds jump 30 steps for a hop onto the piñata; with the glide he has not taken the chile by then',
  ],
  [
    'GDD-WLD-08 playing 1-2 > GDD-PWR-05 1-2 in Taco, a claw from the right end of the left pen wall opens the piñata at column 65, and a hop onto it takes the chile',
    'holds jump 30 steps for a hop onto the piñata; with the glide he has not taken the chile by then',
  ],
  [
    'GDD-WLD-08 playing 1-2 > GDD-PWR-04 1-2 with no abilities, a claw to the left from the veladora ledge opens the special piñata and a held jump to the left takes the Chile Fantasma',
    'holds jump to the left to take the pepper with no abilities; with the glide he floats past it and has not taken it',
  ],
  [
    'GDD-WLD-09 playing 1-3 > GDD-WLD-09 1-3 in Taco a claw from the right end of the 2-tile wall opens the piñata, and a hop onto it takes the chile',
    'holds jump 30 steps for a hop onto the piñata; with the glide he has not taken the chile by then',
  ],
  [
    'GDD-WLD-12 playing 2-1 > GDD-WLD-12 2-1 Ki: holding jump on the first awning climbs the ladder, and its column of hilos gives one hilo per beat',
    'holds jump through the falls between rebounds; the glide slows each fall, and fewer rebounds come in the steps it measures',
  ],
  [
    'GDD-WLD-12 playing 2-1 > GDD-PWR-05 GDD-WLD-10 2-1 Ki: a first tier rebound opens the piñata over the first awning and a jump does not, and the taco falls clear of the awning',
    'holds jump through the fall onto the awning; with the glide the piñata does not open in the steps it measures',
  ],
  [
    'GDD-WLD-12 playing 2-1 > GDD-WLD-12 2-1 Sho: holding jump and right from the floor, the stall row climbs tiers 1 2 and 3 and the ladder awning carries him onto the first rooftop',
    'holds jump and right through the falls; with the glide no tier rebound comes on the stall row',
  ],
  [
    'GDD-WLD-12 playing 2-1 > GDD-WLD-10 GDD-CMB-01 2-1 Sho: the rung, a tier 1 rebound onto the Paloma, held through the stomp, then tier 2 off the landing awning onto the third rooftop',
    'holds jump through the stomp and the falls; with the glide his first rebound is off another awning',
  ],
  [
    'GDD-WLD-12 playing 2-1 > GDD-WLD-12 GDD-ENM-03 2-1 Sho: over a whole round of the rung Paloma, the take-off rebound lands on it or beside it, and only a near miss is a hit',
    'holds jump through the fall onto the Paloma; with the glide the counts of landings on it, beside it and hits change',
  ],
  [
    'GDD-WLD-12 playing 2-1 > GDD-WLD-10 2-1 Ten: every running jump that reaches the pit awning crosses the pit held, which a 9-tile pit would not allow',
    'asserts which jumps fall into a wider pit a plain jump and rebound cannot cross; with the glide the jumps that cross change',
  ],
  [
    'GDD-WLD-12 playing 2-1 > GDD-ENM-03 GDD-CMB-01 2-1 Ten: from the crate, a jump onto the pit Paloma stomps it, and held through the stomp it is a stepping stone onto the pit awning',
    'holds jump through the stomp; with the glide he loses a life where the test expects none',
  ],
  [
    'GDD-WLD-12 playing 2-1 > GDD-LIFE-03 2-1 Ten: three held rebounds in place on the pit awning reach the veladora at the top of the third and not before, and its column gives one hilo per beat',
    'holds jump through the falls between rebounds; the glide slows each fall, and fewer rebounds come in the steps it measures',
  ],
  [
    'GDD-WLD-12 playing 2-1 > GDD-WLD-12 2-1 can be played from the start to the exit with all seven lives, every ofrenda and every Paloma clawed, in under 3000 steps',
    'plays the plain-jump route; its glided twin, GDD-PRG-01, plays the level with the glide (the plain route\'s step count is pinned)',
  ],
  [
    'GDD-WLD-12 playing 2-1 > GDD-WLD-04 2-1 the playthrough collects 44 hilos and the two in-place climbs the other 6',
    'counts the hilos of the plain-jump play-through; with the glide it misses more of them',
  ],
  [
    'GDD-WLD-13 playing 2-2: shō > GDD-WLD-11 2-2 on every floor pit the bot claws from the edge and the bridge front stays ahead of his centre',
    'a scripted route out of step with the glide: its jumps held through falls glide past their landings; the twin lets go in falls',
  ],
  [
    'GDD-WLD-13 playing 2-2: ketsu, rollos with awnings > GDD-WLD-13 2-2 the aisle: no jump from its bridge reaches the cordel, a held rebound off the first awning does',
    'holds jump through the fall onto the awning; with the glide the held rebound does not land him on the cordel',
  ],
  [
    'GDD-WLD-13 2-2 played through > GDD-WLD-13 2-2 the bot plays the main route from the start to the exit through every ofrenda, losing no life',
    'a scripted route out of step with the glide: its jumps held through falls glide past their landings; the twin lets go in falls',
  ],
  [
    'GDD-WLD-13 2-2 played through > GDD-WLD-13 2-2 on the way it unrolls every rollo, the fireball one by a fireball, and collects 49 hilos',
    'a scripted route out of step with the glide: its jumps held through falls glide past their landings; the twin lets go in falls',
  ],
  [
    'GDD-WLD-13 2-2 played through > GDD-WLD-13 2-2 the expert route takes the veladora off the main route and still reaches the exit, and between them every hilo is taken',
    'a scripted route out of step with the glide: its jumps held through falls glide past their landings; the twin lets go in falls',
  ],
  [
    'GDD-WLD-13 2-2 played through > GDD-WLD-13 2-2 after waiting 1, 2, 3 or 4 s at the start the bot still reaches the exit losing no life',
    'a scripted route out of step with the glide: its jumps held through falls glide past their landings; the twin lets go in falls',
  ],
  [
    'GDD-WLD-14 2-3 the torn chain over the chimneys (the Shō) > GDD-WLD-10 2-3 holding jump and right from the roof edge rebounds on T2, T3 and T4 at tiers 1, 2, 3, tears each, and lands on the roof',
    'holds jump through the falls between rebounds; the glide slows each fall, and fewer rebounds come in the steps it measures',
  ],
  [
    'GDD-WLD-14 2-3 the mixed chain: stripes to stop on, patches to bounce on (the Shō) > GDD-WLD-10 2-3 a jump from Wa that comes down on Tb is a tier 1 rebound that peaks 2.9 px under the tall chimney and costs a life',
    'holds jump through the fall onto Tb; with the glide he keeps the life the test expects him to lose',
  ],
  [
    'GDD-WLD-14 2-3 the mixed chain: stripes to stop on, patches to bounce on (the Shō) > GDD-WLD-10 2-3 hopping in place on Wa starts the chain: Wa tier 1, then Tb tier 2 over the tall chimney; let go past it, he settles on Wc',
    'holds jump through the falls between rebounds; the glide slows each fall, and fewer rebounds come in the steps it measures',
  ],
  [
    'GDD-WLD-14 2-3 the mixed chain: stripes to stop on, patches to bounce on (the Shō) > GDD-ENM-03 2-3 the Trompo on L never reaches Poncho waiting on Wc; going as it turns at the pit edge lands him behind it',
    'holds jump and right until he lands on L; with the glide the measured count of takeoffs that are hit changes',
  ],
  [
    'GDD-WLD-14 2-3 the exam (the Ketsu) > GDD-WLD-11 2-3 without R4, T5 one bounce never reaches the exit roof, wherever it is steered',
    'holds jump through the bounce off T5; with the glide he keeps the life the test expects him to lose',
  ],
  [
    'GDD-WLD-04 2-3 hilos > GDD-WLD-04 2-3 the playthrough takes 40 hilos: all but the Ki two columns and the top of Wa column (the ladder and the chain take them) and the Fuego pair',
    'counts the hilos of the plain-jump play-through; with the glide it misses more of them',
  ],
  [
    'GDD-WLD-14 playing 2-3 > GDD-WLD-14 2-3 the bot plays from the start through every ofrenda to the exit with all seven lives, in under 2700 steps',
    'plays the plain-jump route; its glided twin, GDD-PRG-01, plays the level with the glide (the plain route\'s step limit)',
  ],
  [
    'GDD-BOS-03 playing 2-4 > GDD-BOS-03 2-4 can be won from the spawn with all seven lives in under 1800 steps',
    'plays the plain-jump route; its glided twin, GDD-PRG-01, plays the level with the glide (the plain fight\'s hit steps are pinned)',
  ],
  [
    'GDD-WLD-12 playing 2-1 > GDD-TEC-09 2-1 the bot run replays from its record',
    'pins the plain-jump route\'s step count (2791), as its sibling does; with the glide the route clears on step 2893',
  ],
  [
    'GDD-WLD-13 2-2 played through > GDD-TEC-09 2-2 the bot run replays from its record',
    'a scripted route out of step with the glide: its jumps held through falls glide past their landings, and with the glide it does not clear in 4000 steps',
  ],
  [
    'GDD-WLD-14 playing 2-3 > GDD-TEC-09 2-3 the bot run replays from its record',
    'pins the plain-jump route\'s step count (2574), as its sibling\'s limit is; with the glide the route clears on step 2922',
  ],
  [
    'GDD-BOS-03 playing 2-4 > GDD-TEC-09 2-4 the bot run replays from its record, plain and with the glide',
    "records and replays the plain run and its glided twin itself; with the glide mocked on, the plain run is the twin and the header's abilities are not what the replay is given",
  ],
]);

/**
 * Full names of the tests the wall cling changes: in the cling run they keep their own abilities, as the tests of
 * GLIDE_OFF_TESTS do there. The glide run does not read this list.
 */
export const CLING_OFF_TESTS: ReadonlyMap<string, string> = new Map([
  [
    'GDD-WLD-07 playing 1-1 > GDD-TEC-09 1-1 the bot run replays from its record',
    'pins the route\'s step count (1421); with the wall cling the bot slides at a wall on the way and clears on step 1424',
  ],
  [
    'GDD-WLD-08 playing 1-2 > GDD-TEC-09 1-2 the bot run replays from its record',
    'pins the route\'s step count (1394); with the wall cling the bot slides at a wall on the way and clears on step 1396',
  ],
  [
    'GDD-WLD-08 playing 1-2 > GDD-LIFE-03 1-2 the veladora ledge is reached by the timed launch of the first spring and not by the plain one',
    'the timed press comes in the air beside the wall he holds right into; with the wall cling it is a kick off that wall, and the launch does not reach the veladora (Open Question 65)',
  ],
  [
    'GDD-WLD-12 playing 2-1 > GDD-WLD-12 2-1 Sho: the ladder awning and the rung landing awning are the only ways onto the first and third rooftops, and only a second tier reaches them',
    'holds right through the fall after a tier 1 rebound; with the wall cling he slides down the rooftop\'s wall and has not come down for the next rebound in the steps it measures',
  ],
  [
    'GDD-WLD-12 playing 2-1 > GDD-WLD-12 2-1 Ketsu: on the last stall a second tier peaks under the exit rooftop and a third lands on it',
    'holds right through the fall after a tier 2 rebound; with the wall cling he slides down the exit rooftop\'s wall and has not come down in the steps it measures',
  ],
  [
    'GDD-WLD-13 2-2 played through > GDD-PRG-01 2-2 with the glide unlocked the route still reaches the exit losing no life',
    'its limit is the glided route\'s (under 2700 steps); with the wall cling he slides at walls and kicks once on the way and clears on step 2838; the twin with both unlocked, beside it, has 3000',
  ],
  [
    'GDD-WLD-14 2-3 the torn chain over the chimneys (the Shō) > GDD-WLD-10 2-3 letting go after rebound 2 of the chain cuts the rise: he does not clear the next chimney and falls into the pit',
    'holds right into the chimney he does not clear; with the wall cling he slides down it and still has the life after the steps it measures',
  ],
  [
    'GDD-WLD-14 2-3 the torn chain over the chimneys (the Shō) > GDD-WLD-10 2-3 without the torn awnings a running jump from the edge meets the first chimney and falls',
    'holds right into the first chimney; with the wall cling he slides down it and still has the life after the steps it measures',
  ],
  [
    'GDD-WLD-16 3-1 Sho: real pits, the bat alone, the bat down in the chasm > GDD-WLD-16 3-1 no flight that crosses the second chasm touches its bat',
    'pins the count of the flights that cross, 1552; with the wall cling 1561 cross',
  ],
  [
    'GDD-WLD-16 3-1 played through > GDD-TEC-09 3-1 the bot run replays from its record',
    'pins the route bot\'s run of 2338 steps; with the wall cling the route bot loses a life (the test after it) and stops on step 2308',
  ],
  [
    'GDD-WLD-16 3-1 played through > GDD-WLD-16 3-1 the route bot holds the way the path runs, glides the chasms, lets go over the ledges and reaches the exit with seven lives and three ofrendas',
    'the route bot holds the way the path runs, into its walls; with the wall cling it slides down them on 133 steps and loses a life; the level\'s twin with the wall cling is the careful bot (GDD-PRG-01)',
  ],
  [
    'GDD-WLD-16 3-1 played through > GDD-WLD-04 3-1 the route bot takes the hilos of its path, and every hilo is taken by one of the named runs',
    'counts the hilos of the route bot\'s run, which loses a life with the wall cling (the test before it) and takes 42 of the path\'s 43',
  ],
  [
    'GDD-WLD-16 3-1 played through > GDD-WLD-16 3-1 the longest replay: from the pit of Ten he respawns at the second ofrenda and is back at the gallery edge in 531 steps (8.9 s)',
    'pins the replay\'s 531 steps; with the wall cling he slides at walls on the way and takes 572',
  ],
  [
    'GDD-WLD-17 level 3-2 Ki and Sho, measured > GDD-WLD-17 3-2 rail B: a hop in rides the ramp at 180 px/s with its hilos to the buffer at 43; a jump at every step of the ride, four ways',
    'pins where a jump from every step of the ride lands; with the wall cling some of them slide down a wall or kick off it and land elsewhere (in one way the take-offs 20 to 38 land back in the cart, not on the floor of row 13)',
  ],
  [
    'GDD-WLD-17 level 3-2 Sho: rail E, the hanging beam and the rib > GDD-WLD-15 3-2 rail E: the take-offs from which a jump clears the hanging beam and lands back in the cart, and which take the hilos at 93 and over the beam',
    'pins where a jump from every step of the ride lands; with the wall cling some of them slide down a wall or kick off it and land elsewhere (in one way the take-offs 18 to 21 land on the floor of row 13, not in the cart)',
  ],
  [
    'GDD-WLD-17 level 3-2 Ten: rail F, the jump to the ledge and staying in > GDD-WLD-15 3-2 rail F: a jump at every step from the trestle to the torn end and the coyote steps, four ways, right held and nothing held: the ledge, the cart, the ramp, the cutting, the spikes',
    'pins where a jump from every step of the ride lands; with the wall cling some of them slide down a wall or kick off it and land elsewhere (in one way the take-offs 139 to 149 land on the ramp, not in the cart)',
  ],
  [
    'GDD-WLD-17 level 3-2 Ketsu: the three carts > GDD-WLD-15 3-2 K1 to K2 and K2 to K3: the jump sweeps over every step and the coyote steps, four ways, right held and nothing held',
    'pins where a jump from every step of the ride lands; with the wall cling some of them slide down a wall or kick off it and land elsewhere (in one way the take-offs 12 to 15 land on the floor of row 11, not in K2)',
  ],
  [
    'GDD-WLD-17 level 3-2 Ketsu: K2\'s beam, K3 and the secret > GDD-WLD-15 3-2 K3: a jump at every step of its ride to the buffer, four ways, right held and nothing held: the ledge past its lip at 232',
    'pins where a jump from every step of the ride lands; with the wall cling some of them slide down a wall or kick off it and land elsewhere (in one way the take-offs 38 to 47 land on the ramp, not in K3)',
  ],
  [
    'GDD-WLD-18 level 3-3 Ketsu, measured > GDD-WLD-18 3-3 C4, R7 and the exit glide: a jump held and a plain one from the post to the end and through coyote time',
    'pins where the held jump from the rail\'s end reaches the exit after it meets the gable, 47.7 px over the bank; with the wall cling it is 47.9',
  ],
  [
    'GDD-BOS-04 3-4 moves > GDD-BOS-04 3-4 moves: the plain jump out lands on the perch from the last 12 steps of the ride (unhurt)',
    'pins where the plain jump out lands from each step of the ride; with the wall cling the jump of step 19 from the left cart lands 46 px from the wall\'s side, not 56',
  ],
  [
    'GDD-WLD-17 level 3-2 Ten on foot > GDD-WLD-17 3-2 Ten on foot: from the island past the gallery\'s enemies to the ofrenda at 181, at every 8th start time of their walks',
    'pins the outcomes at every 8th start time, 302 of them at the ofrenda; with the wall cling 300 are, and one more life is lost to an Alacrán and one more to an Armadillo',
  ],
  [
    'GDD-WLD-17 level 3-2 the whole level > GDD-WLD-17 3-2 the bots: one rides every cart, one never boards one, one stays in F, one stays in K3, a careful one; each at every 8th start time of the enemies',
    'pins each bot\'s outcomes at every 8th start time; with the wall cling the lives lost to the first Armadillo at columns 121 to 124 are 3, 5, 7 and 7, not 2, 6, 6 and 8',
  ],
  [
    'GDD-WLD-17 level 3-2 the whole level > GDD-LIFE-02 3-2 each respawn leads on: after a life lost at each place, he is back at the ofrenda before it with every cart at its start, and the rider goes on to the exit',
    'pins the steps from each respawn to the exit; with the wall cling those from rail D\'s end are 1345, not 1342',
  ],
  [
    'GDD-WLD-18 level 3-3 the bots, whole > GDD-WLD-18 3-3 the bots: the rider and the careful one, from the start at every 29th clock (step 29, 249 clocks)',
    'pins the longest of the waits it measures over every 29th clock, 817 steps; with the wall cling it is 808',
  ],
  [
    'GDD-WLD-18 level 3-3 the bots at the start clock 0 > GDD-WLD-18 3-3 the bots at the start clock 0: the rider and the careful one, step by step',
    'pins the steps of the two bots\' marks; with the wall cling they come later (R3\'s post on step 966, not 942)',
  ],
  [
    'GDD-WLD-18 level 3-3 the camera along the four bots runs > GDD-WLD-18 3-3 the camera along the four bots\' runs, from the start at every 97th clock (step 97, 75 clocks)',
    'pins the ranges of the camera\'s steps over every 97th clock; with the wall cling the bots\' steps move (the spring throw\'s steps to the look-up are 22 to 152, not 22 to 113)',
  ],
  [
    'GDD-WLD-18 level 3-3 the camera at the start clock 0 > GDD-WLD-18 3-3 the camera at the start clock 0, step by step',
    'pins the steps of the camera\'s moves; with the wall cling the runs under them are later (a look-up on step 1001, not 981)',
  ],
  [
    'GDD-WLD-18 level 3-3 the camera cuts at a respawn > GDD-WLD-18 3-3 the camera cuts at a respawn: his feet at 136, no lead, nothing panned between',
    'pins the steps of the loss, the cut and the respawn; with the wall cling the run before them is longer (a cut on step 2038, not 2026)',
  ],
  [
    'GDD-WLD-18 level 3-3 the first-time losses > GDD-WLD-18 3-3 the first-time losses: one life lost where the GDD names, the respawn and on to the exit, from the start at every 97th clock (step 97, 75 clocks)',
    'pins the range of each loss bot\'s steps over every 97th clock; with the wall cling the runs are longer (3657 to 4615 steps, not 3622 to 4603)',
  ],
  [
    'GDD-WLD-18 level 3-3 the power run > GDD-WLD-18 3-3 the power run: the taco, the chile, K2 burned and K3\'s hit taken by the power, from the start at every 97th clock',
    'pins the range of the power run\'s steps over every 97th clock; with the wall cling it is 2791 to 3931, not 2750 to 3878',
  ],
  [
    'GDD-WLD-18 level 3-3 the loss bots and the power run at the start clock 0 > GDD-WLD-18 3-3 the loss bots and the power run at the start clock 0, step by step',
    'pins the steps of the runs\' marks; with the wall cling they come later (3708 steps, not 3684)',
  ],
  [
    'GDD-WLD-18 level 3-3 the chile reach > GDD-WLD-18 3-3 the chile reach: from the second piñata\'s wall top, and not from P4\'s ground',
    'pins where its ground case stands to 0.1 px, x 2173.7; with the wall cling it is 2172.7 (its searches from P4\'s ground, single jumps with no second press, still take no chile)',
  ],
  [
    'GDD-WLD-18 level 3-3 the walker and the secret bot, whole > GDD-WLD-18 3-3 the walker and the secret bot, from the start at every 29th clock (step 29, 249 clocks)',
    'pins the range of the runs\' steps over every 29th clock; with the wall cling the longest is 4764, not 4735',
  ],
  [
    'GDD-WLD-18 level 3-3 the walker and the secret bot at the start clock 0 > GDD-WLD-18 3-3 the walker and the secret bot at the start clock 0, step by step',
    'pins positions to 0.1 px; with the wall cling two of them are 1 px less (1424.7 and 1670.7)',
  ],
]);

/** A test file of World 3, whose levels have the glide themselves. */
const WORLD_3 = /[\\/]level3-[^\\/]*$/;

/**
 * The abilities a step is given in the glide run, or with `clingRun` in the cling run, for the test `test` of the file `path`: a test
 * opted out keeps its own. The glide run adds the glide. The cling run adds the wall cling, and the glide in the files of Worlds 0 to
 * 2 only: a World 3 test that takes the glide away to show what it is for keeps it away.
 */
export function unlockedFor(abilities: Abilities | undefined, test: string, path: string, clingRun: boolean): Abilities | undefined {
  if (GLIDE_OFF_TESTS.has(test) || (clingRun && CLING_OFF_TESTS.has(test))) return abilities;
  if (!clingRun) return { ...abilities, glide: true };
  return WORLD_3.test(path) ? { ...abilities, wallCling: true } : { ...abilities, glide: true, wallCling: true };
}

const CLING_RUN = process.env['PONCHO_CLING_UNLOCKED'] === '1';

vi.mock('../sim/movement', async (importOriginal) => {
  const m = await importOriginal<typeof Movement>();
  const step: typeof m.step = (prev, input, world, abilities, runSpeed) => {
    const state = expect.getState();
    return m.step(prev, input, world, unlockedFor(abilities, state.currentTestName ?? '', state.testPath ?? '', CLING_RUN), runSpeed);
  };
  return { ...m, step };
});
