// Every gameplay number lives here, each tagged with its GDD ID (GDD-TEC-05).
// Change a number here and in docs/GDD.md in the same commit.
// Units are game pixels (GDD-ART-01: 480 x 270 on screen) and seconds. The vertical axis points down, so rising means negative velocity.

/** GDD-TEC-02: fixed simulation rate. */
export const TICK_HZ = 60;
export const STEP = 1 / TICK_HZ;

/** GDD-ART-01: the screen in game pixels and the tile grid. */
export const BASE_WIDTH = 480;
export const BASE_HEIGHT = 270;
export const TILE = 16;
/** GDD-ART-01: art pixels per game pixel, so the canvas is 1920 x 1080 (BASE_WIDTH * ART_SCALE by BASE_HEIGHT * ART_SCALE). */
export const ART_SCALE = 4;

/** GDD-LIFE-01: lives per world. */
export const LIVES_MAX = 7;

/** GDD-MOV-01 */
export const RUN = {
  maxSpeed: 120,
  groundAccel: 800,
  groundDecel: 1000,
  turnAccel: 1600,
  airAccel: 600,
  airDecel: 300,
} as const;

/** GDD-MOV-02 */
export const JUMP = {
  /** Takeoff speed, upwards. */
  velocity: 410,
  /** Upward speed is multiplied by this when jump is released while rising. */
  cutMultiplier: 0.4,
} as const;

/** GDD-MOV-03 (the stomp bounce buffer arrives with combat). */
export const FORGIVENESS = {
  coyoteSteps: Math.round(0.1 * TICK_HZ),
  bufferSteps: Math.round(0.1 * TICK_HZ),
  /** Corner correction: a head that clips a block corner by this many px or less is nudged around it (px). */
  cornerPx: 4,
} as const;

/** GDD-MOV-04 */
export const GRAVITY = {
  rising: 1500,
  falling: 2250,
  terminalVelocity: 360,
  /** Below this speed magnitude, gravity is scaled by hangMultiplier in both directions. */
  hangSpeed: 40,
  hangMultiplier: 0.5,
} as const;

/**
 * GDD-MOV-07: holding jump while falling caps the fall at `fallSpeed`; not within `stompLockSteps` (150 ms) of a stomp bounce,
 * and only once jump has been held for more than `holdSteps`, the jump buffer (GDD-MOV-03), so a press just before landing
 * stays a buffered jump.
 */
export const GLIDE = { fallSpeed: 70, stompLockSteps: Math.round(0.15 * TICK_HZ), holdSteps: FORGIVENESS.bufferSteps } as const;

/** GDD-WLD-20: a corriente lifts an open poncho: from at most GLIDE.fallSpeed down toward `lift` px/s up at `accel` px/s² (0.25 s from a full glide). */
export const CORRIENTE = { lift: 120, accel: 760 } as const;

/**
 * GDD-MOV-08: pressing toward a wall while falling caps the slide at `slideSpeed`. Jump beside a wall in the air (or within
 * `graceSteps`, the coyote time, of leaving it) kicks away at `kickX` across and `kickY` up, then sideways control is locked
 * for `lockSteps` (120 ms).
 */
export const WALL = { slideSpeed: 60, kickX: 130, kickY: 380, lockSteps: Math.round(0.12 * TICK_HZ), graceSteps: FORGIVENESS.coyoteSteps } as const;

/**
 * GDD-MOV-10: the dive. A press let go within `tapSteps` (0.2 s: a thumb's quick tap on glass is about 0.1 s, and a frame can add to it) in the air, from the `minAirSteps`th step after a take-off or a
 * ledge on, tucks him for `tuckSteps`, then drops him at `speed`. He steers at up to `steer` px/s; his speed across comes down to it at
 * `tuckBrake` px/s² in the tuck, at the air acceleration (GDD-MOV-01) after it. A press while he falls with dry ground less than `dryPx`
 * under his feet stays an early jump (GDD-MOV-03).
 */
export const DIVE = { tapSteps: 12, minAirSteps: 6, tuckSteps: 4, speed: 480, steer: 60, tuckBrake: 1200, dryPx: 30 } as const;

/**
 * GDD-WLD-24: the cenote's fresh water. Shut he brakes at `drag` to the `sink` speed (reached at `sinkAccel` from below it); open he is pushed up at
 * `lift` (and `drag` as well while he still goes down) to at most `riseCap`; across `run` at `runAccel`. Slower than `floatSpeed` he stays at the
 * surface, and from there a press is a jump. In faster than `splashSpeed` is a splash. `cornerPx` is the corner correction of his way up.
 * `current` is how fast 5-1's current carries him across, `flume` how fast 5-3's does. `ojo` is how fast an ojo de agua lifts a shut poncho,
 * against his `sink`. In the salt under the cloud he is pushed up at `saltLift` open, to at most `saltCap`; shut he brakes at `saltDrag`
 * while he goes down and drifts up at `saltRise`; the cloud holds him at `cloudSpeed` or slower.
 */
export const WATER = { sink: 60, sinkAccel: 600, drag: 900, lift: 1500, riseCap: 620, run: 90, runAccel: 600, floatSpeed: 90, splashSpeed: 200, cornerPx: 6, current: 60, ojo: 90, saltLift: 3000, saltDrag: 1500, saltRise: 60, saltCap: 760, cloudSpeed: 250, flume: 150 } as const;

/**
 * GDD-ENM-06: the Jicotea, a sleeping turtle. Her shell is `width` x `height` px and floats with its top `overPx` out of the water. A dive
 * that lands on her drives her down `depth` px in `downSteps` after the step of the blow, she stays `bottomSteps` and is back up in `upSteps`.
 */
export const JICOTEA = { width: 36, height: 14, overPx: 6, depth: 12 * TILE, downSteps: 48, bottomSteps: 15, upSteps: 32 } as const;

/**
 * GDD-MOV-09: on the ground a body steps up and down a sand slope by up to `stepPx` in one step without leaving it; a higher rise is a
 * wall (a slope's high side) and a deeper drop a fall. At the run speed a 45-degree slope rises 2 px a step.
 */
export const SLOPE = { stepPx: 4 } as const;

/** GDD-MOV-06: body hitbox for ground and walls, hurtbox for enemies and hazards, sprite frame. */
export const HITBOX = { width: 12, height: 32 } as const;
export const HURTBOX = { width: 10, height: 30 } as const;
export const SPRITE_FRAME = 48;
/** GDD-ART-04: the run frames play on the ground at `runMinSpeed` px/s or more, one frame for every `runFramePx` px run, `runFrames` of them. */
export const ANIM = { runMinSpeed: 10, runFramePx: 8, runFrames: 4 } as const;

/**
 * GDD-ART-04: Poncho's frames (`frame` game px square, `SPRITE_FRAME`) and which one shows (`src/ui/ponchoPose.ts`). A hit that costs his
 * power shows hurt0 then hurt1 for `hurtSteps`; after a claw swing clawFollow shows for `followSteps`, with swipe2 then swipe3 for
 * `followSwipeSteps`; a fireball spat shows spit0 then spit1 for `spitSteps`, spit1 with flame0 then flame1 for `flameSteps`; a taco or
 * chile eaten shows eat0 then eat1 for `eatSteps`, eat1 with crumbs0 then crumbs1 for `crumbSteps`. In the air: jump0 for `takeoffSteps`
 * from a takeoff, then by his vertical speed (px/s, down positive) jump1 under `riseVy`, apex under `apexVy`, fall0 under `fastFallVy`,
 * else fall1. Landing from a fall at `landMinVy` or faster shows land for `landSteps`. On the ground at `skidMinSpeed` or more against the
 * way he faces he skids. Standing, he blinks for the last `blinkSteps` of every `blinkEvery` and, in Taco or Fuego, glances at the taco for
 * `glanceSteps` of every `glanceEvery`. `reach` is how far each frame's drawing reaches past his body box (game px), behind it, in front,
 * above and below (L-059); only the respawn flip, drawn in the air, may reach below his feet. A pickup shows its next bob frame every
 * `pickup.bobSteps` of the run's clock and its glint (not the Chile Fantasma's, which bobs through its three frames, GDD-PWR-04) for the last `pickup.glintSteps` of every `pickup.glintEvery`; `pickup.reach` is how far
 * its frames reach past its 12 px square at most (L-059), the square's middle on the frame's middle. A taco or chile out of a piñata, standing
 * on its feet, is drawn `reach.below` higher than its square, so no bob frame reaches below its feet.
 */
export const PONCHO_ART = {
  frame: SPRITE_FRAME,
  hurtSteps: [6, 18],
  followSteps: 10,
  followSwipeSteps: [3, 3],
  spitSteps: [2, 8],
  flameSteps: [4, 4],
  eatSteps: [10, 14],
  crumbSteps: [6, 6],
  takeoffSteps: 4,
  riseVy: -120,
  apexVy: 60,
  fastFallVy: 250,
  landSteps: 6,
  landMinVy: 150,
  skidMinSpeed: 40,
  blinkSteps: 6,
  blinkEvery: 180,
  glanceSteps: 40,
  glanceEvery: 360,
  /** GDD-MOV-07, GDD-ART-04: glide0 unfurl snap for 4 steps, then glide1 and glide2 in turn for 8 steps each. */
  glideOpenSteps: 4,
  glideLoopSteps: 8,
  /** GDD-ART-04: on the level clear screen victory0 for 12 steps, victory1 for 5, victory2 for 5, then victory3 and victory2 in turn for 24 steps each. */
  victorySteps: [12, 5, 5],
  victoryPumpSteps: 24,
  reach: {
    idle: { behind: 6, front: 10, above: 3.5, below: 0 },
    run0: { behind: 6, front: 10, above: 4, below: 0 },
    run1: { behind: 6, front: 10, above: 6, below: 0 },
    run2: { behind: 6, front: 10, above: 5, below: 0 },
    run3: { behind: 6.5, front: 10, above: 4.5, below: 0 },
    blink: { behind: 6, front: 10, above: 3.5, below: 0 },
    glance: { behind: 6, front: 10, above: 3, below: 0 },
    jump0: { behind: 11.5, front: 9.5, above: 5.5, below: 0 },
    jump1: { behind: 12, front: 10, above: 6.5, below: 0 },
    apex: { behind: 6, front: 10, above: 5, below: 0 },
    fall0: { behind: 8.5, front: 10, above: 6, below: 0 },
    fall1: { behind: 8, front: 9.5, above: 7.5, below: 0 },
    land: { behind: 12, front: 11, above: 0.5, below: 0 },
    skid: { behind: 7.5, front: 8, above: 3, below: 0 },
    flip0: { behind: 6.5, front: 10.5, above: 5, below: 0 },
    flip1: { behind: 9.5, front: 13.5, above: 2, below: 0 },
    flip2: { behind: 9.5, front: 12, above: 1.5, below: 0 },
    flip3: { behind: 10.5, front: 9, above: 4.5, below: 0 },
    flip4: { behind: 8.5, front: 8.5, above: 4.5, below: 0 },
    flip5: { behind: 11.5, front: 11.5, above: 5.5, below: 0 },
    flip6: { behind: 10, front: 11.5, above: 3.5, below: 0 },
    flip7: { behind: 7, front: 12.5, above: 6.5, below: 0 },
    clawWind: { behind: 13, front: 9, above: 3, below: 0 },
    clawSwipe: { behind: 10.5, front: 14.5, above: 3, below: 0 },
    clawFollow: { behind: 5.5, front: 11.5, above: 3, below: 0 },
    hurt0: { behind: 8, front: 5, above: 5, below: 0 },
    hurt1: { behind: 8, front: 4.5, above: 11, below: 0 },
    eat0: { behind: 6, front: 12, above: 4.5, below: 0 },
    eat1: { behind: 6.5, front: 13, above: 1.5, below: 0 },
    spit0: { behind: 13, front: 8.5, above: 4, below: 0 },
    spit1: { behind: 10.5, front: 10, above: 5, below: 0 },
    glide0: { behind: 13, front: 14, above: 5, below: 0 },
    glide1: { behind: 13, front: 13, above: 4, below: 0 },
    glide2: { behind: 13, front: 13, above: 3.5, below: 0 },
    // GDD-ART-04: the victory frames never mirror, so behind is the frame's left and front its right.
    victory0: { behind: 8.5, front: 9.5, above: 5, below: 0 },
    victory1: { behind: 9.5, front: 8.5, above: 7.5, below: 0 },
    victory2: { behind: 10, front: 10, above: 8, below: 0 },
    victory3: { behind: 9, front: 9.5, above: 10, below: 0 },
  },
  pickup: {
    bobSteps: 8,
    glintEvery: 120,
    glintSteps: 8,
    reach: {
      taco: { behind: 0.5, front: 0.5, above: 0.5, below: 0.5 },
      chile: { behind: 0, front: 0.5, above: 1, below: 1 },
      // GDD-PWR-04: the Chile Fantasma's three bob frames (it has no glint), each lower than the last: the most any of them reaches.
      fantasma: { behind: 0.5, front: 1, above: 1.5, below: 1.5 },
    },
  },
} as const;

/** GDD-WLD-05: a spike tile hurts only in its lower half, the full tile wide, so a graze over the points is safe. */
export const SPIKE = { height: TILE / 2, thorn: 6 } as const;

/** GDD-WLD-29: a popote hurts through its tiles without `rimPx` at each side and the last `tipPx` of its tips, and rings when his body box comes within `ringPx` of that. */
export const POPOTE = { rimPx: 2, tipPx: 3, ringPx: 2 * TILE } as const;

/**
 * GDD-ENM-06: the Dama Blanca, `width` x `height` px. She hears a splash, warns for `hearSteps`, rushes at `speed` px/s to `pastPx` past it,
 * rests `restSteps` and drifts home at `homeSpeed`.
 */
export const DAMA = { width: 22, height: 10, hearSteps: 30, speed: 150, pastPx: 3 * TILE, restSteps: 60, homeSpeed: 40 } as const;

/**
 * GDD-ENM-06: the Anguila, `width` px across. She follows him along the cloud at `speed` px/s; once he has stood still on it for more than
 * `stillSteps` with her under him the mist whirls for `whirlSteps`, then she strikes `height` px up, all the way after `shootSteps`, for
 * `strikeSteps`, and settles for `settleSteps`. A dive through the cloud within `scarePx` of her scares her off for `goneSteps`.
 */
