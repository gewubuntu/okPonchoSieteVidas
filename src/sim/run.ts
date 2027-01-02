// GDD-LIFE-02 and GDD-LIFE-05: one play-through of a level, tying movement, lives and respawn together.
// Pure logic, no Phaser (GDD-TEC-02). After the last life the run shows the "Siete vidas gastadas" screen until a press
// of any button, then restarts the world. Poncho respawns at the latest ofrenda he has reached, or at the start of the level (GDD-LIFE-02, GDD-LIFE-03).
import { BOSS, CART, CATORCE, EXIT, FANTASMA, FIREBALL, FLIP, GAME_OVER, GLIDE, HIT, HITBOX, LIVES_MAX, OFRENDA, RESPAWN, RUN, TACO, TILE } from '../config/tuning';
import { bossBox, bossHarms, bossHittable, bossStart, broken, freshRocks, fruitBox, hitBoss, knock, phaseOf, ponchoBox, rockBox, stepBoss, stepFruit, stepRock, type Boss, type BossState, type Fruit, type RockState } from './boss';
import { catorceCleared, catorceStart, stepCatorce, type Catorce, type CatorceState } from './catorce';
import { estrellaCleared, estrellaStart, stepEstrella, type Estrella, type EstrellaState, type Tejocote } from './estrella';
import { balamCleared, balamStart, balamWorld, pinLianas, stepBalam, type Balam, type BalamState } from './balam';
import { landOnRonca, roncaCleared, roncaSpawn, roncaStart, roncaWorld, stepRonca, type Ronca, type RoncaState } from './ronca';
import { airNow, inCorriente, withCorrientes, type Corriente } from './corriente';
import { freshCrumbles, stepCrumbles, withCrumbles, type Crumble, type CrumbleState } from './crumble';
import { boxTouchesTile, clawBox, IDLE_CLAW, stepClaw, type ClawState } from './claw';
import { withFragiles, type Fragile } from './fragile';
import { isRolling, ringOff } from './armadillo';
import { cacomixtleRails, riderRails, stepCacomixtles } from './cacomixtle';
import { boxHitsEnemy, clawHitsEnemy, defeatable, enemyBox, freshEnemies, harmlessFromBelow, isStomp, overlaps, playDead, stepEnemy, stompBounce, stompPlaysDead, strike, touchedByPoncho, touchesEnemy, type Enemy, type EnemyState } from './enemy';
import { fireballBox, spawnFireball, stepFireball, type Fireball } from './fireball';
import { squareBlocked } from './item';
import { freshFlags, touchesDoor, touchesKey, withDoors, type Door, type Key } from './door';
import { releaseFrom, stepItem, touchesItem, type Item } from './item';
import { bumpedPinata, freshPinatas, withPinatas, type Pinata } from './pinata';
import { collideBlocks, moveBlocks, type MovingBlock } from './block';
import { anchorInCarts, boardCarts, breakCarts, carryOnCarts, freshCarts, fallingBox, keepCarry, landInCarts, returnCarts, rideOffCarts, rollCarts, runOver, type CartState, type Rail } from './cart';
import { dropLianas, startLianas } from './mono';
import { asHeld, catchLianas, hang, letGo, releaseLiana, tickLianas, type Liana, type LianaState } from './liana';
import { carry, landOnPlatforms, type MovingPlatform } from './platform';
import { awningTops, freshAwnings, landOnAwnings, type Awning, type AwningBounce } from './awning';
import { freshRollos, growRollos, stillPlatforms, stringTops, touchesBundle, unrollTouched, type Cordel, type Rollo, type RolloState } from './papel';
import { freshAnguilas, stepAnguilas, type Anguila, type AnguilaState } from './anguila';
import { freshDamas, stepDamas, type Dama, type DamaState, type Gotera } from './dama';
import { crackLajas, withLajas, withMuros, type Laja, type Muro } from './laja';
import { freshLluvias, lluviaHit, stepLluvias, type Lluvia } from './lluvia';
import { freshPopotes, stepPopotes, type Popote, type PopoteState } from './popote';
import { withPools, type Current, type Pool } from './water';
import { floorYAt, type Bottom } from './bottoms';
import type { Rio } from './rio';
import { bounce, withSprings, type Spring } from './spring';
import { freshJicoteas, landOnJicoteas, letGoOf, ride, stepJicotea, type Jicotea } from './jicotea';
import { touchesSpike, type Spike } from './hazards';
import { collectHilos, freshHilos, type Hilo } from './hilo';
import { eat, freshTacos, touchesTaco, type Power, type Taco } from './taco';
import { activateOfrenda, collectVeladora, isOutOfLives, loseLife, startWorld, type LivesState } from './lives';
import { endDive, spawn, step, type Abilities, type PlayerInput, type PlayerState } from './movement';
import type { SavedRun } from './save';
import type { TileGrid } from './tilemap';
import { touchesVeladora, veladoraId, type Veladora } from './veladora';

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** GDD-WLD-05: a checkpoint. `x` is the middle and `y` the floor it stands on, like Poncho's own position. */
export interface Ofrenda extends Point {
  readonly id: string;
}

/** GDD-WLD-28: scenery only: a drowned tree, a giant sloth's bones, a gomphothere's skull and tusks. */
export interface Hundido extends Pool {
  readonly kind: 'arbol' | 'perezoso' | 'colmillos';
}

