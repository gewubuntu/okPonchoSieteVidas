import { describe, expect, it } from 'vitest';
import { LIVES_MAX, TILE } from '../config/tuning';
import type { PlayerInput, PlayerState } from '../sim/movement';
import { startRun, stepRun as simStepRun, type RunState } from '../sim/run';
import { levelById } from './index';
import {
  LEVEL_5_1_BALCONY_COL,
  LEVEL_5_1_BANK,
  LEVEL_5_1_CLIFF,
  LEVEL_5_1_FLOOR_ROW,
  LEVEL_5_1_HILOS,
  LEVEL_5_1_LAJA,
  LEVEL_5_1_LAST_BANK,
  LEVEL_5_1_LEDGE,
  LEVEL_5_1,
  LEVEL_5_1_POOLS,
  LEVEL_5_1_SKY_HILOS,
  LEVEL_5_1_SILLS,
  LEVEL_5_1_TWIN,
  LEVEL_5_1_WELL,
} from './level5-1';
import { keptRecordProblem, recordName } from './recordFiles';
import { expectReplay, headerFor, tapeOf } from './tape';
import { validateLevel } from './validate';

const tape = tapeOf(simStepRun);
const stepRun = tape.step;

// GDD-WLD-26, GDD-MOV-10, GDD-WLD-24, GDD-WLD-25, GDD-WLD-29: 5-1 over the real level data (L-014), driven by small bots through `stepRun`.
const SURFACE = LEVEL_5_1_POOLS[0].row0 * TILE;
const CLIFF_X = LEVEL_5_1_CLIFF.col * TILE - 6;
const CLIFF_TOP = LEVEL_5_1_CLIFF.row * TILE;
const LEDGE_TOP = LEVEL_5_1_LEDGE.row * TILE;

/** Poncho put down at (x, y) in a fresh run, with the crust broken or whole. */
const at = (x: number, y: number, o: Partial<PlayerState> = {}, broken = false): RunState => {
  const r = startRun(LEVEL_5_1);
  return { ...r, lajasBroken: [broken, false, false, false], player: { ...r.player, x, y, ...o } };
};
const swimmer = { grounded: false, swimming: true } as const;
/** Every state from `r` on, `play` giving each step's input, or null to stop. */
const drive = (r: RunState, play: (r: RunState, step: number) => PlayerInput | null, max = 1500): RunState[] => {
  const states = [r];
  for (let i = 0; i < max; i++) {
    const input = play(states.at(-1)!, i);
    if (input === null) return states;
    states.push(stepRun(states.at(-1)!, input, LEVEL_5_1));
  }
  return states;
};
const hatUnder = (p: PlayerState): number => (p.y - 32 - SURFACE) / TILE;

/**
 * Up the cliff's face as far as one jump and one kick go: runs right from column 31, jumps at `jumpX`, kicks `wait` steps after he meets the
 * cliff, then steers back to it from step `back` on, jump held on (he glides) or not. `then` plays on from the kick's top.
 */
const upTheCliff = (jumpX: number, wait: number, back: number, hold: boolean, then?: (sinceTop: number) => PlayerInput): RunState[] => {
  let met = 0;
  let kicked = -1;
  let top = -1;
  return drive(at(31 * TILE, LEVEL_5_1_FLOOR_ROW * TILE), ({ player: p }, i) => {
    if (kicked >= 0 && (p.grounded || p.swimming)) return null;
    if (kicked < 0) {
      if (p.grounded) return i > 60 ? null : { move: 1, jumpHeld: p.x >= jumpX };
      if (p.x < CLIFF_X - 0.1) return { move: 1, jumpHeld: p.vy < 0 };
      met++;
      if (met <= wait) return { move: 1, jumpHeld: p.vy < -1 };
      if (p.jumpWasHeld) return { move: 1, jumpHeld: false };
      kicked = i;
      return { move: 1, jumpHeld: true };
    }
    if (then && top < 0 && p.vy >= 0) top = i;
    if (then && top >= 0) return then(i - top);
    return { move: i - kicked < back ? -1 : 1, jumpHeld: hold || p.vy < 0 };
  }, 300);
};