export const ANGUILA = { width: 14, speed: 60, stillSteps: 30, whirlSteps: 30, height: 4 * TILE, shootSteps: 4, strikeSteps: 12, settleSteps: 90, scarePx: 2 * TILE, goneSteps: 180 } as const;

/**
 * GDD-WLD-30: the bell tolls `strokes` times, `beatSteps` apart (a beat at 144 a minute), and a beat after the last the straws fall, `length`
 * px of them, at `speed` px/s. Of a front, every `heardCols`-th column is heard (GDD-AUD-02).
 */
export const LLUVIA = { strokes: 3, beatSteps: 25, speed: 360, length: 24, heardCols: 6 } as const;

/** GDD-LIFE-02: after a life is lost, wait, then respawn; any input skips the wait after a short while. */
export const RESPAWN = {
  delaySteps: Math.round(0.8 * TICK_HZ),
  skipAfterSteps: Math.round(0.3 * TICK_HZ),
  /** Invulnerability after respawning, 2.0 s (GDD-LIFE-02, GDD-CMB-03). */
  invulnerableSteps: Math.round(2.0 * TICK_HZ),
} as const;

/** GDD-WLD-05: an ofrenda checkpoint is one tile wide and two tiles tall, standing on the floor. Touching it activates it. */
export const OFRENDA = { width: TILE, height: 2 * TILE } as const;

/** GDD-WLD-03: the level exit is one tile wide and three tiles tall (16 x 48 px), standing on the floor. Reaching it ends the level. */
export const EXIT = { width: TILE, height: 3 * TILE } as const;

/** GDD-LIFE-03: a veladora pickup is a 12 x 12 px square in the middle of its tile. */
export const VELADORA = { size: 12 } as const;

/**
 * GDD-ART-01, GDD-WLD-04, GDD-LIFE-03, GDD-WLD-05, GDD-PWR-05, GDD-WLD-03: the five shared gameplay prop sprite sheets under
 * `assets/sprites/props/`, their frame sizes in game pixels (art px = frame * ART_SCALE), animation cadences in simulation steps,
 * and exact measured reach past each prop's GDD box in game pixels (`scripts/art/props.test.mjs`, L-059, L-072, L-119). Each world
 * art set (`desierto`, `mercado`, `sierra`) has 3 exit portal frames in `EXIT_LOOKS`.
 */
export const PROPS_ART = {
  hilo: {
    frame: { w: 12, h: 12 },
    phaseSteps: 14,
    staggerSteps: 4,
    phases: 3,
    colours: 5,
    reach: { left: 0, right: 1.5, above: 0.5, below: 0 },
  },
  veladora: {
    frame: { w: 16, h: 16 },
    phaseSteps: 10,
    phases: 3,
    reach: { left: 0, right: 0, above: 1.5, below: 1.5 },
  },
  ofrenda: {
    frame: { w: 24, h: 36 },
    phaseSteps: 10,
    litPhases: 3,
    reach: { left: 1.5, right: 1.5, above: 0, below: 0 },
  },
  pinata: {
    frame: { w: 20, h: 20 },
    phaseSteps: 24,
    staggerSteps: 6,
    phases: 2,
    reach: { left: 1.5, right: 1.5, above: 1.5, below: 0 },
  },
  exit: {
    frame: { w: 32, h: 60 },
    phaseSteps: 12,
    phases: 3,
    worlds: 3,
    reach: { left: 6.5, right: 6.5, above: 11.5, below: 0 },
  },
  // GDD-WLD-05, GDD-ART-06: PR 2 traps & blocks (Option A: Artesanía Viva); every prop sits strictly inside its GDD box.
  spike: {
    frame: { w: 16, h: 8 },
    worlds: 3,
    reach: { left: 0, right: 0, above: 0, below: 0 },
  },
  spring: {
    frame: { w: 16, h: 16 },
    reach: { left: 0, right: 0, above: 0, below: 0 },
  },
  platform: {
    frame: { w: 16, h: 8 },
    reach: { left: 0, right: 0, above: 0, below: 0 },
  },
  crusher: {
    frame: { w: 16, h: 16 },
    reach: { left: 0, right: 0, above: 0, below: 0 },
  },
  door: {
    frame: { w: 16, h: 16 },
    reach: { left: 0, right: 0, above: 0, below: 0 },
  },
  key: {
    frame: { w: 12, h: 12 },
    phaseSteps: 14,
    staggerSteps: 4,
    phases: 3,
    reach: { left: 0, right: 0, above: 0, below: 0 },
  },
  fragile: {
    frame: { w: 16, h: 16 },
    reach: { left: 0, right: 0, above: 0, below: 0 },
  },
  crumble: {
    frame: { w: 16, h: 16 },
    frames: 2,
    reach: { left: 0, right: 0, above: 0, below: 0 },
  },
} as const;

/**
 * GDD-UI-04: the camera stands still while Poncho is inside a dead zone this many px wide, in the middle of the screen. Up and down: on
 * the ground it stands still while his feet are between screen y `bandTop` and `bandBottom` and pans at up to `panSpeed` px/s to the
 * nearer edge; in the air it goes up with him past `airTop`, and in a fall below `bandBottom` it moves at his fall speed plus `leadSpeed`
 * until his feet are at `downFeet`. Never faster than `maxSpeed` px/s. A cut puts his feet at `spawnFeet`; its bottom edge stops
 * `bottomCutPx` above the level's floor line.
 */
export const CAMERA = {
  deadZone: 32,
  bandTop: 116,
  bandBottom: 156,
  airTop: 56,
  panSpeed: 180,
  leadSpeed: 120,
  maxSpeed: 480,
  // GDD-UI-04: in a level with water, where a dive falls at 480 px/s and a launch rises at up to 620, from the salt at up to 760 (Proposed).
  waterMaxSpeed: 780,
  // GDD-UI-04, in the water (Proposed): what he launches at is over him, so once he sinks no faster than `plungeSpeed` his feet are held at `swimFeet`,
  // 12 tiles over his hat in view.
  swimFeet: 224,
  // and afloat at `floatFeet`: the surface at y 152, 118 px of water in view under it (a Dama's lane is 56 under, GDD-ENM-06).
  floatFeet: 168,
  plungeSpeed: 90,
  spawnFeet: 136,
  bottomCutPx: 2,
  // GDD-UI-04, the look-ahead up and down (Proposed): standing this far above (the look-up) or below (the look-down on the ground) where he
  // last stood still starts it; in the look-up his feet are held at `upFeet` (60% of the screen's height), in the look-down at `downFeet`
  // (40%), also where a fall's look-down catches up; `settleSteps` steps standing at one height (within `stillTolerance` px) end it.
  riseTrigger: 32,
  upFeet: 162,
  downFeet: 108,
  settleSteps: 30,
  stillTolerance: 0.01,
  // GDD-UI-04, the look-ahead sideways (Proposed): in a rolling cart the dead zone moves `cartLead` px behind him (his body at 40% of the
  // width, 288 px ahead), grown and shrunk by `cartLeadStep` px a step (120 px/s).
  cartLead: 64,
  cartLeadStep: 2,
} as const;

/**
 * GDD-TEC-03: the ground and decor images drawn are those in the screen at the camera's scroll, widened by `marginTiles` tiles on every
 * side, so a screen shake and the camera's own motion within a frame stay inside it.
 */
export const VIEW = { marginTiles: 2 } as const;

/** GDD-CTL-03: touch buttons, in game pixels except `minCssPx`. */
export const TOUCH = {
  /** Left, right and jump button sizes (jump is larger), and the space around them: the square buttons before 0.14.13, kept for the test fixture `legacyTouchButtons`. */
  size: 40,
  jumpSize: 56,
  margin: 6,
  gap: 4,
  /** A button is never smaller than this on the player's screen, in CSS pixels (GDD-CTL-03). */
  minCssPx: 48,
  /** GDD-UI-02: the pause button in the top-right corner (it grows like the others to 48 CSS px): the square pause button before 0.14.13, kept for `legacyTouchButtons`. */
  pauseSize: 24,
  /** GDD-CTL-03: the touch zones' top line, in game px from the picture's top (its upper third presses nothing). */
  zoneTop: 90,
  /** GDD-CTL-03: a short vibration on every life lost, where the platform supports it, in milliseconds. */
  vibrateMs: 50,
} as const;

/** GDD-CTL-03 "The second step": the round buttons, in CSS px from the safe area's edges (Medium size; approved on the screenshots, user, 2026-12-10). */
export const TOUCH_ROUND = {
  /** The bottom row's centre line, above the screen's bottom edge (raised only as far as keeps Jump's circle inside the safe area, user, 2026-12-12: "Ignore the inset"). */
  rowAbove: 74,
  /** Diameter and centre's distance from the side's safe edge: the move pair from the move side's edge, the rest from the action side's. */
  left: { d: 76, from: 58 },
  right: { d: 76, from: 146 },
  jump: { d: 92, from: 64 },
  /** `up`: how much higher than the row's centre line the centre is. */
  claw: { d: 70, from: 157, up: 8 },
  fuego: { d: 64, from: 236, up: 10 },
  /** The pause button: a square of `size`, `side` from the safe area's right edge and `top` below its top edge. */
  pause: { size: 48, side: 12, top: 10 },
  /** GDD-ENM-04, GDD-CTL-03: the shortest picture, in CSS px, the level validator checks the round buttons on (the band, `buttonBand`). */
  ruleTall: 360,
} as const;

/** GDD-CTL-03 "Slide stick" (0.14.18): the slide stick, in CSS px, so the same on every phone; its times are in steps, sixtieths of a second. */
export const TOUCH_STICK = {
  /** Nothing within this of the centre (the dead zone). */
  deadCss: 14,
  /** Full speed at this from the centre, and beyond. */
  fullCss: 41,
  /**
   * The push between the two: `walkFrom` where the dead zone ends, so Poncho is seen to start, growing evenly to `walkPush` over the first `walkAt`
   * of the way, a walk, and to `topPush` over the rest. Full speed's distance snaps it to 1, so no run is almost full.
   */
  walkFrom: 0.15,
  walkAt: 0.63,
  walkPush: 0.35,
  topPush: 0.85,
  /** Pushed more than this past the centre, the centre follows the thumb, staying this far behind it ("Yes, it follows", user, 2026-12-13). */
  leashCss: 48,
  /** A push, and full speed, is kept until the thumb is this much nearer the centre than where it starts (a third of the way from the dead zone to full speed at most), so neither flickers. */
  holdCss: 3,
  /** Toward the screen's own edge full speed comes at `share` of the centre's distance to it, `min` at least and `fullCss` at most, and the dead zone is half of that, `deadCss` at most. */
  edge: { share: 0.8, min: 6 },
  /** While held, the drawing's centre line is at the landing's height, but between these above the screen's bottom edge (raised with the row): at `max` the demonstration's thumb, the tallest thing drawn, ends 119.5 above it, under Jump's top at 120. */
  heldAbove: { min: 40, max: 97 },
  /** The drawing: a ring `ringD` across at the centre, a rail `railH` tall from the ring to full speed's distance, and a chevron `gap` past that: `chevron` on the side steered to, `chevronIdle`, smaller than the ring, on both sides while nothing steers. */
  ringD: 28,
  railH: 8,
  chevron: { w: 10, h: 24, gap: 6 },
  chevronIdle: { w: 7, h: 14, gap: 6 },
  /** With a finger on the stick, the rail and the chevron of a push, which lie under the thumb, are drawn at this share of themselves; the ring, which the thumb leaves, is not. */
  underThumb: 0.5,
  /**
   * The demonstration: a thumb `thumbR` in radius lands and stays `land` steps, slides right to a walk (`toWalk` steps to `walkCss`, `walk` steps there)
   * and on to full speed (`slide` steps), holds it `hold` steps and is lifted for `lift`; then the same to the left without the walk. In play the left
   * half lands `awayX` further in and `awayY` higher, since the stick is wherever the thumb lands; over the settings it plays `previewX` nearer the screen's edge, clear of the rows.
   */
  demo: { land: 18, toWalk: 10, walk: 28, slide: 16, hold: 42, lift: 12, walkCss: 24, awayX: 160, awayY: 20, previewX: 24, thumbR: 20 },
  /** The player has learned the stick after steering with it for this many steps in all. */
  learned: 45,
  /** Once the player has learned it, the idle drawing fades to `alpha` of itself after `steps` steps in play without a finger on it. */
  rest: { alpha: 0.45, steps: 60 },
} as const;

/** GDD-CTL-02: the gamepad's left stick. */
export const GAMEPAD = {
  /** The share of the stick's push that does nothing (the slide stick's dead zone is `TOUCH_STICK.deadCss`, in CSS px). */
  deadZone: 0.2,
  /** A push past this, along the larger axis, is a direction in the menus. */
  menuThreshold: 0.5,
} as const;

/** GDD-UI-02: the pause menu's rows, in game pixels; each grows so it is never under TOUCH.minCssPx tall. */
export const PAUSE_MENU = { width: 160, rowHeight: 28, top: 136 } as const;

/**
 * GDD-UI-02: the title menu's rows ("Continue" while a run is saved, "Start", "Map", "Settings"), in game pixels; each grows like the pause
 * menu's. The first row's top is 112, right under "Siete Vidas", so the four rows end above the bottom of
 * a landscape phone (34 px each, at 248).
 */
export const TITLE_MENU = { width: 160, rowHeight: 28, top: 112 } as const;

/** GDD-ART-07, GDD-UI-02: Poncho beside the logo on the title: his idle frame at `scale` times his size in the level, its middle at `x` and its feet at `feetY`. */
export const TITLE_PONCHO = { x: 133, feetY: 107, scale: 2 } as const;

/** GDD-ART-07: the title's logo, its picture's top left at (`x`, `y`), and "Siete Vidas" under it, centred on `subtitleX` with its capitals' top at `subtitleTop`. */
export const TITLE_LOGO = { x: 169, y: 21, subtitleX: 266, subtitleTop: 89 } as const;

/**
 * GDD-UI-02, "Loading": the lives of the loading screen lit before the game itself runs (`index.html` lights them: one for the page, one each
 * for Poncho's sheet and the two scripts), and how long a level's files may take before the screen comes up for them (the map's come up at once).
 */
export const LOADING = { pageLives: 4, delayMs: 300 } as const;

/**
 * GDD-UI-02: the results menu's rows ("Next level", "Retry", "Map"), in game pixels; each grows like the pause menu's. The
 * first row's top is 141, under the medal line.
 */