export interface Level {
  readonly world: TileGrid;
  /** Where Poncho appears: the middle of a tile, standing on the floor. */
  readonly spawn: Point;
  /** In the order the player meets them, which is the order they count as checkpoints (GDD-LIFE-03). */
  readonly ofrendas: readonly Ofrenda[];
  /** GDD-WLD-05: spikes. */
  readonly spikes: readonly Spike[];
  /** GDD-WLD-05: crumbling tiles. */
  readonly crumbles: readonly Crumble[];
  /** GDD-WLD-05: springs. */
  readonly springs: readonly Spring[];
  /** GDD-WLD-05: moving platforms. */
  readonly platforms: readonly MovingPlatform[];
  /** GDD-WLD-05: moving blocks, solid on every side, which crush. Left out means none. */
  readonly blocks?: readonly MovingBlock[];
  /** GDD-WLD-04: hilo pickups. Left out means none. */
  readonly hilos?: readonly Hilo[];
  /** GDD-PWR-02: taco pickups. */
  readonly tacos: readonly Taco[];
  /** GDD-PWR-05: piñata blocks. */
  readonly pinatas: readonly Pinata[];
  /** GDD-WLD-05: doors and the keys that open them. */
  readonly doors: readonly Door[];
  readonly keys: readonly Key[];
  /** GDD-WLD-05: fragile walls, broken by the claw. */
  readonly fragiles: readonly Fragile[];
  /** GDD-ENM-02: where the enemies start. */
  readonly enemies: readonly Enemy[];
  /** GDD-LIFE-03: the veladora, a pickup that restores a life once. A level has room for one. Left out means none. */
  readonly veladora?: Veladora;
  /** GDD-TEC-04, GDD-WLD-03: where the level ends: the middle of a box standing on the floor. Reaching it ends the level. Left out means none (the sandbox, a test level). */
  readonly exit?: Point;
  /**
   * GDD-WLD-05: a crumbled tile is whole again 2.0 s after it went (World 3's ledges, user, 2026-11-10: "Come back after 2 s"). Left out,
   * it stays gone until a life is lost.
   */
  readonly crumblesReturn?: boolean;
  /** GDD-WLD-31: these are World 4's loose stones: his claws wake them too. Left out, only his weight does. */
  readonly crumblesByGrip?: boolean;
  /** GDD-WLD-03: the first column of each pit that only a wall kick into a glide crosses. The validator allows it more. Left out, none. */
  readonly kickGaps?: readonly number[];
  /** GDD-WLD-05, GDD-WLD-22: World 4's river, its water drawn and heard: the pit under it takes the life. Left out, none. */
  readonly rios?: readonly Rio[];
  /** GDD-WLD-21: Balam's old claw marks, scenery only: the tile of air before a wall, and the side of it the wall is on. Left out, none. */
  readonly garras?: readonly Spike[];
  /** GDD-MOV-07, GDD-PRG-01: the abilities unlocked here. Left out means none. */
  readonly abilities?: Abilities;
  /** GDD-BOS-01, GDD-BOS-02: the level's boss (a boss level, one screen, cleared by beating him). Left out means none. */
  readonly boss?: Boss;
  /** GDD-BOS-02: where the rocks of a boss arena rest: the middle of each and the y of its bottom. Left out means none. */
  readonly rocks?: readonly Point[];
  /** GDD-WLD-10: awnings. Left out means none. */
  readonly awnings?: readonly Awning[];
  /** GDD-WLD-11: cordeles, and rollos (cordeles still rolled up). Left out means none. */
  readonly cordeles?: readonly Cordel[];
  readonly rollos?: readonly Rollo[];
  /** GDD-BOS-03: La Estrella's arena (a boss level, one screen, cleared by beating her). Left out means none. */
  readonly estrella?: Estrella;
  /** GDD-BOS-04: La Catorce's arena (a boss level, one screen, cleared by beating her). Left out means none. */
  readonly catorce?: Catorce;
  /** GDD-BOS-06: La Ronca's arena (a boss level, one screen, cleared by ringing her). Left out means none. */
  readonly ronca?: Ronca;
  /** GDD-BOS-05: Balam's arena (a boss level, one screen, cleared by stomping him three times). Left out means none. */
  readonly balam?: Balam;
  /** GDD-WLD-15: the rails, each with its cart. Left out means none. */
  readonly rails?: readonly Rail[];
  /** GDD-WLD-19: the lianas. Left out means none. */
  readonly lianas?: readonly Liana[];
  /** GDD-WLD-20: corrientes, columns of rising air that lift an open poncho. Left out means none. */
  readonly corrientes?: readonly Corriente[];
  /** GDD-WLD-24: pools of water. Left out means none. */
  readonly pools?: readonly Pool[];
  /** GDD-WLD-24: currents, stretches of the pools' water that carry him across. Left out means none. */
  readonly currents?: readonly Current[];
  /** GDD-WLD-24: ojos de agua, columns of bubbles in the pools that lift a shut poncho. Left out means none. */
  readonly ojos?: readonly Pool[];
  /** GDD-WLD-24: salt water at the bottom of the pools; the top edge of each is the cloud. Left out means none. */
  readonly salts?: readonly Pool[];
  /** GDD-WLD-25: crusts, which only a dive breaks. Left out means none. */
  readonly lajas?: readonly Laja[];
  /** GDD-WLD-25: upright crusts, walls which only a Dama Blanca breaks. Left out means none. */
  readonly muros?: readonly Muro[];
  /** GDD-ENM-06: the Damas Blancas, fish that rush at a splash. Left out means none. */
  readonly damas?: readonly Dama[];
  /** GDD-ENM-06: drips from the roof, which a Dama hears as she hears him. Left out means none. */
  readonly goteras?: readonly Gotera[];
  /** GDD-WLD-29: popotes, thin stalactites that hurt at a touch and break. Left out means none. */
  readonly popotes?: readonly Popote[];
  /** GDD-ENM-06: the Jicoteas, turtles a dive drives down. Left out means none. */
  readonly jicoteas?: readonly Jicotea[];
  /** GDD-ENM-06: the Anguilas, eels in the cloud that strike where he stands still. Left out means none. */
  readonly anguilas?: readonly Anguila[];
  /** GDD-WLD-30: stretches of roof whose straws fall when the bell has tolled. Left out means none. */
  readonly lluvias?: readonly Lluvia[];
  /**
   * GDD-WLD-27: how a dark cave looks, scenery only: `raices`, solid tiles drawn as hanging roots; `luces`, where a beam of light falls from a
   * chink in the rock over it; `salas`, halls so dark that only a splash lights them for a moment. Rectangles of whole tiles, every bound
   * included. Left out means none.
   */
  readonly raices?: readonly Pool[];
  readonly luces?: readonly Pool[];
  readonly salas?: readonly Pool[];
  /** GDD-WLD-28: scenery only: what lies drowned or asleep in the cave, drawn behind him in its box of whole tiles, its foot on the box's bottom edge. */
  readonly hundidos?: readonly Hundido[];
  /** GDD-WLD-03: raised bottoms, spans of columns whose bottom row is above the level's last (only Poncho is lost there). Left out means none. */
  readonly bottoms?: readonly Bottom[];
  /**
   * GDD-WLD-17, GDD-WLD-16: rectangles of tiles (every bound included) where the rock back wall stands behind a gallery cut into a cliff,
   * drawn in each of their tiles that is not solid and holds no slope. Scenery only. Left out means none.
   */
  readonly backWalls?: readonly { readonly col0: number; readonly col1: number; readonly row0: number; readonly row1: number }[];
}

export interface RunState {
  readonly player: PlayerState;
  readonly lives: LivesState;
  /**
   * GDD-PRG-03, GDD-LIFE-05: the lives the run started with: those carried into the level, or seven (at a world's start, in the tutorial,
   * and again from the restart after the last life). The medal counts the lives lost in the level from it.
   */
  readonly livesIn: number;
  /**
   * 'gameover' is the "Siete vidas gastadas" screen after the last life (GDD-LIFE-05). 'clear' is the level clear screen after
   * the exit (GDD-WLD-03, GDD-UI-02), where nothing moves and only a pick on the results menu leaves it (the scene's business).
   */
  readonly phase: 'playing' | 'respawning' | 'gameover' | 'clear';
  /** Steps left before Poncho respawns while respawning; steps the screen has been up while in 'gameover' or 'clear'. */
  readonly wait: number;
  /** True during the flip that follows the screen: it cannot be skipped, since the button that ended the screen is still held. */
  readonly restarting: boolean;
  /** The buttons down on the last step, as `buttonsDown` bits; the screen after the last life counts only new presses. */
  readonly buttonsHeld: number;
  /** Steps of invulnerability left (GDD-LIFE-02, GDD-CMB-03). */
  readonly invulnerable: number;
  /** One state per `Level.crumbles` entry, in the same order (GDD-WLD-05). */
  readonly crumbles: readonly CrumbleState[];
  /** Steps the moving platforms and blocks have travelled since the level start or the last respawn (GDD-WLD-05). */
  readonly platformTick: number;
  /** GDD-PWR-01: the power-up state. A life lost always brings Poncho back in Base. */
  readonly power: Power;
  /**
   * One flag per `Level.hilos` entry: collected? It starts as `hilosSaved` (a hilo saved in an earlier run counts as collected from the
   * start, GDD-WLD-04, GDD-PRG-02) and is never reset: not by a lost life, nor by the restart after the last life (GDD-LIFE-02, GDD-LIFE-05).
   */
  readonly hilosTaken: readonly boolean[];
  /** One flag per `Level.hilos` entry: saved in an earlier run (GDD-PRG-02)? Drawn faded and never collected again; fixed for the run. */
  readonly hilosSaved: readonly boolean[];
  /** One flag per `Level.tacos` entry, in the same order: has it been picked up? They all come back on respawn. */
  readonly tacosTaken: readonly boolean[];
  /** One flag per `Level.pinatas` entry, in the same order: has it been opened? They all close again on respawn. */
  readonly pinatasOpen: readonly boolean[];
  /** GDD-PWR-02: tacos released from piñatas and still walking about. They are cleared on respawn. */
  readonly items: readonly Item[];
  /** Keys Poncho is carrying (GDD-WLD-05). One opens one door. */
  readonly keysHeld: number;
  /** One flag per `Level.keys` entry: has it been picked up? And one per `Level.doors` entry: is it open? Both reset on respawn. */
  readonly keysTaken: readonly boolean[];
  readonly doorsOpen: readonly boolean[];
  /** GDD-CMB-02: the claw swipe in progress, if any. */
  readonly claw: ClawState;
  /** One flag per `Level.fragiles` entry: has the claw broken it? They all come back on respawn. */
  readonly fragilesBroken: readonly boolean[];
  /** GDD-PWR-03: fireballs in flight, and whether the Fuego button was down on the last step (a fireball is spat on the press). */
  readonly fireballs: readonly Fireball[];
  readonly fuegoHeld: boolean;
  /** One state per `Level.enemies` entry, in the same order. They are all alive and at their start again after a respawn. */
  readonly enemies: readonly EnemyState[];
  /** Where Poncho respawns: the level start, or the latest ofrenda he has reached (GDD-LIFE-02). */
  readonly checkpoint: Point;
  /** Position in `Level.ofrendas` of the ofrenda that is the checkpoint, or -1 for the level start. Only moves forward. */
  readonly checkpointIndex: number;
  /** GDD-CMB-01: a stomp landed this step (one or more enemies), for its sound (GDD-AUD-02). */
  readonly stomped: boolean;
  /**
   * GDD-UI-02: the clear time in steps: those taken in play and in the respawn waits since the level start or the restart after the
   * last life. The clear screen and the Siete vidas gastadas screen count nothing; the pause and title screens run no step.
   */
  readonly clock: number;
  /** GDD-UI-02: a new press on the clear screen showed every line at once. */
  readonly revealAll: boolean;
  /** GDD-BOS-02: the boss, if the level has one. */
  readonly boss: BossState | null;
  /** GDD-BOS-02: his cactus fruit, falling or lying. */
  readonly fruit: readonly Fruit[];
  /** GDD-BOS-02: one state per `Level.rocks` entry, in the same order. */
  readonly rocks: readonly RockState[];
  /** GDD-WLD-10: one flag per `Level.awnings` entry: gone (a torn one after its bounce)? All back after a lost life. */
  readonly awningsGone: readonly boolean[];
  /** GDD-WLD-10: the latest rebound off an awning, for its sag and its sound (GDD-AUD-02). Null after a lost life. */
  readonly awningBounce: AwningBounce | null;
  /** GDD-WLD-11: one state per `Level.rollos` entry: rolled up or unrolling. All rolled up again after a lost life. */
  readonly rollos: readonly RolloState[];
  /** GDD-BOS-03: La Estrella, if the level has her, and the tejocotes rolling out of her. */
  readonly estrella: EstrellaState | null;
  readonly tejocotes: readonly Tejocote[];
  /** GDD-BOS-04: La Catorce, if the level has her. */
  readonly catorce: CatorceState | null;
  /**
   * GDD-PWR-04: the steps of the Chile Fantasma left after this step; 0 when it is not running. A timer on top of the power-up state, not a
   * fourth state: Poncho is invulnerable and runs at FANTASMA.runSpeed while it counts, and defeats the regular enemies he touches.
   */
  readonly fantasma: number;
  /** GDD-WLD-15: one cart per `Level.rails` entry, in the same order. They all stand at their start again after a lost life. */
  readonly carts: readonly CartState[];
  /** GDD-WLD-19: one per Level.lianas entry, in the same order. A lost life stands every one at rest, but for one a Mono araña swings (GDD-ENM-05). */
  readonly lianas: readonly LianaState[];
  /**
   * GDD-WLD-25: one flag per `Level.lajas` entry: broken? A lost life does not mend them; a level started anew does. Left out in a level
   * without crusts.
   */
  readonly lajasBroken?: readonly boolean[];
  /** GDD-WLD-25: one flag per `Level.muros` entry, kept and mended as `lajasBroken`. Left out in a level without any. */
  readonly murosBroken?: readonly boolean[];
  /** GDD-ENM-06: one state per `Level.damas` entry. A lost life puts them all at home. Left out in a level without any. */
  readonly damas?: readonly DamaState[];
  /** GDD-WLD-29: one state per `Level.popotes` entry. A lost life hangs them all up again. Left out in a level without popotes. */
  readonly popotes?: readonly PopoteState[];
  /** GDD-ENM-06: one count per `Level.jicoteas` entry (`stepJicotea`). A lost life puts them all to sleep. Left out in a level without any. */
  readonly jicoteas?: readonly number[];
  /** GDD-ENM-06: one state per `Level.anguilas` entry. A lost life puts them all at home. Left out in a level without any. */
  readonly anguilas?: readonly AnguilaState[];
  /** GDD-WLD-30: one count per `Level.lluvias` entry: the step of its round, 0 while it waits for him. A lost life ends every round. Left out in a level without any. */
  readonly lluvias?: readonly number[];
  /** GDD-BOS-06: La Ronca, and the water she drinks and spills. Left out in a level without her. */
  readonly ronca?: RoncaState;
  /** GDD-BOS-05: Balam, and the arena as he has left it. Left out in a level without him. */
  readonly balam?: BalamState;
}