/** Sinks at the ledge's edge, opens with his hat `depth` tiles under and goes right once he is out. */
const launch = (depth: number) => {
  let open = false;
  let out = false;
  return drive(at(73 * TILE, SURFACE + 16, swimmer, true), ({ player: p }) => {
    if (p.grounded || (out && p.swimming)) return null;
    if (hatUnder(p) >= depth) open = true;
    if (p.water === 'out') out = true;
    return { move: out ? 1 : 0, jumpHeld: open };
  }, 600).at(-1)!.player;
};

describe('GDD-WLD-26 5-1', () => {
  it('GDD-WLD-26 5-1 is World 5\'s first level, 215 x 51, built ahead of its place, and passes the validator', () => {
    const entry = levelById('5-1')!;
    expect(entry).toMatchObject({ world: 5, name: 'La Boca', test: false, ahead: true });
    expect([LEVEL_5_1.world.width, LEVEL_5_1.world.height]).toEqual([215, 51]);
    expect(validateLevel(entry)).toEqual([]);
    expect(LEVEL_5_1.abilities).toEqual({ glide: true, wallCling: true, dive: true });
    expect(LEVEL_5_1.hilos).toHaveLength(50);
  });

  it('GDD-WLD-26 La Costra: a jump and one kick never reach the top of the cliff', () => {
    let highest = Infinity;
    for (let jumpX = 502; jumpX <= 550; jumpX += 8) {
      for (let wait = 0; wait < 24; wait += 3) {
        for (const back of [0, 8]) {
          for (const hold of [true, false]) {
            const states = upTheCliff(jumpX, wait, back, hold);
            highest = Math.min(highest, ...states.map((r) => r.player.y));
            expect(states.some((r) => r.player.grounded && r.player.y === CLIFF_TOP), `${jumpX} ${wait} ${back} ${hold}`).toBe(false);
          }
        }
      }
    }
    // The kick does carry his feet over its top, too far out to come back: he falls short.
    expect(highest).toBeLessThan(CLIFF_TOP);
  });

  it('GDD-WLD-26 La Costra: the press after that kick dives, breaks the crust and drops him in the water', () => {
    for (const late of [2, 4, 8, 12]) {
      const states = upTheCliff(530, 6, 0, false, (n) => ({ move: 1, jumpHeld: n >= late && n < late + 3 }));
      const end = states.at(-1)!;
      expect(end.lajasBroken, `${late}`).toEqual([true, false, false, false]);
      expect(end.player.water, `${late}`).toBe('splash');
      expect(end.lives.lives).toBe(LIVES_MAX);
    }
  });

  it('GDD-WLD-26 La Costra: walking and jumping on the crust does not break it', () => {
    const states = drive(at(28 * TILE, LEVEL_5_1_FLOOR_ROW * TILE), ({ player: p }, i) => (i > 240 ? null : { move: 1, jumpHeld: i % 40 < 12 && (p.grounded || p.vy < 0) }));
    expect(states.at(-1)!.player.x).toBeGreaterThan(LEVEL_5_1_LAJA.col0 * TILE);
    expect(states.at(-1)!.lajasBroken).toEqual([false, false, false, false]);
  });

  it('GDD-WLD-26 the tunnel: open he stops under the lower roof at its end, let go he goes through', () => {
    const from = at(36 * TILE, 17 * TILE, swimmer, true);
    const open = drive(from, () => ({ move: 1, jumpHeld: true }), 600).at(-1)!;
    expect(open.player.x).toBeLessThan(53 * TILE);
    const shut = drive(from, ({ player: p }) => (p.x > 58 * TILE ? null : { move: 1, jumpHeld: false }), 600);
    expect(shut.at(-1)!.player.x).toBeGreaterThan(58 * TILE);
    expect(shut.length).toBeLessThan(300);
  });

  it('GDD-WLD-26 the mirror room: the twin is as far under the water as the ledge is over it', () => {
    expect(LEVEL_5_1_POOLS[0].row0 - LEVEL_5_1_LEDGE.row).toBe(5);
    // His hat under, his feet over: level with the bottom of the twin's top row he is 5 under.
    expect(LEVEL_5_1_TWIN.row - LEVEL_5_1_POOLS[0].row0).toBe(4);
    expect(LEVEL_5_1.world.solidTile(LEVEL_5_1_TWIN.col0, LEVEL_5_1_TWIN.row)).toBe(true);
    expect(LEVEL_5_1.world.solidTile(LEVEL_5_1_TWIN.col1, LEVEL_5_1_TWIN.row)).toBe(true);
  });

  it('GDD-WLD-26 the mirror room: opening under the twin reaches the ledge, opening above it does not', () => {
    for (const depth of [5.1, 5.5, 5.9]) expect(launch(depth), `${depth}`).toMatchObject({ grounded: true, y: LEDGE_TOP });
    for (const depth of [2, 3, 4, 4.8]) expect(launch(depth).swimming, `${depth}`).toBe(true);
  });

  it('GDD-WLD-26 the mirror room: a hop off the water does not reach the ledge', () => {
    const states = drive(at(73 * TILE, SURFACE + 16, swimmer, true), ({ player: p }, i) => (i > 4 && p.swimming ? null : { move: i > 4 ? 1 : 0, jumpHeld: i >= 2 }), 200);
    expect(states.some((r) => r.player.grounded)).toBe(false);
    expect(Math.min(...states.map((r) => r.player.y))).toBeGreaterThan(LEDGE_TOP);
  });

  it('GDD-WLD-26 the open sky: a dive at each top goes from the balcony to the far bank along the hilos', () => {
    let held = false;
    let tap = -1;
    const states = drive(at((LEVEL_5_1_BALCONY_COL - 6) * TILE, LEDGE_TOP), ({ player: p }) => {
      if (p.grounded && p.y > LEDGE_TOP) return null;
      if (tap >= 0) {
        tap++;
        if (tap === 3) [tap, held] = [-1, false];
        return { move: 1, jumpHeld: tap > 0 };
      }
      if (p.swimming) {
        if (p.vy <= 70) held = true;
        return { move: 1, jumpHeld: held };
      }
      if ((held && p.vy >= -10) || (!held && p.airSteps === 6 && p.dive === undefined)) {
        tap = 0;
        return { move: 1, jumpHeld: !held };
      }
      return { move: 1, jumpHeld: false };
    });
    const end = states.at(-1)!;
    expect(end.player).toMatchObject({ grounded: true, y: LEVEL_5_1_BANK.row * TILE });
    expect(end.player.x).toBeGreaterThan(LEVEL_5_1_BANK.col * TILE);
    expect(end.lives.lives).toBe(LIVES_MAX);
    LEVEL_5_1_HILOS.forEach((h, i) => LEVEL_5_1_SKY_HILOS.includes(h) && expect(end.hilosTaken[i], `${h.col},${h.row}`).toBe(true));
  });

  it('GDD-WLD-26 the way up: a launch from the bottom of the trench goes out through the hole onto the cliff, to the veladora', () => {
    let open = false;
    const states = drive(at(31 * TILE, SURFACE + 16, swimmer, true), ({ player: p, lives }, i) => {
      if (lives.used.size > 0) return null;
      if (i > 180) open = true;
      return { move: open && p.y < 17 * TILE ? 1 : 0, jumpHeld: open && !p.grounded };
    }, 600);
    expect(states.some((r) => r.player.grounded && r.player.y === CLIFF_TOP)).toBe(true);
    expect(states.at(-1)!.lives.used.size).toBe(1);
  });
});