export const RESULTS_MENU = { width: 160, rowHeight: 28, top: 141 } as const;

/**
 * GDD-UI-02: the settings screen, in game pixels. Rows grow like the pause menu's. A volume row has its label `labelInset`
 * from its left edge, "<" and ">" `arrowInset` inside its edges, and its bars (`barWidth` wide, `barGap` apart) ending
 * `barsInset` inside its right edge. Where the rows do not all fit the list scrolls (GDD-UI-02, "Scrolling"): `scrollArrow` is the
 * pale triangle on the title's line (`titleY`), `width` by `height`, its middle `inset` inside the rows' right edge (pointing down) or
 * left edge (pointing up); a tap on it is read in a square of `scrollArrow.tapCssPx` CSS px about it.
 */
export const SETTINGS_MENU = {
  width: 260, rowHeight: 28, top: 62, titleY: 44, labelInset: 20, arrowInset: 11, barWidth: 5, barHeight: 10, barGap: 2, barsInset: 20,
  scrollArrow: { width: 8, height: 5, inset: 8, tapCssPx: 48 },
} as const;

// GDD-UI-06 (placeholder layout): the player chip, a woven tag on the title, where the HUD, hidden there, has its lives row (GDD-ART-07).
// The cloth is `cloth` px high, its top left `left` and `top` px in from the safe area's corner, and under it hangs a row of points, each
// `point` (w wide, h deep), so its width is a whole number of points: the least that leaves `padX` px at each side of the text, and at least
// `minWidth`. The text's capitals start `textTop` px under the cloth's top. It hangs on two threads, each `thread.in` px in from its side,
// from `thread.top`, in the top band's fringe, wherever the safe area puts the tag. A tap is read in at least `tapCssPx` CSS px each way
// about the box (GDD-CTL-03).
export const PLAYER_CHIP = { left: 16, top: 27, cloth: 19, point: { w: 8, h: 4 }, padX: 7, minWidth: 64, textTop: 8, thread: { top: 17, in: 7 }, tapCssPx: 48 } as const;

// GDD-UI-06 (placeholder layout): the player screen's rows have the settings screen's geometry (`SETTINGS_MENU`); the no-server line sits
// `noteGap` px under the last row.
export const PLAYER_MENU = { noteGap: 6 } as const;

/** GDD-CTL-03: the factor each Button opacity step puts on every alpha the touch controls draw (capped at 1); medium is the look as it was. */
export const TOUCH_OPACITY = { low: 0.5, medium: 1, high: 1.5 } as const;

/** GDD-UI-02, GDD-AUD-01: a volume is a whole number of `steps` shares, and starts at `default`. */
export const VOLUME = { steps: 10, default: 10 } as const;

/**
 * GDD-LIFE-05: the "Siete vidas gastadas" screen after the last life waits for a press of any button, but ignores presses for its
 * first `lockoutSteps` (1.0 s).
 */
export const GAME_OVER = { lockoutSteps: Math.round(1.0 * TICK_HZ) } as const;

/** GDD-UI-02: the level clear screen's hilo, time and medal lines appear 0.25, 0.5 and 0.75 s after it comes up. */
export const RESULTS = { revealSteps: [Math.round(0.25 * TICK_HZ), Math.round(0.5 * TICK_HZ), Math.round(0.75 * TICK_HZ)] } as const; // 15, 30, 45
/** GDD-PRG-03: Gold needs every hilo and at most `goldLivesLost` lives lost in the level; the medal colours on the clear screen (GDD-UI-02, placeholders). */
export const MEDAL = { goldLivesLost: 3, colours: { bronze: 0xc7834a, silver: 0xc9cfdc, gold: 0xf2c14e } } as const;

/**
 * GDD-ART-07: the clear screen's block, in game px: the medal, then `columnPx` right of its left the column of lines, a line's text `iconPx`
 * in from the column behind its icon and what a line adds ("New best!") `morePx` after it. The panel moved off Poncho stays `panelEdgePx`
 * inside the screen's edges.
 */
export const RESULTS_BLOCK = { columnPx: 52, iconPx: 16, morePx: 8, panelEdgePx: 5 } as const;

/**
 * GDD-ART-07: the UI's colours, Poncho's own (GDD-ART-03): the outline (`ink`), the panel (`night`), a row not chosen (`navy`), the text and
 * its dimmed and greyed forms, the serape's reds and blues, the logo's shade (`sand`), the weave's tone and the muted serape edge (`quiet*`)
 * of the bars beside the picture in a level, and `orange`.
 */
export const UI_LOOK = {
  ink: '#070509',
  night: '#1D1428',
  navy: '#2D1E39',
  cream: '#F1F3E3',
  dim: '#B9A9B8',
  greyed: '#7D6E86',
  red: '#D23F42',
  crimson: '#823241',
  redLight: '#F2957D',
  blue: '#3F66B1',
  blueDark: '#2C3F7A',
  gold: '#F9D24C',
  sand: '#CD9A86',
  weave: '#2A1C38',
  quietCream: '#8E6A74',
  quietRed: '#5E2738',
  orange: '#E39A5C',
} as const;

/**
 * GDD-ART-07: the UI's sheets (`assets/sprites/ui/`, drawn by `scripts/art/ui.mjs`), each a grid of `frames` frames of `w` by `h` drawing px,
 * `columns` across; a drawing px is 2 x 2 art px, half a game px (GDD-ART-01). The bands tile sideways, the edges downwards and the weave
 * both ways. `life`'s frames are kept and lost, `medal`'s bronze, silver and gold, a row's chosen and other.
 */
export const UI_ART = {
  'band-top': { w: 120, h: 42, frames: 1, columns: 1 },
  'band-bottom': { w: 120, h: 42, frames: 1, columns: 1 },
  'band-bottom-plain': { w: 120, h: 28, frames: 1, columns: 1 },
  logo: { w: 388, h: 128, frames: 1, columns: 1 },
  life: { w: 28, h: 26, frames: 2, columns: 2 },
  medal: { w: 72, h: 92, frames: 3, columns: 3 },
  clock: { w: 24, h: 24, frames: 1, columns: 1 },
  row: { w: 320, h: 48, frames: 2, columns: 1 },
  'row-wide': { w: 520, h: 48, frames: 2, columns: 1 },
  weave: { w: 48, h: 64, frames: 1, columns: 1 },
  edge: { w: 14, h: 20, frames: 1, columns: 1 },
  'edge-quiet': { w: 14, h: 20, frames: 1, columns: 1 },
} as const;

/**
 * GDD-ART-07: the panels the screens stand on, in game px: each `w` wide, centred, its top at `top`, hung between serape bands `band` px tall
 * whose fringe hangs `fringe` px into it and which reach `overhang` px past its sides. A panel with rows ends `band + fringe` px under the last
 * one; the pause's on an upright phone, which shows a prompt in place of the rows, ends as far under the prompt's `gap`. `titleTop` is its title's
 * capitals' top. `dim` is how far the level behind is dimmed, in the panel's own colour. `plate` is a menu row's plate's height, centred on its row.
 */
export const UI_PANEL = {
  band: 14, fringe: 7, overhang: 4, dim: 0.5, plate: 24,
  pause: { w: 200, top: 85, titleTop: 111, prompt: { top: 146, wrap: 184, gap: 11 } }, results: { w: 248, top: 36 }, settings: { w: 268, top: 0 }, gameOver: { w: 260, top: 60, bottom: 210 },
} as const;

/** GDD-ART-07: each medal's three shades, light, base and dark; the base is its colour in `MEDAL.colours`. */
export const MEDAL_ART = {
  shades: {
    bronze: ['#E39A5C', '#C7834A', '#8A4F2C'],
    silver: ['#ECE9F2', '#C9CFDC', '#8287A0'],
    gold: ['#FBE38A', '#F2C14E', '#B07A28'],
  },
} as const;

/**
 * GDD-UI-07: the world map, in game px (y from the screen's top). The stage, a world's backdrop with its levels, ends at `stageBottom`, where
 * a band hangs over the panel. The seven pennants are `w` wide, `gap` apart and centred, `h` long under the band's `top` to where their point
 * starts, the shown world's `chosen` longer; a tap above `tapBottom` and at most `tapSide` beside one is on it. `name` is the world's name's
 * capitals' top, `total` the right end and top of its hilo count. `back` and `play` are the panel's plates; `text` its lines: their left, the
 * tops of the level's name, of the line with hilos, time and medal, and of the lives, `lifeStep` apart.
 */
export const WORLD_MAP = {
  stageBottom: 196,
  pennant: { count: 7, w: 30, gap: 6, top: 12, h: 17, chosen: 5, tapBottom: 44, tapSide: 3 },
  name: 46,
  total: { right: 471, top: 27 },
  back: { x: 14, y: 227, w: 92, h: 28 },
  play: { x: 362, y: 227, w: 104, h: 28 },
  text: { left: 126, name: 221, line: 235.5, lives: 249, lifeStep: 14, icon: 12, gap: 12 },
  prompt: 226,
  /** A stop is `thick` of the world's ground tiles; the medal hangs `medalDrop` under its top, its number's plate `plateDrop`; a tap reaches `tapUp` over it and `tapSide` beside it. */
  stop: { thick: 20, medalDrop: 17, plateDrop: 5, plateH: 13, tapUp: 46, tapSide: 6 },
  /** Where Poncho stands on a stop, as a share of its width, and on a boss's from its left; and how far inside its edges he takes off and lands. */
  stand: { share: 0.47, boss: 24, edge: 8 },
  /** He runs at `speed` px/s, a frame every `stridePx`, and hops `hopPx` high in `hopMs`; a world slides in in `slideMs`. */
  walk: { speed: 190, stridePx: 8, hopMs: 300, hopPx: 20, slideMs: 380 },
  /** The hilo hangs `sag` between two stops, `slack` where it runs off to the next world, tied `tie` under a stop's top and `tieIn` inside its edge. */
  thread: { sag: 9, slack: 2, tie: 7, off: 4, tieIn: 3 },
  /** What is locked is drawn `lockedShare` in `lockedTint`; a locked boss is a shape in `shadow`. */
  lockedTint: '#2D1E39',
  lockedShare: 0.72,
  shadow: '#241A33',
  /**
   * The worlds in order. `sky`: flat bands, each a colour and where it ends. `far` and `mid`: the tops of the backdrop's bands, 28 px over their
   * places in a level. `clouds`: which cloud, its left and top. `margin`: from the screen's edges to the first and last stop, the others evenly
   * between. A stop: the level, its ground tiles across, its top, and its decor (the kind, its middle from the stop's left) or its boss (the
   * middle and foot of the picture, from the stop's left and over its top). The last four are not built: only their names.
   */
  worlds: [
    {
      name: 'Desierto', art: 'desierto', margin: 14, far: 74, mid: 152, sun: { x: 58, y: 50 },
      sky: [['#F4C66E', 57], ['#F9DA8E', 92], ['#FBE7B0', 200]],
      clouds: [{ cloud: 0, x: 66, y: 62 }, { cloud: 1, x: 300, y: 40 }, { cloud: 2, x: 392, y: 62 }],
      stops: [
        { id: '0-1', tiles: 3, top: 124, decor: { kind: 6, x: 34 } },
        { id: '1-1', tiles: 4, top: 112, decor: { kind: 2, x: 50 } },
        { id: '1-2', tiles: 4, top: 126, decor: { kind: 1, x: 52 } },
        { id: '1-3', tiles: 4, top: 108, decor: { kind: 4, x: 50 } },
        { id: '1-4', tiles: 7, top: 122, boss: { x: 74, foot: 46 } },
      ],
    },
    {
      name: 'Mercado', art: 'mercado', margin: 20, far: 56, mid: 120, sun: null,
      sky: [['#86BEE0', 60], ['#A9D3EA', 110], ['#CFE8F1', 200]],
      clouds: [{ cloud: 0, x: 40, y: 40 }, { cloud: 1, x: 330, y: 32 }, { cloud: 2, x: 420, y: 60 }],
      stops: [
        { id: '2-1', tiles: 4, top: 118, decor: { kind: 5, x: 50 } },
        { id: '2-2', tiles: 4, top: 106, decor: { kind: 2, x: 50 } },
        { id: '2-3', tiles: 4, top: 124, decor: { kind: 1, x: 50 } },
        { id: '2-4', tiles: 7, top: 114, boss: { x: 76, foot: 66 } },
      ],
    },
    {
      name: 'Sierra', art: 'sierra', margin: 20, far: 56, mid: 120, sun: null,
      sky: [['#527391', 60], ['#8AA5B8', 110], ['#BFCDD2', 200]],
      clouds: [{ cloud: 0, x: 40, y: 40 }, { cloud: 1, x: 330, y: 44 }, { cloud: 2, x: 380, y: 62 }],
      stops: [
        { id: '3-1', tiles: 4, top: 122, decor: { kind: 1, x: 50 } },
        { id: '3-2', tiles: 4, top: 110, decor: { kind: 4, x: 50 } },
        { id: '3-3', tiles: 4, top: 107, decor: { kind: 0, x: 50 } },
        { id: '3-4', tiles: 7, top: 122, boss: { x: 74, foot: 36 } },
      ],
    },
  ],
} as const;

/** GDD-LIFE-04: with one life left, the last triangle on the HUD grows to `pulseScale` and back every `pulseSteps` (0.8 s). */
export const LAST_LIFE = { pulseSteps: Math.round(0.8 * TICK_HZ), pulseScale: 1.4 } as const;

/** GDD-LIFE-02: the lost triangle on the HUD cracks and fades to an outline in 0.4 s. */
export const LIFE_LOSS = { crackSteps: Math.round(0.4 * TICK_HZ) } as const;

/** GDD-LIFE-02 and GDD-MOV-05: in the last 0.35 s of the wait Poncho drops in 48 px above the respawn point, turning once, and lands feet-first. */
export const FLIP = { steps: Math.round(0.35 * TICK_HZ), height: 48, turns: 1 } as const;

/**
 * GDD-WLD-05: a crumbling tile gives 0.5 s of warning from the step Poncho lands on it, then is gone. In a level whose ledges come back
 * (World 3's) it is whole again 2.0 s after it went (user, 2026-11-10: "Come back after 2 s").
 */
export const CRUMBLE = { warningSteps: Math.round(0.5 * TICK_HZ), returnSteps: Math.round(2 * TICK_HZ) } as const;