/**
 * `savedHilos` are the hilos saved in earlier runs (GDD-PRG-02), one flag per `Level.hilos` entry; left out means none. `lives` are the
 * lives it starts with (GDD-LIFE-05: carried from the level before in the same world, or World 1's saved lives); left out, all seven. Every
 * ofrenda and the veladora are unused, whatever the lives.
 */
export function startRun(level: Level, savedHilos?: readonly boolean[], lives: number = LIVES_MAX): RunState {
  const hilosSaved = savedHilos ?? freshHilos(level.hilos ?? []);
  return { player: spawn(level.spawn.x, level.spawn.y), lives: { ...startWorld(), lives }, livesIn: lives, phase: 'playing', wait: 0, restarting: false, buttonsHeld: 0, invulnerable: 0, checkpoint: level.spawn, checkpointIndex: -1, crumbles: freshCrumbles(level.crumbles), platformTick: 0, power: 'base', hilosTaken: hilosSaved, hilosSaved, tacosTaken: freshTacos(level.tacos), pinatasOpen: freshPinatas(level.pinatas), items: [], keysHeld: 0, keysTaken: freshFlags(level.keys), doorsOpen: freshFlags(level.doors), claw: IDLE_CLAW, fragilesBroken: freshFlags(level.fragiles), fireballs: [], fuegoHeld: false, enemies: freshEnemies(level.enemies), stomped: false, clock: 0, revealAll: false, boss: level.boss ? bossStart(level.boss, 0) : null, fruit: [], rocks: freshRocks(level.rocks ?? []), awningsGone: freshAwnings(level.awnings ?? []), awningBounce: null, rollos: freshRollos(level.rollos ?? []), estrella: level.estrella ? estrellaStart(level.estrella, 0) : null, tejocotes: [], catorce: level.catorce ? catorceStart(level.catorce, 0) : null, fantasma: 0, carts: freshCarts(level.rails ?? []), lianas: startLianas(level.lianas ?? [], level.enemies), ...(level.lajas ? { lajasBroken: freshFlags(level.lajas) } : {}), ...(level.muros ? { murosBroken: freshFlags(level.muros) } : {}), ...(level.damas ? { damas: freshDamas(level.damas) } : {}), ...(level.popotes ? { popotes: freshPopotes(level.popotes) } : {}), ...(level.jicoteas ? { jicoteas: freshJicoteas(level.jicoteas) } : {}), ...(level.anguilas ? { anguilas: freshAnguilas(level.anguilas) } : {}), ...(level.lluvias ? { lluvias: freshLluvias(level.lluvias) } : {}), ...(level.ronca ? { ronca: roncaStart(level.ronca, 0) } : {}), ...(level.balam ? { balam: balamStart(level.balam, 0) } : {}) };
}

/**
 * GDD-PRG-02: the run a saved checkpoint brings back (the saved run is read against this level). It is a run that has just ended
 * the Siete vidas gastadas screen, as far as the flip goes: the lives, the used ofrendas and veladora, the clock and the run's hilos
 * (added to `savedHilos`, the ones saved for good) are the saved ones, the checkpoint is that ofrenda, and Poncho flips in there by the
 * restart flip (GDD-LIFE-05), which cannot be skipped. The wait is one step longer than the flip, so its first step shows Poncho and
 * plays the meow, as on a respawn (`stepSounds`). Everything else is at its start, in Base, as after a lost life.
 */
export function resumeRun(level: Level, saved: SavedRun, savedHilos?: readonly boolean[]): RunState {
  const fresh = startRun(level, savedHilos);
  const point = level.ofrendas[saved.checkpoint]!;
  return {
    ...fresh,
    lives: { lives: saved.lives, used: new Set(saved.used) },
    livesIn: saved.livesIn,
    checkpoint: { x: point.x, y: point.y },
    checkpointIndex: saved.checkpoint,
    hilosTaken: saved.hilos.map((taken, i) => taken || (savedHilos?.[i] ?? false)),
    clock: saved.clock,
    phase: 'respawning',
    wait: FLIP.steps + 1,
    restarting: true,
  };
}

/**
 * GDD-LIFE-05: the restart after the last life when it plays another level than the one where the last life was lost (1-1, after 1-2):
 * a fresh run of `level` with all seven lives, which starts with the restart's flip at the level start (it cannot be skipped). As in
 * `resumeRun`, the wait is one step longer than the flip, so its first step shows Poncho and plays the meow. The clock starts at 0.
 */
export function restartRun(level: Level, savedHilos?: readonly boolean[]): RunState {
  return { ...startRun(level, savedHilos), phase: 'respawning', wait: FLIP.steps + 1, restarting: true };
}

/**
 * GDD-LIFE-02, GDD-WLD-03: Poncho has fallen into a pit once his whole body is below the floor line of the column his middle is in: the
 * bottom of the level, or a raised bottom of `bottoms`.
 */
export function isInPit(player: PlayerState, world: TileGrid, bottoms?: readonly Bottom[]): boolean {
  return player.y - HITBOX.height > floorYAt({ world, bottoms }, player.x);
}

/**
 * GDD-WLD-05: whether Poncho's body box overlaps the ofrenda's column above its base (user, 2026-11-16: "Fly-over counts"), so a glide or a
 * jump over it counts as well as passing through it; under it, on ground below its base, does not. Boxes that only share an edge do not touch.
 */