/** The straws' pools' surface, and how many tiles his hat is under it. */
const STRAWS = LEVEL_5_1_POOLS[2].row0 * TILE;
const hatIn = (p: PlayerState, surface: number): number => (p.y - 32 - surface) / TILE;

/**
 * Sinks in the straws' pool `k` from column `col`, Right held (against its right wall) or not, opens with his hat `depth` tiles under and goes
 * right once he is out: 'over' when he stands on the sill or is over it into the next pool, 'straws' when he met them, 'short' back in the same water.
 */
const straw = (k: 0 | 1 | 2, depth: number, col: number, held: boolean): 'over' | 'straws' | 'short' => {
  const pool = LEVEL_5_1_POOLS[2 + k]!;
  let open = false;
  let out = false;
  let r: RunState = { ...at(col * TILE + 8, STRAWS + 16, swimmer), power: 'taco' };
  for (let i = 0; i < 700; i++) {
    const { player: p } = r;
    if (r.popotes!.some((s) => s.broken)) return 'straws';
    if (p.water === 'out') out = true;
    if (out && (p.grounded || p.swimming)) return p.x > pool.col1 * TILE + 10 ? 'over' : 'short';
    if (hatIn(p, STRAWS) >= depth) open = true;
    r = stepRun(r, { move: held || out ? 1 : 0, jumpHeld: open }, LEVEL_5_1);
  }
  return 'short';
};