/**
 * GDD-WLD-05: a spring launches Poncho upwards at `velocity` (a jump takes off at 410). A jump pressed in the 0.1 s
 * before he lands on it launches him at `boostVelocity` instead.
 */
export const SPRING = { velocity: 480, boostVelocity: 600 } as const;

/** GDD-WLD-05: a moving platform travels back and forth along its path at this speed (px/s) and is a one-way floor. */
export const PLATFORM = { speed: 40 } as const;

/**
 * GDD-WLD-10: awnings. Landing on one with jump held (or pressed in the jump buffer) throws Poncho up at the next of `tiers` (480 is
 * SPRING.velocity, 600 SPRING.boostVelocity) over held rebounds in a row; without, he rebounds at `plainFactor` of his landing speed,
 * or stands on it when that is under `settleSpeed`. A torn awning's plain rebound is at least `tornMinSpeed`. A jump pressed in the
 * `lateSteps` (the jump buffer, 0.1 s) after a plain landing counts as held at it. The cloth is `height` px thick and its top at least
 * `minTopY` (a tier 3 rebound stays on screen). Drawing: it sags `sagPx[tier]` px (0 is a plain rebound) for `sagSteps`, then is
 * `liftPx` above rest for `liftSteps`; a held rebound's sound is raised `reboundSemitones[tier - 1]`.
 */
export const AWNING = {
  tiers: [480, 540, 600],
  plainFactor: 0.5,
  settleSpeed: 150,
  tornMinSpeed: 180,
  lateSteps: FORGIVENESS.bufferSteps,
  height: 8,
  minTopY: 160,
  sagPx: [2, 2, 4, 6],
  sagSteps: 4,
  liftPx: 1,
  liftSteps: 4,
  reboundSemitones: [0, 2, 4],
} as const;

/**
 * GDD-WLD-11: papel picado. A rollo's bundle is a `size` px square by its post; a claw swipe or a fireball that touches it unrolls it
 * at `unrollSpeed` px/s (above RUN.maxSpeed). A cordel's line, which is all of it that collides, is `linePx` thick.
 */
export const ROLLO = { size: 12, unrollSpeed: 160, linePx: 2 } as const;

/**
 * GDD-TEC-04, GDD-WLD-10, GDD-WLD-11: a pit column under a whole awning, a cordel or a rollo whose top is at most `abovePx` (3 tiles)
 * above the ground at the pit's nearer edge does not count towards a gap.
 */
export const COVER = { abovePx: 3 * TILE } as const;

/** GDD-WLD-05: moving blocks travel at this speed (px/s), like the platforms. */
export const BLOCK = { speed: 40 } as const;

/**
 * GDD-WLD-15: a vagoneta (mine cart) is `width` x `height` px, its floor `floorPx` over the rail's ground under its middle. It rolls at
 * `speedLevel` px/s on the level, `speedUp` uphill and `speedDown` downhill, each measured along the rail. A broken end's warning post
 * stands `postTiles` (6) tiles before it; an empty cart is back at its start `returnSteps` (2.0 s) after it reached its rail's end.
 */
export const CART = { width: 32, height: 16, floorPx: 8, speedLevel: 150, speedUp: 120, speedDown: 180, postTiles: 6, returnSteps: Math.round(2.0 * TICK_HZ) } as const;

/**
 * GDD-WLD-19: a liana is `minLength` to `maxLength` px (3 to 5 tiles) from its anchor to its grip, a `grip` x `grip` px box on its end. Held,
 * it swings `arcDeg` (45°) to each side of straight down, there and back in `periodSteps` (2.0 s); a let-go carries at least `minFling`
 * px/s across (half his run speed, the user's 60 px/s); an empty liana is free again `settleSteps` (1.0 s) after the let-go.
 */
export const LIANA = { minLength: 3 * TILE, maxLength: 5 * TILE, grip: 12, arcDeg: 45, periodSteps: Math.round(2.0 * TICK_HZ), settleSteps: Math.round(1.0 * TICK_HZ), minFling: 60 } as const;

/**
 * GDD-WLD-19, GDD-ART-06: the liana's vine is one repeat of `w` x `h` game px (`assets/sprites/selva/liana-vine.png`), a stem 2 px wide
 * between two leaflets, drawn down the liana's length and turned about its anchor; the grip's drawn size is its touch box, `LIANA.grip`.
 */
export const LIANA_ART = { vine: { w: 6, h: 16 } } as const;

/**
 * GDD-WLD-15, GDD-TEC-04: a rail's limits in a level that is not a boss level (GDD-BOS-04). A broken end comes after at least
 * `levelBeforeEnd` tiles of level rail, and a broken rail is at least `minBrokenTiles` tiles long.
 */
export const RAIL_RULES = { levelBeforeEnd: 6, minBrokenTiles: 12 } as const;

/** GDD-CMB-03: a hit that leaves Poncho alive gives 2.0 s of invulnerability and pushes him away from the source (px/s). */
export const HIT = { invulnerableSteps: Math.round(2.0 * TICK_HZ), knockback: 80 } as const;

/** GDD-PWR-02: a taco is a square this many px wide (a pickup sits centred in its tile); one released from a piñata walks at `walkSpeed` px/s. */
export const TACO = { size: 12, walkSpeed: 40 } as const;

/** GDD-PWR-04: the Chile Fantasma lasts `steps` (8 s); its last `warnSteps` (2 s) dim the glow; he runs at up to `runSpeed` px/s. */
export const FANTASMA = { steps: 8 * TICK_HZ, warnSteps: 2 * TICK_HZ, runSpeed: 180 } as const;

/** GDD-WLD-04: a hilo pickup is an 8 x 8 px square in the middle of its tile. A hilo saved in an earlier run is drawn at `savedAlpha` (35 %) opacity. */
export const HILO = { size: 8, savedAlpha: 0.35 } as const;

/** GDD-WLD-05: a key pickup is a square this many px wide, centred in its tile. A door touches Poncho from the side within `doorReachPx`. */
export const KEY = { size: 12, doorReachPx: 1 } as const;

/**
 * GDD-CMB-02: the claw swipe. A press starts a 2-step wind-up, then a 3-step swing that hits a box `reach` px long and
 * `height` px tall, level with the body and starting at the body's front edge. The next swing may start `cooldownSteps`
 * (0.25 s) after the press that started the last one.
 */
export const CLAW = { windupSteps: 2, activeSteps: 3, cooldownSteps: Math.round(0.25 * TICK_HZ), reach: 20, height: 32 } as const;

/**
 * GDD-PWR-03: a salsa fireball. It leaves Poncho's front at `speed` px/s, falls and bounces along the ground so each bounce
 * climbs `bounceHeight` px, and vanishes on a wall, a ceiling, below the level or after `lifeSteps` (3 s). At most
 * `maxActive` exist at once. `size` is the width of its square box and `gravity` how fast it falls (px/s squared).
 */
export const FIREBALL = { speed: 180, bounceHeight: 20, gravity: 1500, lifeSteps: 3 * TICK_HZ, maxActive: 2, size: 6 } as const;

/**
 * GDD-ENM-02: the Alacrán (scorpion) is `width` x `height` px, standing on the ground, and patrols at `speed` px/s.
 */
export const ENEMY = { width: 14, height: 10, speed: 30 } as const;

/** GDD-ENM-02: the cactus buddy is a static, spiky `width` x `height` px enemy standing on the ground. */
export const CACTUS = { width: 12, height: 16 } as const;

/**
 * GDD-ENM-02: the Tlacuache (opossum) is `width` x `height` px, standing on the ground, and walks at `speed` px/s. When
 * Poncho's feet are within `sightY` px of its own, up or down, and his hurtbox centre is up to `sightX` px in front of it, it
 * freezes for `telegraphSteps` (0.5 s, GDD-ENM-01), then charges at `chargeSpeed` px/s. The first stomp makes it play dead for
 * `playDeadSteps` (2.0 s); it twitches in the last `twitchSteps` (0.5 s) of that.
 */
export const TLACUACHE = {
  width: 16,
  height: 10,
  speed: 24,
  sightX: 80,
  sightY: 16,
  telegraphSteps: Math.round(0.5 * TICK_HZ),
  chargeSpeed: 150,
  playDeadSteps: Math.round(2.0 * TICK_HZ),
  twitchSteps: Math.round(0.5 * TICK_HZ),
} as const;

/**
 * GDD-ENM-02: the Zopilote (vulture) is `width` x `height` px. It cruises at `speed` px/s between `range` px either side of
 * its start, bobbing `amplitude` px up and down with a period of `periodSteps` (2.5 s). When Poncho is within `triggerX` px
 * to either side and between 0 and `triggerY` px below it, it freezes for `telegraphSteps` (0.5 s, GDD-ENM-01), then dives
 * at `diveSpeed` px/s to where he was, and climbs back to its cruise line at `returnSpeed` px/s.
 */
export const ZOPILOTE = {
  width: 16,
  height: 10,
  speed: 40,
  range: 48,
  amplitude: 12,
  periodSteps: Math.round(2.5 * TICK_HZ),
  triggerX: 96,
  triggerY: 80,
  telegraphSteps: Math.round(0.5 * TICK_HZ),
  diveSpeed: 150,
  returnSpeed: 60,
} as const;

/**
 * GDD-ENM-02, GDD-ENM-03, GDD-ENM-04, GDD-ART-05: the enemy sprites, World 1's, World 2's and World 3's Murciélago. `frames` is each sheet's frame in game px (a walker's box's middle on the frame's middle
 * column and its feet on the bottom row; the Zopilote's, the Murciélago's and the poof's middle on the frame's middle). A walker shows the next walk frame every
 * `walkPx` px it walks, the Tlacuache the next run frame every `chargePx` px it charges; the Zopilote the next flap every `flapSteps` and the
 * next climb every `climbSteps`; a telegraph flashes red for `flashSteps` and plain for as many (GDD-ENM-01). A Zopilote dives steep while its
 * dive's drop is at least `steepRatio` times its run. The cactus buddy breathes every `dozeSteps`, peeks while Poncho's hurtbox centre is
 * within `peek` px of its box's middle (across and up or down), is alarmed within `alarm` px, and shivers every `shiverSteps`. A defeated
 * enemy shows its squash or hit frame for `defeatSteps`, the hit frame rising `hitRise` px, then the poof's four frames for `poofSteps` each.
 * `reach` is how far each kind's drawing reaches past its box at most, over all its frames, behind it, in front, above and below (L-059):
 * a tail, a claw, a wing, a flower or a spine; a walker never reaches below its feet. A tail, claw or wing beside the box may lie over a wall's
 * face or a slope's sand (user, 2026-11-05: "Allow it, pin it", "Allow beside the body"; checked over the real levels by
 * `scripts/art/enemies1.levels.test.mjs`, and World 2's by `scripts/art/enemies2.levels.test.mjs`). World 2's own pose steps are the last six.
 */
export const ENEMY_ART = {
  frames: { alacran: { w: 24, h: 16 }, zopilote: { w: 32, h: 24 }, cactus: { w: 16, h: 24 }, tlacuache: { w: 28, h: 16 }, paloma: { w: 24, h: 20 }, chapulin: { w: 20, h: 16 }, trompo: { w: 20, h: 20 }, murcielago: { w: 32, h: 24 }, armadillo: { w: 28, h: 16 }, cacomixtle: { w: 24, h: 28 }, rana: { w: 24, h: 20 }, pejelagarto: { w: 32, h: 32 }, tejedora: { w: 20, h: 20 }, mono: { w: 32, h: 36 }, poof: { w: 24, h: 24 } },
  reach: {
    alacran: { behind: 4.5, front: 1.5, above: 3, below: 0 },
    zopilote: { behind: 6, front: 0.5, above: 6.5, below: 3.5 },
    cactus: { behind: 1, front: 1.5, above: 2.5, below: 0 },
    tlacuache: { behind: 5.5, front: 3, above: 0.5, below: 0 },
    paloma: { behind: 3.5, front: 3, above: 6, below: 0 },
    chapulin: { behind: 3.5, front: 2, above: 3.5, below: 0 },
    trompo: { behind: 1, front: 0.5, above: 3.5, below: 0 },
  },
  walkPx: 2,
  chargePx: 5,
  flapSteps: 6,
  climbSteps: 4,
  flashSteps: 4,
  steepRatio: 1.3,
  dozeSteps: 45,
  peek: { x: 64, y: 48 },
  alarm: { x: 28, y: 32 },
  shiverSteps: 4,
  defeatSteps: 8,
  hitRise: 6,
  poofSteps: 4,
  /** GDD-ENM-03 (Proposed): the Paloma's wing clap while it rises shows a new flap frame every `riseFlapSteps`. */
  riseFlapSteps: 4,
  /** GDD-ENM-03 (Proposed): its flap while it hovers, a new frame every `hoverFlapSteps` (World 1's `flapSteps`). */
  hoverFlapSteps: 6,
  /** GDD-ENM-03 (Proposed): hovering, it is drawn `PALOMA.bobPx` lower on every other block of `bobSteps` steps. */
  bobSteps: 15,
  /** GDD-ENM-03 (Proposed): the Chapulín's crouch0/crouch1 chew, a new frame every `chewSteps`, before its telegraph. */
  chewSteps: 3,
  /** GDD-ENM-03 (Proposed): the Trompo's spin shows a new frame every `spinSteps`: a full turn in 4 frames, 12 steps. */
  spinSteps: 3,
  /** GDD-ENM-03 (Proposed): a stunned Trompo's rock in its last `TROMPO.wobbleSteps` shows stunWobble on every other block of `rockSteps` steps. */
  rockSteps: 4,
  /** GDD-ENM-04 (Proposed): the Murciélago shows the next flap frame every `batFlapSteps` of its own steps. */
  batFlapSteps: 5,
  /** GDD-ENM-04 (Proposed): the rolling Armadillo shows the next roll frame every `rollPx` px it rolls, its way. */
  rollPx: 6,
  /** GDD-ENM-04 (Proposed): kicking (`ARMADILLO.kickSteps`), the dazed Armadillo shows dazedKick on every other block of `kickFlipSteps` steps. */
  kickFlipSteps: 4,
  /**
   * GDD-ENM-04 (Proposed): the dazed Armadillo lies facing the wall that stopped it, and is drawn `dazedBack` px back from it: its dazed
   * frames reach that far past its box's front (pinned by `scripts/art/enemies3.test.mjs`), so their front is on its box's front.
   */
  dazedBack: 5,
  /** GDD-ENM-04 (Proposed): the claw rang off the rolling ball: it is drawn white for `rangSteps` steps, the step it rang and the next. */
  rangSteps: 2,
  /** GDD-ENM-04 (Proposed): a riding Cacomixtle shows the next of its two ride frames every `cacomixtleRideSteps` steps of the run's clock. */
  cacomixtleRideSteps: 4,
  /** GDD-ENM-05 (Proposed): a Pejelagarto shows its way up for the first `leapOver` of its leap and its way down for the last. */
  leapOver: 0.36,
  /** GDD-ENM-05 (Proposed): a climbing Tejedora shows the next of her two climbing frames every `weaveSteps` steps. */
  weaveSteps: 8,
  /** GDD-ENM-05 (Proposed): of each swing of a Mono araña from one end to the other, it hangs still for the first `swingStill`, and from `swingKick` its legs go ahead of it. */
  swingStill: 0.15,
  swingKick: 0.6,
} as const;