export function touchesOfrenda(player: PlayerState, o: Ofrenda): boolean {
  return Math.abs(player.x - o.x) < (HITBOX.width + OFRENDA.width) / 2 && player.y - HITBOX.height < o.y;
}

/**
 * Where Poncho appears when the wait ends: the latest ofrenda he reached, or the level start if he reached none or has
 * spent his last life (GDD-LIFE-02, GDD-LIFE-05). The respawn flip lands here too.
 */
export function respawnPoint(run: RunState, level: Level): Point {
  if (isOutOfLives(run.lives)) return level.spawn;
  // GDD-BOS-06: in La Ronca's phase 3 there is no bank left to stand on: he comes back on a piece of her beam.
  return (level.ronca && run.ronca && roncaSpawn(level.ronca, run.ronca)) ?? run.checkpoint;
}

/** GDD-LIFE-05: whether the step from `before` to `after` was the press that ended the Siete vidas gastadas screen, which restarts the world. */
export const restarts = (before: RunState, after: RunState): boolean => before.phase === 'gameover' && after.phase !== 'gameover';

/** GDD-WLD-03: whether Poncho's body box overlaps the exit's 16 x 48 box, which stands on `exit.y`. Boxes that only share an edge do not touch. */
export function touchesExit(player: PlayerState, exit: Point): boolean {
  return (
    Math.abs(player.x - exit.x) < (HITBOX.width + EXIT.width) / 2 &&
    player.y > exit.y - EXIT.height &&
    player.y - HITBOX.height < exit.y
  );
}

/** GDD-LIFE-05: which buttons are down, one bit each for jump, left, right, claw and Fuego. */
export const buttonsDown = (input: PlayerInput): number =>
  (input.jumpHeld ? 1 : 0) | ((input.left ?? input.move < 0) ? 2 : 0) | ((input.right ?? input.move > 0) ? 4 : 0) | (input.claw ? 8 : 0) | (input.fuego ? 16 : 0);

/**
 * GDD-LIFE-05, GDD-UI-02: a step on the Siete vidas gastadas screen or the level clear screen. `wait` counts its steps, this one
 * included. Only a button that was up on the last step counts, so one held since before the screen does not. `fresh` is such a new
 * press at any time, which the clear screen's reveal takes (GDD-UI-02); `press` is one after the first 1.0 s, which ends the
 * Siete vidas gastadas screen (the clear screen is left by its menu, not by a button).
 */
function screenStep(run: RunState, input: PlayerInput): { down: number; shown: number; fresh: boolean; press: boolean } {
  const shown = run.wait + 1;
  const down = buttonsDown(input);
  const fresh = (down & ~run.buttonsHeld) !== 0;
  return { down, shown, fresh, press: fresh && shown > GAME_OVER.lockoutSteps };
}

/** Advances one fixed step. Returns a new state and never mutates its input. */
export function stepRun(run: RunState, input: PlayerInput, level: Level): RunState {
  const next = stepPhase(run, input, level);
  // GDD-UI-02: a step that starts in play or in a respawn wait is on the clock, the one that reaches the exit included.
  return run.phase === 'playing' || run.phase === 'respawning' ? { ...next, clock: run.clock + 1 } : next;
}