/** Runs to the well's edge from the third sill, jumps and taps over it, then holds nothing: every state until he has drifted for `after` steps. */
const intoTheWell = (after: number): RunState[] => {
  let t = 0;
  let wet = 0;
  return drive(at(174 * TILE, LEVEL_5_1_SILLS[2].row * TILE), ({ player: p }) => {
    if (p.swimming) return ++wet > after ? null : { move: 0, jumpHeld: false };
    if (p.grounded && p.x < 178 * TILE) return { move: 1, jumpHeld: false };
    t++;
    return { move: p.x < 181 * TILE ? 1 : 0, jumpHeld: t <= 16 || (t > 18 && t <= 20) };
  }, 2000);
};

describe('GDD-WLD-26 5-1, the straws, the well and the way out', () => {
  it('GDD-WLD-26 Los Popotes: too shallow falls short of each sill, a tile deeper or more meets the straws, and between them he is over', () => {
    // The sills are 2, 3 and 4 tiles over the water, the straws' tips 6, 6 and 7. Right held all the way, so he rises along the pool's right wall.
    const rows = ([0, 1, 2] as const).map((k) => [1.5, 2.2, 2.6, 3.2, 3.6, 4, 4.2, 4.6, 5, 5.5, 6, 7].map((d) => straw(k, d, LEVEL_5_1_POOLS[2 + k]!.col1, true)));
    const [no, go, hit] = ['short', 'over', 'straws'] as const;
    expect(rows).toEqual([
      [no, go, go, go, go, go, go, hit, hit, hit, hit, hit],
      [no, no, no, go, go, go, hit, hit, hit, hit, hit, hit],
      [no, no, no, no, no, go, go, go, go, hit, hit, hit],
    ]);
  });

  it('GDD-WLD-26 Los Popotes: opening within 0.15 s of the hilos at that depth clears each sill, from its right wall, and from its middle with Right held', () => {
    ([0, 1, 2] as const).forEach((k) => {
      // The hilos are in the row 4, 5 and 6 under the surface; he takes one once his feet, 2 tiles under his hat, are on it.
      const taken = 2 + k + 0.25;
      expect(LEVEL_5_1_HILOS.filter((h) => h.row === 26 + k && h.col >= LEVEL_5_1_POOLS[2 + k]!.col0 && h.col <= LEVEL_5_1_POOLS[2 + k]!.col1)).toHaveLength(2);
      // He sinks a pixel a step: 9 steps are 9 px.
      const { col0, col1 } = LEVEL_5_1_POOLS[2 + k]!;
      for (const late of [0, 9 / 16]) for (const col of [col1, (col0 + col1) / 2]) expect(straw(k, taken + late, col, true), `${k} ${late} ${col}`).toBe('over');
    });
  });

  it('GDD-WLD-26 the third sill: he lands clear of the bat at every point of its loop, and past the ofrenda too', () => {
    const top = LEVEL_5_1_SILLS[2].row * TILE;
    for (const col of [161, 162, 163, 172, 176, 178]) {
      const states = drive(at(col * TILE + 8, top), (_r, i) => (i < 240 ? { move: 0, jumpHeld: false } : null));
      expect(states, `${col}`).toHaveLength(241);
      expect(states.every((r) => r.phase === 'playing'), `${col}`).toBe(true);
    }
  });

  it('GDD-WLD-26 the third sill: a dive on the bat throws him up to the hilos over it, a jump from the sill does not reach them', () => {
    const over = LEVEL_5_1_HILOS.flatMap((h, i) => (h.row <= 11 && h.col > 160 ? [i] : []));
    expect(over).toHaveLength(3);
    const top = LEVEL_5_1_SILLS[2].row * TILE;
    const jumped = drive(at(167 * TILE, top), ({ player: p }, i) => (i > 60 ? null : { move: 0, jumpHeld: p.vy < 0 || i < 2 })).map((r) => r.player.y);
    expect(Math.min(...jumped) - 32).toBeGreaterThan(12 * TILE);
    // Dropped on it from over its loop, at every start of the loop a seventh of a turn apart.
    let taken = 0;
    for (let clock = 0; clock < 240; clock += 34) {
      const fresh = startRun(LEVEL_5_1);
      let r: RunState = fresh;
      for (let i = 0; i < clock; i++) r = stepRun(r, { move: 0, jumpHeld: false }, LEVEL_5_1);
      const bat = r.enemies[0]!;
      r = { ...r, player: { ...r.player, x: bat.x, y: bat.loop!.y - 24, vy: 480, dive: 5, grounded: false } };
      for (let i = 0; i < 60; i++) r = stepRun(r, { move: 0, jumpHeld: false }, LEVEL_5_1);
      expect(r.enemies[0]!.alive, `${clock}`).toBe(false);
      taken += over.filter((i) => r.hilosTaken[i]).length;
    }
    expect(taken).toBeGreaterThan(0);
  });

  it('GDD-WLD-26 El Pozo: one dive goes through all three crusts and splashes', () => {
    const states = intoTheWell(1);
    expect(states.at(-1)!.lajasBroken).toEqual([false, true, true, true]);
    expect(states.filter((r) => r.player.dive === 1)).toHaveLength(1);
    expect(states.some((r) => r.player.water === 'splash')).toBe(true);
    expect(LEVEL_5_1_WELL.map((l) => l.row)).toEqual([22, 28, 34]);
  });

  it('GDD-WLD-26 the way out: with nothing held the current carries him from the well to under the last chamber, and one launch there puts him on its bank', () => {
    const drifted = intoTheWell(500).at(-1)!;
    // Under the last chamber's water, columns 197 to 202.
    expect(drifted.player.x).toBeGreaterThan(197 * TILE + 6);
    expect(drifted.player.x).toBeLessThan(203 * TILE);
    const states = drive(drifted, ({ phase, player: p }) => (phase !== 'playing' ? null : { move: p.y < LEVEL_5_1_POOLS[5].row0 * TILE ? 1 : 0, jumpHeld: !p.grounded }), 600);
    expect(states.some((r) => r.player.grounded && r.player.y === LEVEL_5_1_LAST_BANK.row * TILE)).toBe(true);
  });
});