/**
 * GDD-ENM-03: the Paloma (pigeon) is `width` x `height` px, standing on the ground or a cordel, and walks at `speed` px/s. When Poncho's
 * hurtbox centre is within `sightX` px of it across, on either side, and his feet within `sightY` px of its own, up or down, it freezes for
 * `telegraphSteps` (0.5 s, GDD-ENM-01), flies straight up `riseHeight` px at `riseSpeed` px/s, hovers for `hoverSteps` (1.0 s) bobbing
 * `bobPx` (drawn only), and comes back down at `descendSpeed` px/s.
 */
export const PALOMA = {
  width: 14,
  height: 12,
  speed: 20,
  sightX: 48,
  sightY: 24,
  telegraphSteps: Math.round(0.5 * TICK_HZ),
  riseHeight: 40,
  riseSpeed: 120,
  hoverSteps: Math.round(1.0 * TICK_HZ),
  bobPx: 2,
  descendSpeed: 60,
} as const;

/**
 * GDD-ENM-03: the Chapulín (grasshopper) is `width` x `height` px. It crouches for `crouchSteps` (0.6 s), flashing in the last `flashSteps`
 * (0.5 s, the telegraph of GDD-ENM-01), then hops `hopUp` px/s up and `hopAcross` px/s across the way it faces, falling as Poncho falls
 * (GDD-MOV-04). An awning's top it falls onto throws it up at `awningUp` px/s (the awnings' first tier, GDD-WLD-10) without a crouch.
 */
export const CHAPULIN = { width: 12, height: 10, crouchSteps: Math.round(0.6 * TICK_HZ), flashSteps: Math.round(0.5 * TICK_HZ), hopUp: 300, hopAcross: 60, awningUp: 480 } as const;

/**
 * GDD-ENM-03, GDD-CMB-02: the Trompo (spinning top), the first heavy enemy, is `width` x `height` px, standing on the ground, and spins
 * along at `speed` px/s. A claw swipe or a fireball stuns it for `stunSteps` (1.0 s); it wobbles in the last `wobbleSteps` (0.5 s).
 */
export const TROMPO = { width: 14, height: 14, speed: 70, stunSteps: Math.round(1.0 * TICK_HZ), wobbleSteps: Math.round(0.5 * TICK_HZ) } as const;

/**
 * GDD-ENM-04: the Murciélago (bat) is `width` x `height` px, centred on where it flies. It loops round the middle the level gives, `rx` px
 * across (0 to `maxRx`) and `ry` px up and down (0 to `maxRy`), once every `periodSteps` (4.0 s).
 */
export const MURCIELAGO = { width: 16, height: 10, periodSteps: Math.round(4.0 * TICK_HZ), maxRx: 48, maxRy: 24 } as const;

/**
 * GDD-ENM-05: the Rana de ojos rojos is `width` x `height` px. On each wall it sleeps `sleepSteps` (1.5 s, harmless), is awake `awakeSteps` (0.5 s, its
 * telegraph, GDD-ENM-01) and hops across in `hopSteps`, rising `hopRise` px on the way. Its shaft is `minTiles` to `maxTiles` wide.
 */
export const RANA = { width: 12, height: 10, sleepSteps: 1.5 * TICK_HZ, awakeSteps: TICK_HZ / 2, hopSteps: TICK_HZ / 2, hopRise: TILE, minTiles: 2, maxTiles: 6 } as const;

/**
 * GDD-ENM-05: the Pejelagarto is `width` x `height` px. Rings on the water for `ringSteps` (0.5 s, its telegraph), a leap straight up and back for
 * `leapSteps` (1.5 s), then `underSteps` (1.0 s) under water, its middle `depth` px down. Its leap is `minRise` to `maxRise` px over the water.
 */
export const PEJELAGARTO = { width: 24, height: 10, ringSteps: TICK_HZ / 2, leapSteps: 1.5 * TICK_HZ, underSteps: TICK_HZ, depth: 8, minRise: 3 * TILE, maxRise: 8 * TILE } as const;

/**
 * GDD-ENM-05: the Tejedora is `width` x `height` px. When Poncho's box is in the columns within `sightX` px of her thread, below her, and his
 * head no lower than `sightY` px under its end, it quivers for `quiverSteps` (0.5 s, her telegraph); she drops at `dropSpeed` px/s, hangs for
 * `hangSteps` (1.0 s) and climbs back at `climbSpeed` px/s. Her drop is `minDrop` to `maxDrop` px.
 */
export const TEJEDORA = { width: 12, height: 12, sightX: 2.5 * TILE, sightY: 3 * TILE, quiverSteps: TICK_HZ / 2, dropSpeed: 180, hangSteps: TICK_HZ, climbSpeed: 45, minDrop: 2 * TILE, maxDrop: 8 * TILE } as const;

/** GDD-ENM-05: the Mono araña is `width` x `height` px and hangs from its liana's grip, which it swings on the liana's arc (LIANA). */
export const MONO = { width: 14, height: 20 } as const;

/**
 * GDD-ENM-04: the Armadillo is `width` x `height` px, standing on the ground, walking or rolled up, and walks at `walkSpeed` px/s. When
 * Poncho's hurtbox centre is within `sightX` px of its middle across, either side, and his feet within `sightY` px of its own, it tucks for
 * `tuckSteps` (0.5 s, GDD-ENM-01), flashing red `flashOn` steps and plain `flashOff`, then rolls at `rollSpeed` px/s on the level,
 * `rollDown` downhill and `rollUp` uphill, measured along the ground. A wall leaves it dazed for `dazedSteps` (1.0 s), kicking its feet
 * in the last `kickSteps` (0.5 s, drawn only).
 */
export const ARMADILLO = {
  width: 16,
  height: 12,
  walkSpeed: 20,
  sightX: 80,
  sightY: 24,
  tuckSteps: Math.round(0.5 * TICK_HZ),
  flashOn: 4,
  flashOff: 4,
  rollSpeed: 130,
  rollDown: 160,
  rollUp: 100,
  dazedSteps: Math.round(1.0 * TICK_HZ),
  kickSteps: Math.round(0.5 * TICK_HZ),
} as const;

/** GDD-ENM-04: the Cacomixtle, a ringtail on its own vagoneta (its speeds are the cart's, CART). */
export const CACOMIXTLE = {
  width: 14, height: 14,      // its box, standing in the middle of its cart's floor
  sightX: 200,                // ahead along its rail, by more than 0 and up to this, his hurtbox's centre
  sightY: 64,                 // his feet within this of the cart's floor, up or down
  telegraphSteps: 30,         // 0.5 s, the cart still
  flashOn: 4, flashOff: 4,    // the telegraph's red flash
  jumpPx: 56,                 // GDD-MOV-02: a full jump's peak (measured, src/sim/movement.test.ts 'full jump peaks at 56 px'), for the sight stretch rule
} as const;

/**
 * GDD-BOS-02: Don Zopilote, World 1's boss, a `width` x `height` px box (three times the Zopilote). He laps an ellipse `rx` px either
 * side and `ry` px above and below the middle the level gives in `lapSteps` (4.0 s), dropping a cactus fruit at the lap steps in `dropAt`,
 * then freezes for his telegraph, `telegraphSteps` (0.5 s, GDD-ENM-01). Phases 1 and 3 dive at `diveSpeed` and `fastDiveSpeed` px/s and
 * stick in the sand for `stuckSteps` (1.0 s) and `fastStuckSteps` (0.6 s); phase 2 drops at `dropSpeed` and sweeps the floor at
 * `sweepSpeed`. He climbs back at `climbSpeed`. A hit leaves him hurt for `hurtSteps` (1.0 s); the hit that leaves him none of his
 * `hits` defeats him: he falls at `fallSpeed` and the level is clear `defeatSteps` (1.0 s) after that hit. His body flashes (red in his
 * telegraph, white when hurt or defeated) on for `flashSteps` and off for as many; his wings flap up for `flapSteps` and down for as many.
 */
export const BOSS = {
  width: 48,
  height: 30,
  rx: 152,
  ry: 16,
  lapSteps: Math.round(4.0 * TICK_HZ),
  dropAt: [40, 100, 160, 220],
  telegraphSteps: Math.round(0.5 * TICK_HZ),
  diveSpeed: 180,
  fastDiveSpeed: 300,
  stuckSteps: Math.round(1.0 * TICK_HZ),
  fastStuckSteps: Math.round(0.6 * TICK_HZ),
  dropSpeed: 180,
  sweepSpeed: 150,
  climbSpeed: 120,
  hurtSteps: Math.round(1.0 * TICK_HZ),
  defeatSteps: Math.round(1.0 * TICK_HZ),
  fallSpeed: 120,
  hits: 3,
  flashSteps: 4,
  flapSteps: 8,
} as const;

/** GDD-BOS-02: a cactus fruit is a `size` px square that falls at `fallSpeed` px/s; in phase 3 one that lands lies there for `lieSteps` (3.0 s). */
export const FRUIT = { size: 8, fallSpeed: 120, lieSteps: Math.round(3.0 * TICK_HZ) } as const;

/**
 * GDD-BOS-02: a rock of a boss arena is a `size` px square. A claw swipe knocks it at `knockX` px/s across and `knockY` px/s up; it falls
 * at `gravity` (px/s squared) and is back on its spot `backSteps` (2.0 s) after it breaks.
 */
export const ROCK = { size: 12, knockX: 90, knockY: 150, gravity: 1500, backSteps: Math.round(2.0 * TICK_HZ) } as const;

/**
 * GDD-BOS-03: La Estrella, World 2's boss, a `width` x `height` px box (her clay-pot core). Each array has one entry per phase. She glides
 * along the cable with her box's bottom at `highBottom` at `glideSpeed` px/s, telegraphs for `telegraphSteps` (0.5 s, GDD-ENM-01), drops at
 * `dropSpeed` px/s onto the awning or the floor under her (in a phase whose `tearsAwnings` is true she tears through the awnings to the
 * floor); an awning throws her up at `awningThrow` px/s, the floor holds her for
 * `restSteps` (0.3 s) before she is pulled up at `riseSpeed`. She hangs with her bottom at `lowBottom` for `hangSteps`, swaying `swayPx` to
 * either side on a `swayPeriodSteps` (1.0 s) sine, then is yanked up to `highBottom` at `yankSpeed`. In phase 3 she aims at Poncho, kept
 * between `aimMinX` and `aimMaxX`. A hit leaves her hurt for `hurtSteps` (1.0 s); the last of her `hits` defeats her: she falls at
 * `fallSpeed` and the level is clear `defeatSteps` (1.0 s) after that hit. `cones` are the paper cones she has left after 0, 1, 2 and 3
 * hits. Placeholder drawing: her cones' tips `coneTip` px from her middle (a star about 56 px across), her rope hangs from the cable at
 * `cableY` from a trolley; in her telegraph her body and the trolley shake `shakePx` to either side, flipping every `flashSteps` (her rope
 * has no length up there); her body flashes (red in the telegraph, white hurt or defeated) on for `flashSteps` and off for as many.
 */
export const ESTRELLA = {
  width: 32,
  height: 32,
  highBottom: 40,
  lowBottom: [112, 72, 72],
  glideSpeed: [80, 100, 120],
  telegraphSteps: Math.round(0.5 * TICK_HZ),
  dropSpeed: [300, 300, 360],
  awningThrow: 240,
  tearsAwnings: [false, false, true],
  restSteps: Math.round(0.3 * TICK_HZ),
  riseSpeed: 120,
  hangSteps: [Math.round(2.0 * TICK_HZ), Math.round(1.5 * TICK_HZ), Math.round(1.0 * TICK_HZ)],
  swayPx: [0, 8, 16],
  swayPeriodSteps: Math.round(1.0 * TICK_HZ),
  yankSpeed: 180,
  hurtSteps: BOSS.hurtSteps,
  defeatSteps: Math.round(1.0 * TICK_HZ),
  fallSpeed: 120,
  hits: 3,
  aimMinX: 56,
  aimMaxX: 424,
  cones: [7, 5, 3, 0],
  coneTip: 28,
  cableY: 8,
  shakePx: 2,
  flashSteps: 4,
} as const;

/**
 * GDD-BOS-03: La Estrella's art (`scripts/art/estrella.mjs`, pinned by `scripts/art/estrella.test.mjs`): her frames are `frame` game px square,
 * `columns` across, `looks` of them for each of 0, 1 and 2 hits (`ESTRELLA_LOOKS`), then her four defeat looks; her tejocote's frames (four, a
 * quarter turn on each) are `tejocoteFrame` px square, her trolley's (two) `trolleyFrame` px square with the cable `trolleyCable` px down from
 * the frame's top, its wheel `trolleyWheel` px in radius (a frame for each eighth turn). Her rope starts `ropeFrom` px under the cable, at the
 * trolley's eye, and ends `ropeTie` px under her top cone's tip (`coneTip`), tied into the paper. She shows her landing look, the bottom
 * cones splayed so nothing reaches below her box, from `landLook` px above a surface she drops onto, and in her own rise look (splayed, tassels down) until she is more than that clear of the floor
 * she rises from (the design's proposal, Proposed; her in-air looks reach 14 px below her box). Her defeated pot falls in a look that reaches `fallBelow` px
 * below its box and lies, reaching none, once it is less than that above the floor.
 */