function stepPhase(run: RunState, input: PlayerInput, level: Level): RunState {
  if (run.phase === 'clear') {
    // GDD-UI-02: nothing moves. A new press shows every line at once; no button leaves the screen, only a pick on the results menu.
    const { down, shown, fresh } = screenStep(run, input);
    return { ...run, buttonsHeld: down, wait: shown, stomped: false, revealAll: run.revealAll || fresh };
  }
  if (run.phase === 'gameover') {
    const { down, shown, press } = screenStep(run, input);
    if (!press) return { ...run, buttonsHeld: down, wait: shown, stomped: false };
    // The world restarts with all seven lives, the ofrendas unused, from the level start, after the respawn flip. The clock starts again
    // (GDD-UI-02), and so does the count of lives lost for the medal (GDD-PRG-03).
    return { ...run, buttonsHeld: down, lives: startWorld(), livesIn: LIVES_MAX, checkpoint: level.spawn, checkpointIndex: -1, phase: 'respawning', wait: FLIP.steps, restarting: true, stomped: false, clock: 0 };
  }
  if (run.phase === 'respawning') {
    // `elapsed` is the number of respawning steps taken including this one, so 0.3 s is step 18 and 0.8 s is step 48.
    const elapsed = RESPAWN.delaySteps - run.wait + 1;
    // GDD-LIFE-02: any input is any button held, a slide stick push included (it sets left or right).
    const skip = !run.restarting && elapsed >= RESPAWN.skipAfterSteps && buttonsDown(input) !== 0;
    const wait = skip ? 0 : run.wait - 1;
    if (wait > 0) return { ...run, wait, stomped: false };
    // GDD-LIFE-05: out of lives, the screen comes up instead of a respawn.
    if (isOutOfLives(run.lives)) return { ...run, phase: 'gameover', wait: 0, buttonsHeld: buttonsDown(input), stomped: false };
    const back = respawnPoint(run, level);
    const keepTore = !run.restarting && (run.estrella?.tore ?? false);
    return {
      // Marked as already holding jump, so a button held through the respawn does not make Poncho jump at once.
      player: { ...spawn(back.x, back.y), jumpWasHeld: true },
      lives: run.lives,
      livesIn: run.livesIn,
      checkpoint: level.ronca ? run.checkpoint : back,
      checkpointIndex: run.checkpointIndex,
      phase: 'playing',
      wait: 0,
      restarting: false,
      buttonsHeld: 0,
      invulnerable: RESPAWN.invulnerableSteps,
      // GDD-WLD-05: the crumbled tiles come back with Poncho.
      crumbles: freshCrumbles(level.crumbles),
      platformTick: 0,
      power: 'base',
      // GDD-WLD-04, GDD-LIFE-02: collected hilos stay collected.
      hilosTaken: run.hilosTaken,
      hilosSaved: run.hilosSaved,
      tacosTaken: freshTacos(level.tacos),
      pinatasOpen: freshPinatas(level.pinatas),
      items: [],
      keysHeld: 0,
      keysTaken: freshFlags(level.keys),
      doorsOpen: freshFlags(level.doors),
      // A claw button held through the respawn does not swing the moment control returns (like jump, GDD-MOV-05).
      claw: { ...IDLE_CLAW, held: input.claw ?? false },
      fragilesBroken: freshFlags(level.fragiles),
      // Fireballs end with the life. Poncho is back in Base, so a held Fuego button cannot spit until he is Fuego again.
      fireballs: [],
      fuegoHeld: false,
      enemies: freshEnemies(level.enemies),
      stomped: false,
      clock: run.clock,
      revealAll: false,
      // GDD-BOS-01: the boss keeps the hits he has taken and starts the phase he is in again; the restart after the last life starts
      // the fight afresh. His fruit is gone and every rock is back on its spot. In the game a boss level restarts in place after
      // the last life only in a replay (GDD-PRG-02): else its world restarts from its first level (GDD-LIFE-05), so the arena starts
      // afresh through startRun.
      boss: level.boss && run.boss ? bossStart(level.boss, run.restarting ? 0 : run.boss.hits) : null,
      fruit: [],
      rocks: freshRocks(level.rocks ?? []),
      // GDD-WLD-10, GDD-WLD-11: the torn awnings are whole again and the rollos rolled up; GDD-BOS-03: but the awning La Estrella tore away
      // stays gone after a life lost in the rest of her phase 3, not after the restart that follows the last life.
      awningsGone: freshAwnings(level.awnings ?? []).map((_, i) => keepTore && i === level.estrella!.tear.awning),
      awningBounce: null,
      rollos: freshRollos(level.rollos ?? []),
      // GDD-BOS-01, GDD-BOS-03: La Estrella the same as the boss: her hits kept, her phase from its start, every tejocote gone.
      estrella: level.estrella && run.estrella ? estrellaStart(level.estrella, run.restarting ? 0 : run.estrella.hits, keepTore) : null,
      tejocotes: [],
      // GDD-BOS-04: La Catorce the same: her hits kept, her phase from its right stop, armoured, every home tile whole.
      catorce: level.catorce && run.catorce ? catorceStart(level.catorce, run.restarting ? 0 : run.catorce.hits) : null,
      // GDD-PWR-04: the Chile Fantasma ends with the life.
      fantasma: 0,
      // GDD-WLD-15: every cart stands at its start again.
      carts: freshCarts(level.rails ?? []),
      // GDD-WLD-19: every liana stands at rest again.
      lianas: startLianas(level.lianas ?? [], level.enemies),
      // GDD-WLD-25: a broken crust stays broken through a lost life; the restart after the last life mends every one.
      ...(run.lajasBroken ? { lajasBroken: run.restarting ? freshFlags(run.lajasBroken) : run.lajasBroken } : {}),
      ...(run.murosBroken ? { murosBroken: run.restarting ? freshFlags(run.murosBroken) : run.murosBroken } : {}),
      ...(level.damas ? { damas: freshDamas(level.damas) } : {}),
      ...(level.popotes ? { popotes: freshPopotes(level.popotes) } : {}),
      ...(level.jicoteas ? { jicoteas: freshJicoteas(level.jicoteas) } : {}),
      ...(level.anguilas ? { anguilas: freshAnguilas(level.anguilas) } : {}),
      ...(level.lluvias ? { lluvias: freshLluvias(level.lluvias) } : {}),
      // GDD-BOS-06: La Ronca keeps the phases won and starts the one she is in again, the water with her.
      ...(level.ronca && run.ronca ? { ronca: roncaStart(level.ronca, run.restarting ? 0 : run.ronca.hits) } : {}),
      // GDD-BOS-05: and so does Balam, his arena as that phase has it.
      ...(level.balam && run.balam ? { balam: balamStart(level.balam, run.restarting ? 0 : run.balam.hits) } : {}),
    };
  }

  // GDD-WLD-05: a platform carries Poncho, then he lands on the one he came down on.
  // GDD-BOS-04: La Catorce's home tiles are ground like the level's crumbling ones (a falling cart breaks on them too).
  const crumbling = withCrumbles(withSprings(level.world, level.springs), level.crumbles, run.crumbles);
  const built = withFragiles(withDoors(withPinatas(level.catorce && run.catorce ? withCrumbles(crumbling, level.catorce.home, run.catorce.home) : crumbling, level.pinatas), level.doors, run.doorsOpen), level.fragiles, run.fragilesBroken);
  // GDD-WLD-24, GDD-WLD-25: the water, and the crusts still whole (`base` is the world without them, for the step one breaks).
  const pooled = withPools(withMuros(built, level.muros ?? [], run.murosBroken ?? []), level.pools ?? [], level.currents ?? [], level.ojos ?? [], level.salts ?? []);
  // GDD-BOS-06: La Ronca's arena is as she has made it: its water, its salt and its banks.
  // GDD-BOS-05: and Balam's as he has: its pillars, its slab and its air.
  const base = level.ronca && run.ronca ? roncaWorld(pooled, level.ronca, run.ronca) : level.balam && run.balam ? balamWorld(pooled, level.balam, run.balam) : pooled;
  const flags = run.lajasBroken ?? [];
  const solid = withCorrientes(withLajas(base, level.lajas ?? [], flags), airNow(level, run));
  // GDD-WLD-15: an empty cart at its rail's end comes back to its start; a rolling cart moves along its rail and carries him the same way,
  // then he lands in the one he came down into. A falling cart falls, and breaks on what it touches.
  const rails = level.rails ?? [];
  // GDD-BOS-04: in La Catorce's arena it is back 3.0 s after it left. A cart that leaves its rail with Poncho standing in it is marked ridden off.
  const back = returnCarts(rails, run.carts, run.player, level.catorce ? CATORCE.cartReturnSteps : CART.returnSteps, cacomixtleRails(level.enemies));
  // GDD-WLD-03: a falling cart leaves by the level's bottom, below a raised bottom too (only Poncho is lost at one).
  const rolled = rideOffCarts(rails, back, breakCarts(rails, rollCarts(rails, back), solid, level.spikes, level.world.height * TILE), run.player);
  // GDD-ENM-04: each Cacomixtle stands at its cart's middle after the roll and reads him as he was at the step's start; the cart whose
  // telegraph ends this step starts rolling in `started`, which every reader below but the cart's own defeats (`runOver`) uses. It does not
  // move this step: the roll above is done, and the next step's roll first moves it, as a cart he boards (`boardCarts`).
  const placed = stepCacomixtles(level.enemies, run.enemies, rails, rolled, run.player);
  const started = placed.carts;
  // GDD-WLD-19: the lianas swing on; a jump press the game saw (L-006) lets go of the one he hangs from. A press held from before the catch is
  // none: the hang writes `jumpWasHeld` from the button on each step.
  const lianaDefs = level.lianas ?? [];
  // GDD-BOS-05: in Balam's arena only the ones that hang down now, and not the one he hangs from.
  const ticked = run.balam ? pinLianas(run.balam, tickLianas(run.lianas)) : tickLianas(run.lianas);
  const held = run.player.liana ?? -1;
  const letsGo = held >= 0 && input.jumpHeld && !run.player.jumpWasHeld;
  const carried = carryOnCarts(carry(run.player, level.platforms, run.platformTick, solid), rails, back, started, solid);
  // GDD-WLD-05: a moving block carries or pushes him too, and stops him on every side. GDD-LIFE-02: a push or a carry up into a solid tile crushes him.
  const pushed = moveBlocks(carried, level.blocks ?? [], run.platformTick, solid);
  // His feet are no stomp while he hangs: `isStomp` needs `vy > 0` and the hang keeps it 0.
  const hung = held >= 0 && !letsGo ? hang(pushed.player, input, lianaDefs[held]!, asHeld(ticked[held]!), held) : null;
  // GDD-ENM-06: the Jicoteas move on. The one he rides takes him, in place of `step`; a press of jump the game saw lets go of her first.
  // While he rides no platform, cart, block, spring or awning needs to act on him: their own rules (they need `grounded` or a fall) keep
  // them off.
  const shells = level.jicoteas ?? [];
  const counts = run.jicoteas ?? [];
  const turned = counts.map(stepJicotea);
  const riding = run.player.jicotea;
  const rides = riding !== undefined && !(input.jumpHeld && !run.player.jumpWasHeld);
  const walking = letsGo ? letGo(pushed.player, input, lianaDefs[held]!, asHeld(ticked[held]!)) : pushed.player;
  const moved = rides
    ? ride(pushed.player, input, shells[riding]!, counts[riding]!, turned[riding]!, solid)
    : step(riding === undefined ? walking : letGoOf(walking), input, solid, level.abilities, run.fantasma > 0 ? FANTASMA.runSpeed : RUN.maxSpeed);
  // GDD-WLD-25: a dive that landed on a crust breaks it, and every state this step returns in play holds the new flags.
  const { player: stepped, broken: cracked } = crackLajas(pushed.player, moved, base, level.lajas ?? [], flags);
  const broke = cracked === flags ? {} : { lajasBroken: cracked };
  // GDD-WLD-11: the rollos that are unrolling grow, then Poncho lands on a cordel or a rollo's strung part like on a platform that stays put.
  const grown = growRollos(run.rollos);
  const strung = landOnPlatforms(pushed.player, stepped, stillPlatforms(stringTops(level.cordeles ?? [], level.rollos ?? [], grown)), 0, solid);
  // GDD-ENM-06: then on a Jicotea's shell, which a dive wakes. Both states this step returns in play hold her new count.
  const shelled = landOnJicoteas(pushed.player, landOnPlatforms(pushed.player, strung, level.platforms, run.platformTick, solid), shells, counts, turned, solid);
  const woken = run.jicoteas ? { jicoteas: shelled.jicoteas } : {};
  // GDD-BOS-06: then on La Ronca's crown while she lies low, which a dive tips, and on the raft.
  const crowned = level.ronca && run.ronca ? landOnRonca(level.ronca, run.ronca, pushed.player, shelled.player, solid) : null;
  const onFloor = landInCarts(run.player, pushed.player, crowned?.player ?? shelled.player, rails, back, started, solid);
  // GDD-WLD-15: a rider is anchored at the middle of a waiting or rolling cart; off a rolling cart's floor he keeps its speed across (the carry rule), also when it
  // leaves a broken end under him.
  // GDD-WLD-19: while he hangs nothing moves, lands or carries him: he is where the grip is.
  const landed = hung ?? keepCarry(run.player, anchorInCarts(collideBlocks(pushed.player, onFloor, level.blocks ?? [], run.platformTick), rails, started, solid, riderRails(level.enemies, run.enemies)), rails, back);
  const platformTick = run.platformTick + 1;
  // GDD-WLD-05: a spring throws Poncho up the step he stands on it.
  const sprung = bounce(landed, level.springs);
  // GDD-WLD-10: an awning throws him back up or holds him, unless a stomp (below, read before it) wins the step.
  const awning = hung ? { player: hung, bounce: null, tore: -1 } : landOnAwnings(pushed.player, landed, input, level.awnings ?? [], run.awningsGone);
  // GDD-ENM-02: the enemies patrol. GDD-CMB-01: landing on top of one defeats it and throws Poncho up, higher if jump is held
  // or was pressed just before.
  // GDD-ENM-03: the Paloma walks on cordeles and strung rollos, and the Chapulín bounces on the awnings still there (GDD-WLD-10, GDD-WLD-11).
  const tops = { awnings: awningTops(level.awnings ?? [], run.awningsGone), cordeles: stringTops(level.cordeles ?? [], level.rollos ?? [], run.rollos) };
  const patrolled = level.enemies.map((d, i) => stepEnemy(d, placed.enemies[i]!, solid, run.player, tops));
  // GDD-WLD-10: a torn awning tears under a Chapulín's bounce as under Poncho's. Its `on` counts the awnings still there, in order, and
  // is set only on the step it bounces (`stepChapulin` drops it from the next air step), so no age check is needed (L-025).
  const standing = (level.awnings ?? []).flatMap((_, i) => (run.awningsGone[i] ? [] : [i]));
  const chewed = patrolled.flatMap((e) => (e.hop?.on !== undefined ? [standing[e.hop.on]!] : [])).filter((i) => level.awnings![i]!.torn);
  // GDD-WLD-15: a rolling cart defeats every enemy its box overlaps after this step's roll, before everything else that touches an enemy in
  // this step (the stomps, the claw, the fireballs, the Chile Fantasma's touch and the hits below), so one it reaches cannot hit him on that
  // step. (An awning a Chapulín bounced on in its own move above tears all the same: the cart reaches it where that move left it.)
  const ranOver = runOver(rails, rolled, level.enemies, patrolled);
  const stomped = ranOver.map((e, i) => isStomp(run.player, sprung, level.enemies[i]!, e));
  // GDD-BOS-02: the boss flies his pattern, facing and aiming at Poncho as he was at the step's start, like the Zopilote. His fruit
  // falls (in phase 3 one that lands lies there); one he lets go of this step starts to fall on the next.
  const flown = level.boss && run.boss ? stepBoss(level.boss, run.boss, run.player) : null;
  let boss = flown?.boss ?? null;
  let fruit = [...run.fruit.flatMap((f) => stepFruit(f, solid, phaseOf(run.boss!)) ?? []), ...(flown?.drop ? [flown.drop] : [])];
  // GDD-ENM-04: a rolling Armadillo outlives its stomp, so he bounces from its top: his feet are put there, clear of it.
  const ballTops = stomped.some(Boolean) ? ranOver.flatMap((e, i) => (stomped[i] && isRolling(e) ? [enemyBox(level.enemies[i]!, e).y0] : [])) : [];
  // GDD-MOV-10: a dive's stomp always gives the high bounce, and ends the dive. A press held at the stomp made its bounce, so it is no tap.
  const spent = level.abilities?.dive === true ? { pressSpent: true as const } : {};
  const settled = stomped.some(Boolean)
    ? { ...endDive(sprung), y: Math.min(sprung.y, ...ballTops), vy: -stompBounce(input.jumpHeld || sprung.dive !== undefined, sprung.jumpBuffer), grounded: false, coyote: 0, jumpBuffer: 0, gliding: false, clinging: false, glideLock: GLIDE.stompLockSteps, ...spent }
    : bounce(awning.player, level.springs);
  // GDD-WLD-19: a bounce or a rebound that settled this step comes before the catch, so it can carry him into a grip.
  const caught = catchLianas(lianaDefs, letsGo ? releaseLiana(ticked, held) : ticked, settled, input);
  const player = caught.player;
  const onAwning = !stomped.some(Boolean);
  const awningsGone = run.awningsGone.map((g, i) => g || (onAwning && i === awning.tore) || chewed.includes(i));
  const awningBounce = onAwning && awning.bounce ? { ...awning.bounce, at: run.clock } : run.awningBounce;
  const crumbles = stepCrumbles(level.crumbles, run.crumbles, player, level.crumblesReturn === true, true, level.crumblesByGrip === true, (c) => inCorriente(level.corrientes ?? [], c));
  // GDD-WLD-04: hilos are collected by touch on any step Poncho is in play, the step he is hit or crushed included.
  const hilosTaken = collectHilos(level.hilos ?? [], run.hilosTaken, player);
  // GDD-LIFE-03: so is the veladora, and its life counts before one lost this step. `collectVeladora` uses it up once.
  let lives = level.veladora && touchesVeladora(player, level.veladora) ? collectVeladora(run.lives, veladoraId(level.veladora)) : run.lives;
  if (pushed.crushed || isInPit(player, level.world, level.bottoms)) {
    // GDD-LIFE-02, GDD-CMB-03: a crush costs a life like a pit, in any power-up state and even while invulnerable.
    return { ...run, ...broke, ...woken, player, crumbles, platformTick, hilosTaken, lives: loseLife(lives), phase: 'respawning', wait: RESPAWN.delaySteps, invulnerable: 0, power: 'base', stomped: stomped.some(Boolean), fantasma: 0 };
  }
  // GDD-PWR-02: touching a taco in Base picks it up. In Taco it stays where it is. Picked up before a hit is resolved,
  // so a taco grabbed in the same step as a spike hit is spent on it.
  let power = run.power;
  const tacosTaken = level.tacos.map((t, i) => {
    const taken = run.tacosTaken[i]!;
    if (taken || power !== 'base' || !touchesTaco(player, t)) return taken;
    power = 'taco';
    return true;
  });
  // GDD-CMB-02: the claw swing hits a box in front of Poncho. It breaks the fragile walls it overlaps for good (GDD-WLD-05).
  // GDD-WLD-24: not while he swims.
  const claw = stepClaw(run.claw, input.claw ?? false, player.facing, !player.swimming);
  const box = clawBox(player, claw);
  const fragilesBroken = level.fragiles.map((f, i) => run.fragilesBroken[i]! || (box !== null && boxTouchesTile(box, f.col, f.row)));
  // GDD-PWR-05: a head bump or a claw swipe opens a closed piñata once, if there is room above it for what it releases: a
  // taco in Base, otherwise a chile; a special piñata always releases the Chile Fantasma (GDD-PWR-04).
  const bumped = bumpedPinata(run.player, player, level.pinatas);
  let pinatasOpen = run.pinatasOpen;
  // GDD-WLD-03: an item leaves by the level's bottom, below a raised bottom too (only Poncho is lost at one).
  let items = run.items.map((it) => stepItem(it, solid)).filter((it) => it.y - TACO.size <= level.world.height * TILE);
  level.pinatas.forEach((p, i) => {
    if (run.pinatasOpen[i] || !(i === bumped || (box !== null && boxTouchesTile(box, p.col, p.row)))) return;
    const released = releaseFrom(p, solid, p.special ? 'fantasma' : run.power === 'base' ? 'taco' : 'chile');
    if (!released) return;
    pinatasOpen = pinatasOpen.map((open, j) => open || j === i);
    items = [...items, released];
  });
  // GDD-PWR-06: an item is collected by touch and used up, whether or not it improves the state (when it would not, it gives
  // hilos instead, GDD-PWR-01, which are not built yet). GDD-PWR-04: the Chile Fantasma starts its 8 s over, whatever Poncho's state.
  let ate = false;
  items = items.filter((it) => {
    if (!touchesItem(player, it)) return true;
    power = eat(power, it.kind);
    if (it.kind === 'fantasma') ate = true;
    return false;
  });
  // GDD-PWR-04: protected when `fantasma > 0`. The step he eats it counts, like a taco picked up the step of a hit (GDD-PWR-01).
  const fantasma = ate ? FANTASMA.steps : run.fantasma;
  // GDD-PWR-03: in Fuego a press of the Fuego button spits a fireball, up to FIREBALL.maxActive at once. The ones in flight move on.
  // GDD-WLD-24: not while he swims.
  const spits = (input.fuego ?? false) && !run.fuegoHeld && run.power === 'fuego' && run.fireballs.length < FIREBALL.maxActive && !player.swimming;
  // With no room in front of Poncho (a wall right against him) the press does nothing, so a fireball never starts inside a wall (GDD-PWR-06).
  const spat = spits ? spawnFireball(player) : null;
  const fireballs = [
    ...run.fireballs.flatMap((f) => stepFireball(f, solid) ?? []),
    ...(spat && !squareBlocked(solid, spat.x, spat.y, FIREBALL.size) ? [spat] : []),
  ];
  // GDD-WLD-11: a claw swipe or a fireball that touches a rolled-up bundle unrolls it; the fireball is used up. A swipe also unrolls a
  // bundle Poncho's own body box overlaps, so one tied flush against a wall he stands against is batted too.
  const body = { x0: player.x - HITBOX.width / 2, x1: player.x + HITBOX.width / 2, y0: player.y - HITBOX.height, y1: player.y };
  const rollos = unrollTouched(level.rollos ?? [], grown, [...(box ? [box, body] : []), ...fireballs.map(fireballBox)]);
  // GDD-WLD-05: a key is picked up by touch. Then a shut door that Poncho touches at its side opens for good and uses up
  // one key, so a key picked up the same step as a door is touched opens it.
  let keysHeld = run.keysHeld;
  const keysTaken = level.keys.map((k, i) => {
    if (run.keysTaken[i] || !touchesKey(player, k)) return run.keysTaken[i]!;
    keysHeld++;
    return true;
  });
  const doorsOpen = level.doors.map((d, i) => {
    if (run.doorsOpen[i]) return true;
    if (keysHeld === 0 || !touchesDoor(player, d)) return false;
    keysHeld--;
    return true;
  });
  // GDD-CMB-02, GDD-PWR-03: the claw and a fireball defeat the enemies they overlap, besides a stomp. Every fireball that
  // overlaps a live enemy is used up, whatever else defeats the enemy that step; one a rolling cart defeated this step is no longer live for it (and even the cactus buddy, which only the Chile Fantasma's touch and a rolling cart defeat, GDD-PWR-04, GDD-WLD-15).
  // GDD-ENM-02: a Tlacuache's first stomp only makes it play dead, unless the claw or a fireball defeats it the same step. The
  // claw defeats one that is playing dead too. GDD-ENM-03: the claw or a fireball stuns a heavy enemy (a Trompo) instead (`strike`).
  // GDD-WLD-15: they all read the enemies after a rolling cart's defeats, so an enemy the cart defeated this step stops no fireball and is not
  // changed by a claw, a fireball or a stomp.
  const fireballHits = (f: Fireball, i: number): boolean => boxHitsEnemy(fireballBox(f), level.enemies[i]!, ranOver[i]!);
  const enemies = ranOver.map((e, i) => {
    const def = level.enemies[i]!;
    // GDD-PWR-04: with the Chile Fantasma every regular enemy he touches is defeated outright (never stunned, the cactus buddy too), one
    // playing dead and a stunned Trompo included. A stomp in the same step still bounces him (`stomped`, read before), and is a touch: a
    // rolling Armadillo's has put his feet on its top (GDD-ENM-04).
    if (fantasma > 0 && (stomped[i] || touchedByPoncho(player, def, e))) return { ...e, alive: false };
    if (!defeatable(def)) return e;
    // GDD-ENM-04: a rolling Armadillo: the claw's swing rings off it (`ringOff`, for its look and sound), a fireball is used up on it (below)
    // and does nothing, and a stomp only bounces him off it (above).
    if (isRolling(e)) return box !== null && clawHitsEnemy(box, def, e) ? ringOff(e) : e;
    if ((box !== null && clawHitsEnemy(box, def, e)) || fireballs.some((f) => fireballHits(f, i))) return strike(def, e);
    if (!stomped[i]) return e;
    return stompPlaysDead(def, e) ? playDead(e) : { ...e, alive: false };
  });
  // GDD-BOS-02: a claw swipe knocks a resting rock it overlaps; a flying rock breaks on a tile and is back on its spot 2.0 s later.
  let rocks = (level.rocks ?? []).map((spot, i) => {
    const r = stepRock(run.rocks[i]!, spot, solid);
    return r.mode === 'rest' && box !== null && overlaps(box, rockBox(r)) ? knock(r, claw.dir) : r;
  });
  // A flying rock that touches him breaks, and is a hit unless he is hurt or defeated. A claw swipe or a fireball is a hit only while he
  // is stuck in the sand. The third hit defeats him, and his fruit is gone at once.
  if (flown) {
    const b = flown.boss;
    let bossHit = false;
    rocks = rocks.map((r) => {
      if (r.mode !== 'flying' || !overlaps(rockBox(r), bossBox(b))) return r;
      if (bossHittable(b)) bossHit = true;
      return broken(r);
    });
    if (b.mode === 'stuck' && ((box !== null && overlaps(box, bossBox(b))) || fireballs.some((f) => overlaps(fireballBox(f), bossBox(b))))) bossHit = true;
    if (bossHit) {
      boss = hitBoss(b);
      if (boss.mode === 'defeated') fruit = [];
    }
  }
  // GDD-BOS-03: La Estrella moves and is thrown back up by the awnings there at the step's start (she passes through cordeles), her
  // tejocotes roll, then a bump or the claw hits her and a fireball is used up on her. A bump puts Poncho's head flush under her and stops
  // his rise, so `fighter` is the Poncho the step ends with. Everything else reads `player`, which a bump moves down by less than a step's
  // rise (and her arena has no spike, enemy or ofrenda). A bump is no landing: the awning chain (GDD-WLD-10) goes on.
  const fought = level.estrella && run.estrella ? stepEstrella(level.estrella, { estrella: run.estrella, tejocotes: run.tejocotes }, { before: run.player, after: player, claw: box, fireballs: fireballs.map(fireballBox), awnings: tops.awnings, world: solid }) : null;
  // GDD-BOS-06: La Ronca plays on, the water moves with whoever floats on it, and his hat meets her clapper. A ring or a tunk stops his rise.
  const rung = level.ronca && run.ronca ? stepRonca(level.ronca, run.ronca, { before: run.player, after: player, tipped: crowned!.tipped, world: solid }) : null;
  // GDD-BOS-05: Balam goes on, a stomp on him while he is stuck throws Poncho up, and he takes the liana he leapt at from whoever hangs from it.
  const pounced = level.balam && run.balam ? stepBalam(level.balam, run.balam, { before: run.player, after: player, jumpHeld: input.jumpHeld, defs: lianaDefs, lianas: caught.lianas }) : null;
  const bell = { ...(rung ? { ronca: rung.ronca } : {}), ...(pounced ? { balam: pounced.balam } : {}) };
  const fighter = fought?.player ?? rung?.player ?? pounced?.player ?? player;
  // GDD-BOS-04: La Catorce runs her cycle and her home tiles crumble; a falling cart (after this step's roll) that meets her breaks on her, and
  // hits her unless it was ridden off or she is armoured, hurt or defeated; a fireball is used up on her. Her own touch is settled below.
  const train = level.catorce && run.catorce
    ? stepCatorce(level.catorce, run.catorce, {
        player,
        carts: rails.map((r, i) => {
          const b = fallingBox(r, started[i]!);
          return b ? { box: { x0: b.x, x1: b.x + b.w, y0: b.y, y1: b.y + b.h }, ridden: started[i]!.ridden === true } : null;
        }),
        fireballs: fireballs.map(fireballBox),
      })
    : null;
  // A fireball that touches him is used up, unless he is defeated; one used up on her or on a tejocote too.
  const flying = fireballs.filter((f, i) => !ranOver.some((_, k) => fireballHits(f, k)) && !(flown && flown.boss.mode !== 'defeated' && overlaps(fireballBox(f), bossBox(flown.boss))) && !fought?.spent[i] && !train?.spent[i]);
  const inFlight = flying.filter((f) => !touchesBundle(level.rollos ?? [], grown, fireballBox(f)));
  // GDD-WLD-05, GDD-ENM-02, GDD-CMB-03: touching a spike or an enemy is a hit, unless Poncho is invulnerable. In Base it
  // costs a life (GDD-LIFE-02); in Taco the taco is spent instead, in Fuego the Fuego, and Poncho is pushed away from what
  // hit him and invulnerable for 2.0 s.
  // GDD-PWR-04: with the Chile Fantasma nothing hurts him but a pit or a crush (returned above): not a spike, a boss, his fruit or her. An enemy
  // needs no guard of its own (L-025): every live one his hurtbox overlaps was defeated above, so none is left to touch him while it runs.
  const exposed = run.invulnerable === 0 && fantasma === 0;
  const spike = exposed ? level.spikes.find((s) => touchesSpike(player, s)) : undefined;
  // GDD-WLD-29: a popote he touches breaks, whether or not it hurts him; the claw and a fireball break one too, and the fireball flies on.
  const straws = level.popotes ? stepPopotes(level.popotes, run.popotes!, player, [...(box ? [box] : []), ...fireballs.map(fireballBox)]) : null;
  const chimes = straws ? { popotes: straws.states } : {};
  // GDD-ENM-06: the Damas hear his splash or a drip's in this step, move, and may break an upright crust (GDD-WLD-25).
  const prowl = level.damas ? stepDamas(level.damas, run.damas!, run.murosBroken ?? [], { player, tick: platformTick, pools: level.pools ?? [], goteras: level.goteras ?? [], muros: level.muros ?? [], world: solid }) : null;
  const prowled = prowl ? { damas: prowl.damas, ...(run.murosBroken ? { murosBroken: prowl.murosBroken } : {}) } : {};
  // GDD-ENM-06: the Anguilas follow him along their cloud, strike, and may break a crust (GDD-WLD-25). GDD-WLD-30: the bell and its straws.
  const eels = level.anguilas ? stepAnguilas(level.anguilas, run.anguilas!, cracked, player, level.lajas ?? [], withLajas(base, level.lajas ?? [], cracked)) : null;
  const rain = level.lluvias ? stepLluvias(level.lluvias, run.lluvias!, player) : null;
  const lurking = { ...(eels ? { anguilas: eels.anguilas, ...(run.lajasBroken ? { lajasBroken: eels.lajasBroken } : {}) } : {}), ...(rain ? { lluvias: rain } : {}) };
  const enemy = run.invulnerable === 0 ? enemies.findIndex((e, i) => touchesEnemy(player, level.enemies[i]!, e) && !harmlessFromBelow(run.player, player, level.enemies[i]!, e)) : -1;
  // GDD-BOS-02: touching the boss while he harms, or a cactus fruit, falling or lying, is a hit too. A hit on him this step is resolved
  // first, so the step that hits him is not one he hurts Poncho in.
  const bossTouch = exposed && boss !== null && bossHarms(boss) && overlaps(ponchoBox(player), bossBox(boss)) ? boss : null;
  const fruitTouch = exposed ? fruit.find((f) => overlaps(ponchoBox(player), fruitBox(f))) : undefined;
  // GDD-BOS-03: La Estrella or a tejocote, in Don Zopilote's slot (a level has one boss or the other); her touch is settled after a hit
  // on her, so the step that hits her does not hurt Poncho through her. A step that costs a life keeps her state from before it (`...run`
  // below), so it does not hit her.
  const starTouch = exposed ? fought?.touch : undefined;
  // GDD-BOS-04: La Catorce's touch, in the same slot, settled after a cart's hit on her like La Estrella's.
  const engineTouch = exposed ? train?.touch : undefined;
  const bellTouch = exposed ? rung?.touch ?? pounced?.touch : undefined;
  const strawTouch = exposed ? straws?.hit : undefined;
  const damaTouch = exposed ? prowl?.hit : undefined;
  const eelTouch = exposed ? eels?.hit : undefined;
  const rainTouch = exposed && rain ? lluviaHit(level.lluvias!, rain, player, solid) : undefined;
  const hitFrom = spike ? spike.col * TILE + TILE / 2 : strawTouch ?? damaTouch ?? eelTouch ?? rainTouch ?? (enemy >= 0 ? enemies[enemy]!.x : bossTouch ? bossTouch.x : fruitTouch ? fruitTouch.x : starTouch ?? engineTouch ?? bellTouch);
  if (hitFrom !== undefined && power === 'base') {
    // GDD-BOS-06: La Ronca's step counts here too: her toll hurts from its first step, which is heard and drawn.
    return { ...run, ...broke, ...chimes, ...woken, ...prowled, ...lurking, ...bell, player, crumbles, platformTick, hilosTaken, tacosTaken, pinatasOpen, items, fragilesBroken, enemies, lives: loseLife(lives), phase: 'respawning', wait: RESPAWN.delaySteps, invulnerable: 0, power: 'base', stomped: stomped.some(Boolean) };
  }
  let hurt = fighter;
  // GDD-ENM-05: a Mono araña defeated this step lets go of its liana.
  let lianas = dropLianas(lianaDefs, pounced?.lianas ?? caught.lianas, level.enemies, run.enemies, enemies);
  if (hitFrom !== undefined) {
    power = power === 'fuego' ? 'taco' : 'base';
    const away = Math.sign(player.x - hitFrom) || -player.facing;
    hurt = { ...fighter, vx: away * HIT.knockback };
    delete hurt.carry; // GDD-WLD-15, GDD-CMB-03: a hit in the air ends a carried speed, so it does not undo the knockback
    delete hurt.dive; // GDD-MOV-10: and ends a dive, and a tap kept for one
    delete hurt.tapKept;
    // GDD-WLD-19: a hit that pushes him takes him off the liana he hangs from; it settles like an empty one.
    if (hurt.liana !== undefined) {
      lianas = releaseLiana(lianas, hurt.liana);
      delete hurt.liana;
    }
  }
  // GDD-LIFE-03: touching an ofrenda restores a life the first time only. It becomes the checkpoint only if it is later
  // in the level than the current one, so walking back never moves the respawn point backwards. `Level.ofrendas` is in
  // the order they are met.
  let { checkpoint, checkpointIndex } = run;
  level.ofrendas.forEach((o, index) => {
    if (!touchesOfrenda(player, o)) return;
    lives = activateOfrenda(lives, o.id);
    if (index > checkpointIndex) {
      checkpoint = { x: o.x, y: o.y };
      checkpointIndex = index;
    }
  });
  // GDD-BOS-03: the step her box's bottom reaches the middle awning's top she tears it away: gone from the next step on, with the rest.
  const tornAway = fought?.tore ? awningsGone.map((g, i) => g || i === level.estrella!.tear.awning) : awningsGone;
  // GDD-BOS-04: a cart that broke on her is gone, its count kept; on the step she is defeated both carts and anything falling are gone at once.
  const meeting = started.map((c, i) => (train?.broken[i] ? { phase: 'gone' as const, m: c.m, ...(c.empty !== undefined ? { empty: c.empty } : {}) } : c));
  const carts = train?.hit && train.catorce.mode === 'defeated' ? meeting.map((c) => ({ phase: 'gone' as const, m: c.m })) : meeting;
  // GDD-WLD-15: a waiting cart he stands in at the end of the step starts rolling; it first moves on the next step.
  const next: RunState = { ...run, ...broke, ...chimes, ...woken, ...prowled, ...lurking, ...bell, player: hurt, crumbles, platformTick, lives, checkpoint, checkpointIndex, power, hilosTaken, tacosTaken, pinatasOpen, items, keysHeld, keysTaken, doorsOpen, fragilesBroken, fireballs: inFlight, enemies, boss, fruit, rocks, awningsGone: tornAway, awningBounce, rollos, estrella: fought?.estrella ?? null, tejocotes: fought?.tejocotes ?? [], catorce: train?.catorce ?? null, stomped: stomped.some(Boolean), fuegoHeld: input.fuego ?? false, claw: hitFrom !== undefined ? { ...claw, phase: 'idle', steps: 0 } : claw, invulnerable: hitFrom !== undefined ? HIT.invulnerableSteps : Math.max(0, run.invulnerable - 1), fantasma: Math.max(0, fantasma - 1), carts: boardCarts(rails, carts, hurt, riderRails(level.enemies, enemies)), lianas };
  // GDD-WLD-03: reaching the exit ends the level. A hit in Base, a pit and a crush returned above, so they win; a hit the taco or
  // the Fuego absorbed does not. `wait` is already 0 in play. The buttons down now are held, so one held as Poncho reaches the exit
  // is no new press for the reveal (GDD-UI-02).
  if (level.exit && touchesExit(hurt, level.exit)) return { ...next, phase: 'clear', buttonsHeld: buttonsDown(input) };
  // GDD-BOS-01, GDD-UI-02: in a boss level the level is clear 1.0 s after the hit that defeats him, as at an exit.
  if (boss?.mode === 'defeated' && boss.age >= BOSS.defeatSteps) return { ...next, phase: 'clear', buttonsHeld: buttonsDown(input) };
  // GDD-BOS-03: and 1.0 s after the hit that defeats La Estrella.
  if (fought && estrellaCleared(fought.estrella)) return { ...next, phase: 'clear', buttonsHeld: buttonsDown(input) };
  // GDD-BOS-04: and 1.0 s after the hit that defeats La Catorce.
  if (train && catorceCleared(train.catorce)) return { ...next, phase: 'clear', buttonsHeld: buttonsDown(input) };
  // GDD-BOS-06: and 1.0 s after the ring that defeats La Ronca.
  if (rung && roncaCleared(rung.ronca)) return { ...next, phase: 'clear', buttonsHeld: buttonsDown(input) };
  // GDD-BOS-05: and 1.0 s after the stomp that defeats Balam.
  if (pounced && balamCleared(pounced.balam)) return { ...next, phase: 'clear', buttonsHeld: buttonsDown(input) };
  return next;
}