/** One player through the whole level with no mistake: every room's own way, `wait` steps later than he could. */
const wholeRun = (wait: number): RunState[] => {
  let room: 'crust' | 'tunnel' | 'mirror' | 'sky' | 'straws' | 'bat' | 'well' | 'out' | 'end' = 'crust';
  let sill = 0;
  let t = 0;
  let tap = -1;
  let held = false;
  /** A jump, and a tap of it again at `press`: a dive. */
  const jumpAndDive = (press: number): boolean => ++t <= 14 || (t > press && t <= press + 2);
  const still = { move: 0, jumpHeld: false } as const;
  const right = { move: 1, jumpHeld: false } as const;
  return drive(startRun(LEVEL_5_1), (r, i) => {
    const { player: p } = r;
    if (r.phase !== 'playing') return null;
    if (i < wait) return still;
    const col = p.x / TILE;
    if (room === 'crust') {
      if (p.swimming) room = 'tunnel';
      else return p.grounded && col < 32 ? right : { move: 0, jumpHeld: jumpAndDive(16) };
    }
    if (room === 'tunnel') {
      if (col < 73) return right;
      if (hatIn(p, SURFACE) < 5.2) return { move: p.vx > 5 ? -1 : 0, jumpHeld: false };
      room = 'mirror';
    }
    if (room === 'mirror') {
      if (!p.grounded) return { move: p.y < 12 * TILE ? 1 : 0, jumpHeld: true };
      room = 'sky';
    }
    if (room === 'sky') {
      if (p.grounded && col >= LEVEL_5_1_BANK.col - 0.5) room = 'straws';
      else if (tap >= 0) {
        if (++tap === 3) [tap, held] = [-1, false];
        return { move: 1, jumpHeld: tap > 0 };
      } else if (p.swimming) {
        if (p.vy <= 70) held = true;
        return { move: 1, jumpHeld: held };
      } else if (!p.grounded && ((held && p.vy >= -10) || (!held && p.airSteps === 6 && p.dive === undefined))) {
        tap = 0;
        return { move: 1, jumpHeld: !held };
      } else return right;
    }
    if (room === 'straws') {
      if (p.grounded && p.y === LEVEL_5_1_SILLS[sill]!.row * TILE) {
        held = false;
        sill++;
      }
      if (sill === 3) room = 'bat';
      else {
        if (p.swimming && hatIn(p, STRAWS) >= [2.6, 3.5, 4.5][sill]!) held = true;
        if (!p.swimming && p.vy > 0) held = false;
        return { move: 1, jumpHeld: held };
      }
    }
    if (room === 'bat') {
      // He waits on the sill's first columns and runs under the bat as it goes up.
      const turn = r.enemies[0]!.loop!.steps % 240;
      if (col > 170) [room, t] = ['well', 0];
      else return col > 162.5 && col < 163.5 && !(turn > 120 && turn < 150) ? still : right;
    }
    if (room === 'well') {
      if (p.swimming) room = 'out';
      else return p.grounded && col < 178 ? right : { move: col < 181 ? 1 : 0, jumpHeld: jumpAndDive(18) };
    }
    if (room === 'out') {
      if (p.grounded) room = 'end';
      else return col < 199 ? still : { move: p.y < LEVEL_5_1_POOLS[5].row0 * TILE ? 1 : 0, jumpHeld: true };
    }
    return right;
  }, 6000);
};