export const ESTRELLA_ART = { frame: 72, columns: 8, looks: 15, tejocoteFrame: 8, trolleyFrame: 16, trolleyCable: 8, trolleyWheel: 3.6, ropeFrom: 2.75, ropeTie: 4, landLook: 14, fallBelow: 2 } as const;

/**
 * GDD-BOS-03: a tejocote, La Estrella's filling, is a `size` px square that rolls along the floor at `rollSpeed` px/s. Each time she thuds on
 * the floor `pairs` of them (one entry per phase) roll out, one each way per pair, a pair every `secondPairSteps` (0.4 s).
 */
export const TEJOCOTE = { size: 8, rollSpeed: 90, secondPairSteps: Math.round(0.4 * TICK_HZ), pairs: [1, 1, 2] } as const;

/**
 * GDD-BOS-04: La Catorce, World 3's boss, a `width` x `height` px box on the shed floor that ignores tiles. Each array has one entry per
 * phase. She runs between `stops` (her middle, x: left, then right) at `speed` px/s, rests `restSteps` at each, then telegraphs for
 * `telegraphSteps` (0.5 s, GDD-ENM-01) before she charges; `shakesHome` says whether her slam starts the home tile on her side. A hit
 * leaves her hurt for `hurtSteps` (1.0 s); the last of her `hits` defeats her, and the level is clear `defeatSteps` (1.0 s) after that
 * hit. The arena's carts come back `cartReturnSteps` (3.0 s) after they leave their rail (a boss's own rule, GDD-BOS-01; the levels'
 * `CART.returnSteps` is 2.0 s). Drawn only: her body flashes (red in the telegraph, white hurt) on for `flashSteps` and off for as many.
 */
export const CATORCE = {
  width: 64,
  height: 32,
  stops: [[80, 400], [80, 400], [32, 448]],
  speed: [80, 110, 150],
  restSteps: [Math.round(3.0 * TICK_HZ), Math.round(1.0 * TICK_HZ), 0],
  telegraphSteps: Math.round(0.5 * TICK_HZ),
  shakesHome: [false, true, true],
  hurtSteps: Math.round(1.0 * TICK_HZ),
  defeatSteps: Math.round(1.0 * TICK_HZ),
  hits: 3,
  cartReturnSteps: Math.round(3.0 * TICK_HZ),
  /** The last `hoistSteps` (0.5 s) of a gone cart's `cartReturnSteps` it is drawn coming down on the hoist's chain, not yet a floor (GDD-BOS-04, "The return"). */
  hoistSteps: Math.round(0.5 * TICK_HZ),
  flashSteps: 4,
} as const;

/**
 * GDD-BOS-04: La Catorce's sprite. Each frame of her sheet is `frameW` x `frameH` game px, her 64 x 32 box `boxX`, `boxY` px into it (its
 * bottom on the frame's bottom); `columns` frames across, her `looks` facing right and then, from a new row, the same looks facing left. In
 * her telegraph her wheels turn a quarter every `spinSteps` steps; in her charge a quarter every `turnPx` px she runs (a wheel 8 px across).
 * She is drawn squashed for `slamSteps` steps after a slam. Defeated, she flashes white for `defeatFlashSteps` steps, is plain for as many,
 * then lies as a wreck: the wreck's lens goes through four looks as her headlamp's cold flame fades to lamp amber (GDD-BOS-04, "Her defeat", the main session's reading,
 * Proposed), `defeatFade` the age each one starts (`wreckCold`, `wreckOut`, `wreckEmber`, then `wreck`; the plain look before ends where the first starts). Her armour's `plume` is
 * `w` x `h` px, its middle `ahead` px ahead of her box's middle (her middle stud's), its foot `rise` px under her box's top, a frame every `steps` steps. Her number plate, which pops off
 * when she is defeated and tumbles to the floor (GDD-BOS-04 and GDD-BOS-02's crown rule, the main session's reading, Proposed): its painted bottom middle on her cab is `plate.x`
 * px from her box's back (facing right) and `plate.y` px under its top (an art test measures both from her drawing), and each frame of its sheet is `plate.w` x `plate.h` px, the
 * turned drawing being 6 across and 11.5 up (12 by 23 drawing px, as an art test pins).
 */
export const CATORCE_ART = {
  frameW: 72,
  frameH: 36,
  boxX: 4,
  boxY: 4,
  columns: 8,
  looks: 52,
  spinSteps: 2,
  turnPx: 2 * Math.PI,
  slamSteps: 4,
  defeatFlashSteps: 4,
  plume: { w: 6, h: 10, ahead: 1.25, rise: 4, steps: 8 },
  defeatFade: [8, 16, 24, 30],
  plate: { x: 9.75, y: 21, w: 12, h: 12 },
} as const;

/**
 * GDD-BOS-04: La Catorce's tells, drawn only (the simulation reads none of them; `src/ui/catorceFx.ts`). At rest a smoke ring leaves her stack
 * every `ringSteps` steps (0.5 s), rises `ringRise` px a step and lives `ringLife` steps, a frame every 20. In her charge a puff leaves it
 * on every chuff, one per turn of her wheels (`chuffPx` of run, four quarter turns of `CATORCE_ART.turnPx`), stays where it left, rises
 * `puffRise` px a step and fades in `puffLife` steps (0.5 s), a frame every 10. Sparks fly under her wheels, a frame every `sparkSteps`
 * steps, centred `sparkBack` px behind each wheel's middle. Her slam throws `brake.count` brake sparks (their launch speeds are a table in
 * `catorceFx.ts`) that live `brake.life` steps under `brake.gravity` px/s squared, and two floor dust puffs, each `dust.gap` px outside her
 * box, drifting outwards `dust.spread` px a step for `dust.life` steps. La purga's steam is `purga.w` x `purga.h` px ahead of her front edge, a
 * frame every `purga.steps` steps; she rocks back `rock.px` px for the first `rock.steps` steps of a telegraph. Her stack's top is `stack.ahead`
 * px ahead of her box's middle and `stack.top` px under its top, and the white studs' overlay is `studs.x`, `studs.y` px into her box (an art
 * test measures the stack and the studs from the drawing). A ring takes a new frame every `ringFrame` steps, a puff every `puffFrame`, a dust
 * cloud every `dustFrame`, and a brake spark dims after `brake.dimAge`; the brake sparks' launch speeds, px/s, are `brake.vx` across (the way she
 * ran) and `brake.vy` up, a table and not chance so a run comes out the same; her wheels' middles are `wheels` px from her box's left, facing
 * right (`WHEELS` of `scripts/art/catorce.mjs`, half; an art test compares them).
 * Her phase 3's turn and the shed's floor (drawn only too): the wheel `stops` are `w` x `h` px chocks on the low rail, the left one's box from
 * `x[0]` and the right one's from `x[1]` across (just outside her box at her phase 1 and 2 stops), their bottom on the floor; the pair of pale
 * sleepers that marks each drop spot is centred on `dropSleepers.x`, its two sleepers `gap` px apart (middle to middle; an art test compares
 * the drawing). On the step phase 3 starts, a brake `shoe` drops from her wheels' middle `shoe.drop` px over the floor to lie on it in
 * `shoe.fallSteps` steps, under her wheels `shoe.wheels` (indexes into `wheels`: the rear and the front). At each slam once a stop is
 * broken, `truss.count` motes of dust leave the roof's tie beam's underside (`truss.y`, which `ROOF` of `scripts/art/sierra-casa.mjs` gives,
 * an art test compares) spread along her box's width, mote i born `truss.dy[i]` px below it, falling `truss.fall[i]` px/s and drifting sideways at
 * `truss.sway[i]` px/s (tables, not chance, so they fall loose and not in a line), are drawn in their second frame from step `truss.frame` and live
 * `truss.life` steps. While a home tile warns, a grain of grit
 * falls from its underside every `grit.every` warning steps, `grit.at[k]` px from its left (the cycle's k-th), at `grit.fall` px/s.
 * Her hits' polish (GDD-BOS-04, "Hit feedback", drawn only, the main session's readings, Proposed): the white `impact` star is `size` px across, at the
 * middle of the overlap of the scoring cart's box and hers, held through the hit-stop and drawn for that frame only (a life of 1 step). On the first step
 * after it the cart bursts: `burst.planks` plank pieces then `burst.nails` nails, piece i thrown `burst.vx[i]` px/s across (negative: to the left, half
 * of them each way) and `burst.vy[i]` px/s up, from the impact's middle, falling at `GRAVITY.falling` up to `GRAVITY.terminalVelocity` as a cart does
 * (GDD-WLD-15) and gone after `burst.life` steps or when they reach the floor; a ring of coal dust on her roof, its middle at the impact's x and its bottom
 * on her drawn top there (`roof[c]`, in game px down from her box's top, for the whole game px column `c` from her back: 64 values, from her rest look facing
 * right, the left-facing frame and the other rest looks giving the same; the column is counted from her back, so from her right edge when she faces left; an
 * art test derives the table from the drawing), and down further by her look's own offset (hurt 0.5, defeated 1), its frame
 * changing every `coal.frame` steps for `coal.life` steps; and `shards.count` shards of the glass of the lamp that goes out, shard i thrown `shards.vx[i]`
 * across and `shards.vy[i]` up under `brake.gravity`, gone after `shards.life` steps or at the floor. The lamp is `lamps[k]` px across from her box's back
 * (rear to front; mirrored when she faces left) and `lampY` px down from its top: `LAMPS` of `scripts/art/catorce.mjs` over 2, those being in her box's
 * drawing px (an art test compares them). Tables, not chance, so no two pieces share both speeds and the burst never forms a row (L-120).
 * Her defeat's sigh (GDD-BOS-04, "Her defeat", the main session's reading, Proposed): a column of white steam rises from her valve, over her middle stud where her armour's plume stands (`CATORCE_ART.plume.ahead` ahead of her middle the way she faces), to the top of the
 * screen. While she is defeated and the run is in play a puff is born on every `steam.every`th step from the first after the hit (`(age - 1) % every` 0, never the hit's step),
 * puff k `steam.dx[k % 8]` px beside that (mirrored when she faces left) and her look's drop under the top of her studs' white overlay (`studs.y`, a px above the studs themselves), rising at
 * `steam.vy[k % 8]` px/s with no gravity, its frame `steam0`, `steam1` and `steam2` from the ages in `steam.frames`; gone once its whole cell is above the screen's top (its bottom y
 * under 0) or after `steam.life` steps. Tables, not chance, so the column never forms a row (L-120).
 * The carts' hoist (GDD-BOS-04, "The return", drawn only, the main session's readings, Proposed; `src/ui/hoist.ts`): a chain hangs from the tie beam's underside (`truss.y`)
 * right over a cart's start and lowers it, for the last `CATORCE.hoistSteps` steps of its return, on the hook of a `slingH` px tall sling (hook and two short chains) whose
 * bottom meets the cart's top; the lift above rest falls with the square of the time left, so it slows as it lands. Once the cart is back the empty sling goes up out of sight
 * in `riseSteps` steps, easing in and out, cut off at the tie beam as it goes through it. `link` is the chain's period in px (a link face-on, then one edge-on, each half of it; an art test compares the drawing).
 */
export const CATORCE_FX = {
  ringSteps: 30, ringLife: 60, ringRise: 0.25, ringFrame: 20,
  chuffPx: 8 * Math.PI, puffLife: 30, puffRise: 0.5, puffFrame: 10,
  sparkSteps: 2, sparkBack: 4,
  brake: { count: 10, life: 24, gravity: 900, dimAge: 10, vx: [60, 90, 120, 150, 75, 135, 45, 165, 105, 130], vy: [150, 120, 90, 60, 135, 105, 180, 75, 165, 95] },
  dust: { life: 24, spread: 0.5, gap: 6, dustFrame: 8 },
  purga: { w: 48, h: 12, steps: 4 },
  rock: { steps: 4, px: 1 },
  stack: { ahead: 18, top: 0 },
  studs: { x: 30, y: 3 },
  wheels: [15, 27.5, 40],
  stops: { x: [40, 432], w: 8, h: 7 },
  dropSleepers: { x: [54.5, 425.5], gap: 8 },
  shoe: { fallSteps: 6, wheels: [0, 2], drop: 4 },
  truss: { y: 45, count: 8, dy: [0, 6, 2, 9, 4, 1, 7, 3], fall: [34, 46, 40, 50, 36, 44, 38, 48], sway: [-4, 3, -2, 4, -3, 2, -4, 3], life: 150, frame: 75 },
  grit: { every: 6, at: [3, 7, 11, 14], fall: 120 },
  impact: { size: 16 },
  burst: { planks: 6, nails: 4, life: 40, vx: [-60, 90, -120, 45, -90, 135, 75, -45, 105, -135], vy: [150, 180, 120, 195, 135, 165, 210, 105, 225, 90] },
  coal: { life: 24, frame: 8 },
  roof: [3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2.5, 3.5, 8.5, 8, 4.5, 4, 4, 8, 6.5, 4, 3.5, 3.5, 3.5, 3.5, 4, 3.5, 3.5, 6, 6.5, 5, 4.5, 4, 4, 4.5, 0.5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.5, 3.5, 3.5, 4, 5.5, 11.5, 12, 12.5, 28.5],
  shards: { count: 3, life: 30, vx: [-50, 25, 70], vy: [120, 165, 95] },
  lamps: [24.5, 33, 41.5],
  lampY: 15,
  steam: { every: 2, vy: [240, 228, 252, 234, 246, 222, 258, 237], dx: [0, -1, 1, -0.5, 1.5, -1.5, 0.5, -1], frames: [0, 10, 25], life: 90 },
  hoist: { slingH: 10, riseSteps: 12, link: 4 },
} as const;

/**
 * GDD-BOS-06: La Ronca, World 5's boss: a bell `width` x `height` px, its lip at `high` when she hangs from her beam, between `minX` and `maxX`
 * across, her clapper's tip `clapper` px under her lip. Arrays have one entry per phase. A launch at `line` px/s or faster at the clapper rings
 * her; slower is a tunk that sends him down at `tunkSpeed`. Phase 1: she follows him at `followSpeed` for `slideSteps`, then plays the next of
 * `attacks`: a telegraph of `telegraphSteps` (0.5 s in every phase, GDD-ENM-01) and a fall to the water in `fallSteps`, whose two waves (`wave`: its size, how far under the
 * water's skin it reaches, its speed) run out while she is wound up in `windSteps`; or the same telegraph, a toll of `tollSteps` and
 * `dazedSteps` stunned; or she comes down to the water in `lowerSteps` and for `sipSteps` sucks in the water down to `sipDeep` at `sipSpeed`, her
 * lip `lip` px high a hit. A ring that ends a phase leaves her hurt for `hurtSteps`. Phase 2: she drinks for `drinkSteps`; after a fall she lies
 * low for `lowSteps`, tolls, and slumps for `slumpSteps`, her lip `slumpUnder` px under the low water, her crown a `crown` px wide floor; a dive on
 * it throws him `throwX`, `throwY` and pours the pool back in `pourSteps`, it stays `openSteps` and runs out in `drainSteps`. Phase 3: everything
 * breaks for `breakSteps` (the banks `breakAtSteps` in), and she waits `waitSteps`. Her bar: the toll, the water's skin drawn down for as long as a telegraph and thrown up in the steps of `boil`, and at `barSteps`
 * the next, her lip trembling for the last telegraph of it; a true ring starts the next bar at once. She drifts a tile in the first
 * `driftSteps`. `peal` rings in a row defeat her. The raft is `raft.width` wide, `raft.over` px out of the water, and sinks in
 * `raft.sinkSteps`. Defeated, the water comes up to `homeSurface` and lifts him at up to `homeLift` px/s; the level is clear after `defeatSteps`.
 */
export const RONCA = {
  width: 64,
  height: 56,
  high: 52,
  clapper: 6,
  minX: 152,
  maxX: 328,
  hits: 3,
  line: [340, 340, 520],
  tunkSpeed: 60,
  followSpeed: 60,
  slideSteps: 60,
  attacks: ['rattle', 'tremble', 'lower'],
  telegraphSteps: Math.round(0.5 * TICK_HZ),
  fallSteps: 12,
  windSteps: 100,
  tollSteps: 20,
  dazedSteps: 100,
  lowerSteps: 30,
  sipSteps: 120,
  sipDeep: 3 * TILE,
  sipSpeed: 90,
  lip: 8,
  wave: { width: 12, height: 16, under: 4, speed: 240 },
  hurtSteps: 60,
  drinkSteps: 90,
  lowSteps: 45,
  slumpSteps: 120,
  slumpUnder: 8,
  crown: 48,
  throwX: 100,
  throwY: 410,
  pourSteps: 45,
  openSteps: 150,
  drainSteps: 60,
  breakSteps: 90,
  breakAtSteps: 30,
  waitSteps: 90,
  barSteps: 100,
  boil: { from: 50, to: 60 },
  driftSteps: 25,
  peal: 3,
  raft: { width: 48, over: 4, sinkSteps: 45 },
  homeSurface: 40,
  homeLift: 240,
  defeatSteps: Math.round(1.0 * TICK_HZ),
} as const;

/**
 * GDD-BOS-05: Balam, World 4's boss. His box is `width` x `height` px on four feet and `tall` while he hangs by his claws. He prowls the floor at
 * `prowlSpeed` px/s (one a phase) between `minX` and `maxX`, marks a hold of `holdSteps`, crouches `crouchSteps`, leaps `leapSteps` and is stuck
 * `stuckSteps` by what he leapt at; from a wall or a liana he comes down to the floor in `dropSteps` after `hangSteps` of that. In phase 3 he
 * tears loose after `ripSteps`, and so he does wherever he charges because nobody held on for `patienceSteps`. `under` is how far under Poncho's
 * feet his claws go into a wall, `wallGap` how far from a wall the middle of him is with his claws in its foot, `stompReach` how far past his
 * top a stomp still counts. `attacks` is phase 1's order. His roar lasts `roarSteps` and lets stones of `stone.size` px fall at `stone.speed`
 * px/s down the chimneys, one each `stone.everySteps`.
 */
export const BALAM = {
  width: 48,
  height: 32,
  tall: { width: 32, height: 60 },
  minX: 40,
  maxX: 440,
  hits: 3,
  wakeSteps: Math.round(1.0 * TICK_HZ),
  prowlSpeed: [50, 60, 70],
  holdSteps: Math.round(0.5 * TICK_HZ),
  crouchSteps: Math.round(0.5 * TICK_HZ),
  leapSteps: Math.round(0.5 * TICK_HZ),
  hangSteps: 8,
  dropSteps: 16,
  stuckSteps: { slash: 210, charge: 180, rush: 0, roar: 180, vine: 210, air: 0, spent: 300 },
  roarSteps: 120,
  ripSteps: 20,
  freeSteps: 20,
  hurtSteps: Math.round(1.0 * TICK_HZ),
  breakAtSteps: 30,
  backSteps: 40,
  patienceSteps: Math.round(4.0 * TICK_HZ),
  under: 20,
  wallGap: 28,
  stompReach: 8,
  attacks: ['slash', 'charge', 'roar'],
  stone: { size: 14, speed: 240, everySteps: 18 },
  defeatSteps: Math.round(1.0 * TICK_HZ),
} as const;

/**
 * GDD-BOS-01: the hit-stop. On the step a hit lands on a boss the scene's loop runs no step for `hurtSteps` (67 ms) after a hit that
 * leaves him hurt and `defeatSteps` (200 ms) after the hit that defeats him, so everything waits and the hit's frame stays on screen.
 */
export const HIT_STOP = { hurtSteps: 4, defeatSteps: 12 } as const;

/**
 * GDD-BOS-01: the screen shake, drawn only: the world is drawn `px` down for `flipSteps` steps, then `px` up for as many, and so on, for
 * `steps` steps from the step the shake starts; a `dying` shake has the size `ceil(px * (1 - age / steps))` instead. La Estrella: landing on
 * an awning, thudding on the floor, the tear, her empty pot reaching the floor at her defeat. Don Zopilote: a dive sticking him in the
 * sand, his body reaching the floor at his defeat (GDD-BOS-02). La Catorce: her slam at a stop in phases 2 and 3, her first charge in phase 3 breaking a wheel stop, and her number plate first touching the floor at her defeat (GDD-BOS-04).
 */
export const SHAKE = {
  flipSteps: 2,
  estrellaAwning: { px: 1, steps: 6, dying: false },
  estrellaFloor: { px: 2, steps: 10, dying: false },
  estrellaTear: { px: 4, steps: 20, dying: true },
  estrellaDefeat: { px: 3, steps: 16, dying: false },
  bossStuck: { px: 2, steps: 10, dying: false },
  bossDefeat: { px: 3, steps: 16, dying: false },
  catorceSlam: { px: 1, steps: 6, dying: false },
  catorceStop: { px: 2, steps: 10, dying: false },
  catorceDefeat: { px: 3, steps: 16, dying: false },
  balamClaws: { px: 2, steps: 10, dying: false },
  balamBreak: { px: 4, steps: 20, dying: true },
  roncaFall: { px: 2, steps: 10, dying: false },
  roncaBreak: { px: 4, steps: 20, dying: true },
} as const;

/** GDD-UI-01: the boss bar at the top middle: the name's middle `nameY` px from the top, and pips `pipSize` px square, `pipGap` apart, their top `pipTop` px from the top. La Ronca hangs there, so hers is one line at the bottom (GDD-BOS-06): its middle at `lowY`, the pips `lowGap` px after the name. */
export const BOSS_BAR = { nameY: 10, pipTop: 18, pipSize: 6, pipGap: 4, lowY: 262, lowGap: 8 } as const;

/**
 * GDD-BOS-02, GDD-ART-01: the size of Don Zopilote's art in game px: one frame of his sheet (`frameW` x `frameH`, `columns` across; his box's
 * middle is the frame's middle), one frame of the fruit sheet (`fruitFrame` square, over its 8 x 8 box), the rock (`rock` square, over its 12 x 12)
 * and one frame of the crown sheet (`crownW` x `crownH`). His head, where the crown starts, is at `headTumble` in the frame he falls in
 * (tumbleA) and at `headLying` in the one he lies in: its middle's x towards the side he faces and its top's y below his middle, in px (an art
 * test measures them from the frames). His lowered wings reach `wingsBelow` px below his box's bottom, his tumbling frames `tumbleABelow` and
 * `tumbleBBelow` px (shown only while he has that much room above the floor); no other frame reaches below it.
 */
export const BOSS_ART = { frameW: 75, frameH: 62, columns: 7, fruitFrame: 9, rock: 13, wingsBelow: 14, tumbleABelow: 7, tumbleBBelow: 12, crownW: 12, crownH: 8, headTumble: { x: 15, y: 4.5 }, headLying: { x: -11, y: 5 } } as const;

/**
 * GDD-BOS-02: his defeat. He tumbles as he falls, turning to the other look every `tumbleSteps`. His crown pops off his head: it moves
 * `crownVx` px/s across, towards the arena's middle, starts `crownVy` px/s up under `crownGravity` (px/s squared), bounces once at
 * `crownBounce` of its speed and rests on the floor; it shows its tilted frame on every other `crownSpinSteps` steps while it is in the air.
 */
export const BOSS_DEFEAT = { tumbleSteps: 6, crownVx: 45, crownVy: 180, crownGravity: 1800, crownBounce: 0.3, crownSpinSteps: 4 } as const;

/**
 * GDD-CMB-01: landing on top of a stompable enemy bounces Poncho up at `bounce` px/s, or at `boostBounce` (the jump
 * velocity) if jump is held or was pressed in the buffer window. A stomp counts if his feet were no more than `tolerance`
 * px below the enemy's top on the step before.
 */
export const STOMP = { bounce: 260, boostBounce: 410, tolerance: 4 } as const;

/**
 * GDD-TEC-04: what the level validator checks. GDD-WLD-03: a level is `minScreens` to `maxScreens` (for its world: 6 in Worlds 0 and 1, 8 from
 * World 2 on, user, 2026-11-04, Worlds 4 and 5 too) screens of BASE_WIDTH wide, has 3 ofrendas,
 * and its gaps never exceed `maxGapTiles` for its world (Worlds 1 and 2 have a limit so far, World 2 a tile more, and the tutorial 0-1, outside the seven worlds, follows World 1: GDD-WLD-01). GDD-ENM-01: no enemy starts
 * closer than 3 tiles to a respawn. GDD-WLD-03: World 3's gaps follow `world3Gap` instead, World 3's gap rule, which World 4's and World 5's levels
 * follow too (Proposed): `base` tiles plus `perDropTile` for each tile the
 * right bank lies below the left, counting at most `maxDropTiles`; `byRise` with the right bank 1, 2 or 3 tiles higher, and no higher rise
 * over a pit; `perMissingRoofTile` off for each tile of headroom over the left bank under `roofTiles`, never under 1, and a headroom under
 * `minHeadroomLevel` not allowed where the gap does not drop. GDD-WLD-24: no current runs faster than `maxCurrent` px/s, either way.
 */
export const LEVEL_RULES = {
  minScreens: 3,
  // GDD-WLD-03: 17 to 51 rows tall (one to three screens); a boss level is one screen tall, 17 rows.
  minRows: 17,
  maxRows: 51,
  maxScreens: { 0: 6, 1: 6, 2: 8, 3: 8, 4: 8, 5: 8 } as Readonly<Record<number, number>>,
  ofrendas: 3,
  maxGapTiles: { 0: 3, 1: 3, 2: 4 } as Readonly<Record<number, number>>,
  world3Gap: { base: 6, perDropTile: 1, maxDropTiles: 8, byRise: [4, 3, 2], roofTiles: 6, perMissingRoofTile: 2, minHeadroomLevel: 4 },
  // A pit that starts with a kick off a wall, `wall` tiles tall at least, at most `back` tiles behind the left bank's edge and within `up` tiles over it (GDD-WLD-03).
  kickGap: { tiles: 10, wall: 4, back: 3, up: 8 },
  // A pit crossed on lianas (GDD-WLD-03), in tiles: from the bank to a grip, `more` than a liana's length to the next and never over `most`, and a bank over his hanging feet by at most `up`, at most `wall` away.
  lianaGap: { bank: 5, more: 5, most: 9, up: 3, wall: 4 },
  // The most a Tejedora's thread ends over the ground (GDD-ENM-05), in px.
  spiderFloor: 2 * TILE,
  // GDD-WLD-20: a corriente's size, in tiles.
  corriente: { minWide: 3, maxWide: 6, minTall: 4, maxTall: 32 },
  enemyClearance: 3 * TILE,
  maxCurrent: 150,
  // GDD-WLD-24: the rows of fresh water over a salt: there a dive goes through the cloud and no fall does.
  freshOverSalt: [3, 5] as const,
} as const;

/**
 * GDD-AUD-02: the land sound needs a fall at `landMinSpeed` px/s or faster. Hilos within `hiloWindowSteps` (0.75 s) of the
 * previous one climb the major scale `hiloScale` (semitones above the root G5, up to the octave), where they stay.
 */
export const SFX = { landMinSpeed: 60, hiloWindowSteps: Math.round(0.75 * TICK_HZ), hiloScale: [0, 2, 4, 5, 7, 9, 11, 12], nearPx: 240 } as const;

/**
 * GDD-BOS-04, GDD-AUD-02: La Catorce's cycle sounds (the main session's readings, Proposed). Her telegraph's whistle is raised `whistleSemitones[phase]` semitones in her phase 1, 2 and 3
 * ("her telegraph whistle a step higher in each phase", a whole tone each), so the ear hears the phase.
 */
export const CATORCE_SFX = { whistleSemitones: [0, 2, 4] } as const;

/** GDD-BOS-06, GDD-AUD-02: La Ronca's sounds (Proposed): the peal's three rings climb a chord to her true note, and she gulps every `gulpSteps` as she drinks. */
export const RONCA_SFX = { pealSemitones: [-7, -3, 0], gulpSteps: 54 } as const;

/**
 * GDD-UI-05: tutorial tips. A tip fades in and out over `fadeSteps` (0.2 s); its highlight pulses every `pulseSteps` (0.8 s), growing
 * by up to `growPx` on each side while its arrow bobs `bobPx`, and stands `marginPx` outside its tiles with dashes of `dashPx` and
 * gaps of `gapPx` and an arrow `arrowPx` wide with its tip `arrowGapPx` above the outline. The text box's top is `boxTop` from the screen's top, with `boxPad` of room above and below
 * the text, wrapped at `wrapPx`. GDD-ART-07: the box reaches `boxSide` past the text's sides, with a red strip `stripPx` wide inside each end.
 */