describe('GDD-WLD-26 5-1 from its start to its exit', () => {
  it('GDD-WLD-26 a run with no mistake loses no life, breaks every crust and no straw, and takes under a minute', () => {
    for (const wait of [0, 29, 58, 87, 116, 145, 174, 203, 232]) {
      const states = wholeRun(wait);
      const end = states.at(-1)!;
      expect(end.phase, `${wait}`).toBe('clear');
      expect(end.lives.lives, `${wait}`).toBe(LIVES_MAX);
      expect(end.lajasBroken, `${wait}`).toEqual([true, true, true, true]);
      expect(end.popotes!.some((p) => p.broken), `${wait}`).toBe(false);
      expect(states.length - wait, `${wait}`).toBeLessThan(3600);
    }
  });

  it('GDD-TEC-09 5-1 the run replays from its record', () => {
    const taped = tape.record(() => void wholeRun(0));
    const header = headerFor('5-1', LEVEL_5_1);
    const replayed = expectReplay(taped, header, LEVEL_5_1);
    expect(keptRecordProblem(recordName(header), replayed.text)).toBeNull();
    expect(replayed.firstDiff).toBe(-1);
    expect(replayed.steps).toBe(taped.inputs.length);
    expect(replayed.clearReplay).toBe(replayed.clearTaped);
    expect(replayed.clearReplay).toBe(taped.inputs.length);
  });
});