export const TIPS = { fadeSteps: Math.round(0.2 * TICK_HZ), pulseSteps: Math.round(0.8 * TICK_HZ), growPx: 2, bobPx: 2, marginPx: 2, dashPx: 4, gapPx: 3, arrowPx: 6, arrowGapPx: 6, boxTop: 26, boxPad: 4, boxSide: 8, stripPx: 4, wrapPx: 280 } as const;

/**
 * GDD-ART-06: World 1's backdrop. The clouds scroll at `cloudFactor` of the camera's scroll, the mountains at `mountainFactor` and the far
 * desert strip (the far plants) at `desertFactor`; the sun's centre and size (game px, on the screen) and the rows the layers sit in (game
 * px from the screen's top; the far desert strip runs from `desertTop` to the floor's top at 224).
 */
export const BACKDROP = { cloudFactor: 0.1, mountainFactor: 0.3, sunX: 104, sunY: 36, sunSize: 24, cloudTop: 16, cloudBottom: 88, mountainTop: 92, desertFactor: 0.5, desertTop: 180 } as const;

/**
 * GDD-ART-06: in a level taller than one screen (GDD-UI-04), for every px the camera is above its lowest the far strip and its foot are
 * drawn `far` px lower and the mid strip `mid` px lower; the sky, the sun and the clouds do not move up or down. Every world.
 */
export const BACKDROP_RISE = { far: 0.1, mid: 0.2 } as const;

/**
 * GDD-ART-06: World 5's look: the shares of the camera's scroll its far and near strips of cave move by, and where it stands open the sky and the
 * sunlit wall before it; the dark behind everything; and its net of light: its shares of white in the shade, in the light and deeper down, how
 * deep it reaches under the surface (game px), and how fast its two layers drift (game px a step).
 */
export const CENOTE_ART = { far: 0.3, near: 0.5, sky: 0.2, rim: 0.5, dark: 0x0b1f26, net: { shade: 0.16, light: 0.2, deep: 0.08, top: 5, reach: [26, 58], drift: [0.05, -0.035] } } as const;

/**
 * GDD-ENM-06, GDD-ART-06: World 5's animals' sheets, game px. Each frame's size and where in it the thing the rules know stands: the Jicotea's shell's top left, the Dama's
 * middle, the cloud's line under the Anguila, her snout's tip when she strikes. `nodSteps`, how long a sleeping Jicotea holds her head up and down; `swimSteps`, a Dama's
 * strokes at home and in her rush; `windSteps`, the Anguila's.
 */
export const CENOTE_ANIMALS = {
  jicotea: { w: 56, h: 32, x: 8, y: 8, nodSteps: 90 },
  dama: { w: 48, h: 28, x: 24, y: 14, swimSteps: [14, 3], hearSteps: 6 },
  anguila: { w: 52, h: 16, x: 26, y: 8, windSteps: 9 },
  strike: { w: 24, h: 76, x: 12, y: 2.5, windSteps: 4 },
} as const;

/** GDD-BOS-06, GDD-ART-06: La Ronca's sheets, game px: each frame's size and where in it the middle of her mouth is, at the bottom of her lip. She leans in strips `strip` tall. */
export const RONCA_ART = { bell: { w: 72, h: 58, x: 36, y: 56, strip: 2 }, clapper: { w: 16, h: 13, x: 8, y: 6 } } as const;

/** GDD-ART-06: the frame every decor sheet's items are drawn in, game px (World 1's plants' frame), each item bottom-aligned and centred. */
export const DECOR_FRAME = { w: 16, h: 40 } as const;

/** GDD-ART-06: World 1's plants in the order of their kind (nopal, cholla, biznaga, palm yucca, ocotillo, agave, flowers), their size in game px. */
export const PLANTS = [
  { name: 'nopal', w: 16, h: 16 },
  { name: 'cholla', w: 12, h: 20 },
  { name: 'biznaga', w: 10, h: 10 },
  { name: 'palmYucca', w: 14, h: 36 },
  { name: 'ocotillo', w: 16, h: 40 },
  { name: 'agave', w: 16, h: 12 },
  { name: 'flowers', w: 12, h: 8 },
] as const;

/**
 * GDD-ART-06: how the backdrop is put together from `scripts/art/desert.mjs` (the numbers are checked against it in
 * `scripts/art/desert.test.mjs`). The sky's first three bands are drawn as flat colours, each ending `skyEnds` art px from the top (its
 * dither strip, `stripArt` px tall, is a small image over its last rows); the horizon band is the camera's background colour. The sun's
 * image reaches `sunHalf` game px from its centre. Each cloud is an image at `clouds` (game px in the cloud layer, with its size). The
 * mountains' ridge band is `mountainBandArt` art px tall, and below it the foot is drawn flat in `footColour`. The far desert strip is
 * `desertBandArt` art px tall (game y `BACKDROP.desertTop` to 224).
 */
export const BACKDROP_ART = {
  skyBands: [0xe39a48, 0xedb15a, 0xf4c66e, 0xf9da8e],
  skyEnds: [200, 340, 480],
  stripArt: 2,
  sunHalf: 19,
  clouds: [
    { x: 38, y: 55 },
    { x: 140, y: 21 },
    { x: 272, y: 17 },
    { x: 402, y: 61 },
  ],
  mountainBandArt: 488,
  desertBandArt: 176,
  footColour: 0x3a4580,
} as const;

/**
 * GDD-ART-06: World 2's (Mercado) backdrop and decor, from `scripts/art/mercado.mjs`, put together as World 1's: the clouds scroll at
 * `cloudFactor` of the camera's scroll, the far hill town at `farFactor` and the mid rooftops at `midFactor` (World 1's shares). The
 * sky's bands are flat colours (`skyBands`), the first two ending `skyEnds` art px from the top with a dither strip of `stripArt` px; the
 * last is the camera's background. There is no sun. Each cloud is an image at `clouds` (game px). The far band is `farBandArt` art px
 * tall from game y `farTop`, with the flat foot in `footColour` below it; the mid band (the boss arena's plaza in its place) is
 * `midBandArt` art px tall from `midTop` (down to the floor's top at 224). `decor` are the market's seven things (maceta de talavera,
 * bugambilia, huacal de fruta, ollas de barro, farol, rebozos, letrero de lotería), their size in game px, placed by World 1's plant rule.
 */
export const MERCADO = {
  cloudFactor: 0.1,
  farFactor: 0.3,
  midFactor: 0.5,
  skyBands: [0x86bee0, 0xa9d3ea, 0xcfe8f1],
  skyEnds: [240, 440],
  stripArt: 2,
  clouds: [
    { x: 72, y: 20 },
    { x: 227, y: 20 },
    { x: 396, y: 48 },
  ],
  farTop: 84,
  farBandArt: 464,
  midTop: 148,
  midBandArt: 304,
  footColour: 0x4e4a78,
  decor: [
    { name: 'maceta', w: 10, h: 12 },
    { name: 'bugambilia', w: 16, h: 20 },
    { name: 'huacal', w: 14, h: 10 },
    { name: 'ollas', w: 14, h: 14 },
    { name: 'farol', w: 8, h: 40 },
    { name: 'rebozos', w: 16, h: 24 },
    { name: 'loteria', w: 12, h: 16 },
  ],
} as const;

/**
 * GDD-ART-06: World 3's (Sierra) backdrop and decor for the canyon, from `scripts/art/sierra.mjs`, put together as World 2's: the clouds
 * scroll at `cloudFactor` of the camera's scroll, the far ranges at `farFactor` and the canyon's far wall at `midFactor`. The sky's grey-blue
 * bands are flat colours (`skyBands`), the first two ending `skyEnds` art px from the top (y 60 and 110) with a dither strip of `stripArt`
 * px; the last is the camera's background. No sun. Each of the three streaks of cloud is an image at `clouds` (game px), on the sky's top
 * band, clear of the lives and the hilo counter. The far band is `farBandArt` art px tall from game y `farTop`, with the flat foot in
 * `footColour` (pine deep) below it; the mid band is `midBandArt` art px tall from `midTop` (down to the floor's top at 224). `decor` is the
 * pine-oak forest's seven kinds (pino, encino, madroño, maguey, sotol, tocón, zacatón), their size in game px, placed by World 1's plant rule.
 */
export const SIERRA = {
  cloudFactor: 0.1,
  farFactor: 0.3,
  midFactor: 0.5,
  skyBands: [0x527391, 0x8aa5b8, 0xbfcdd2],
  skyEnds: [240, 440],
  stripArt: 2,
  clouds: [
    { x: 118, y: 24 },
    { x: 206, y: 46 },
    { x: 292, y: 30 },
  ],
  farTop: 84,
  farBandArt: 464,
  midTop: 148,
  midBandArt: 304,
  footColour: 0x24403a,
  decor: [
    { name: 'pino', w: 16, h: 40 },
    { name: 'encino', w: 16, h: 28 },
    { name: 'madrono', w: 14, h: 24 },
    { name: 'maguey', w: 16, h: 12 },
    { name: 'sotol', w: 10, h: 32 },
    { name: 'tocon', w: 14, h: 8 },
    { name: 'zacaton', w: 12, h: 8 },
  ],
} as const;

/**
 * GDD-ART-06: the mine's backdrop and decor (3-2 La Mina, underground), from `scripts/art/sierra-mina.mjs`, at the canyon's shares of the
 * camera's scroll. The sky slot is the rock: the roof band in gallery deep (`skyBands[0]`) to `skyEnds` art px from the top (y 40) under a
 * dither strip of `stripArt` px, gallery base below it (the camera's background). No sun and no clouds. The far band (the old workings) is
 * `farBandArt` art px tall from game y `farTop`, with the flat foot in `footColour` (gallery deep: a pit is a black shaft) below it; the mid
 * band (the timbering) is `midBandArt` art px tall from `midTop` (down to the floor's top at 224). `decor` is the mine's seven kinds (ore
 * heap, timber stack, barrel, pick and shovel, ore bucket, lantern on a peg post, ore sacks), their size in game px, placed by World 1's
 * plant rule.
 */
export const SIERRA_MINA = {
  cloudFactor: 0.1,
  farFactor: 0.3,
  midFactor: 0.5,
  skyBands: [0x221d2e, 0x3d3650],
  skyEnds: [160],
  stripArt: 2,
  farTop: 40,
  farBandArt: 640,
  midTop: 100,
  midBandArt: 496,
  footColour: 0x221d2e,
  decor: [
    { name: 'mena', w: 14, h: 8 },
    { name: 'vigas', w: 16, h: 10 },
    { name: 'barril', w: 10, h: 12 },
    { name: 'pico', w: 12, h: 16 },
    { name: 'cubeta', w: 10, h: 10 },
    { name: 'linterna', w: 8, h: 24 },
    { name: 'costales', w: 14, h: 10 },
  ],
} as const;

/**
 * GDD-ART-06: the engine shed's back wall (3-4 La Casa de Máquinas, La Catorce's arena), from `scripts/art/sierra-casa.mjs`: one image the
 * screen's width in the mid band, from game y `midTop` (0) down to the floor's top at 224 (`midBandArt`, 896 art px), see-through in its
 * three arches. The sky and the far strip are the canyon's (`SIERRA`), with no clouds (the wall would hide them), the ground sheet and the decor
 * the mine's (`SIERRA_MINA`).
 */
export const SIERRA_CASA = { midTop: 0, midBandArt: 896 } as const;

/**
 * GDD-ART-06: the heights' look (3-3 Las Cumbres), from `scripts/art/sierra-cumbres.mjs`: the canyon's sky, ground sheet and decor, its
 * own far strip (`far-cumbres.png`) and mid strip (`mid-cumbres.png`) in the canyon's bands, the canyon's three streaks of cloud and a
 * fourth, a low bank (`cloud-3.png`, 98 x 10 game px, measured: `CUMBRES_BANK`), and the flat foot in peak shade (#5B7067), hazier than
 * the canyon's pine deep so the heights read as higher.
 */
export const SIERRA_CUMBRES = {
  clouds: [
    { x: 118, y: 24 },
    { x: 206, y: 46 },
    { x: 292, y: 30 },
    { x: 148, y: 96 },
  ],
  footColour: 0x5b7067,
} as const;

/**
 * GDD-ART-06: World 4's (Selva) backdrop and decor for 4-1 Las Ruinas, from `scripts/art/selva.mjs`, put together as World 3's: the clouds
 * scroll at `cloudFactor` of the camera's scroll, the far ruins at `farFactor` and the jade forest and dark ruins of the middle distance at
 * `midFactor`. The sky's dusky rose, amber and apricot bands are flat colours (`skyBands`), the first two ending `skyEnds` art px from the
 * top (y 60 and 110) with a dither strip of `stripArt` px; the last is the camera's background. The low sun is an image (`sun.png`) fixed
 * with the sky, `half` game px either side of its centre at (`x`, `y`), on the left where the light comes from. Each of the three thin
 * streaks of cloud is an image at `clouds` (game px), on the sky's top band, clear of the lives and the hilo counter. The far band is
 * `farBandArt` art px tall from game y `farTop`, with the flat foot in `footColour` (abyss) below it; the mid band is `midBandArt` art
 * px tall from `midTop` (down to the floor's top at 224). `decor` is the ruins' seven kinds (chicozapote, palma, platanillo, helecho,
 * sillar caído, costilla de Adán, cascajo), their size in game px.
 */
export const SELVA = {
  cloudFactor: 0.1,
  farFactor: 0.3,
  midFactor: 0.5,
  skyBands: [0x936069, 0xde8448, 0xfccc90],
  skyEnds: [240, 440],
  stripArt: 2,
  sun: { x: 80, y: 90, half: 13 },
  clouds: [
    { x: 144, y: 28 },
    { x: 243, y: 48 },
    { x: 310, y: 20 },
  ],
  farTop: 84,
  farBandArt: 464,
  midTop: 92,
  midBandArt: 528,
  footColour: 0x182427,
  decor: [
    { name: 'chicozapote', w: 16, h: 40 },
    { name: 'palma', w: 16, h: 30 },
    { name: 'platanillo', w: 12, h: 22 },
    { name: 'helecho', w: 16, h: 11 },
    { name: 'sillar', w: 16, h: 8 },
    { name: 'costilla', w: 14, h: 16 },
    { name: 'cascajo', w: 12, h: 6 },
  ],
} as const;
