import { describe, expect, it } from 'vitest';
import { LIVES_MAX, TILE } from '../config/tuning';
import type { PlayerInput, PlayerState } from '../sim/movement';
import { startRun, stepRun, type RunState } from '../sim/run';
import { levelById } from './index';
import {
  LAB_5C_BALCONY_COL,
  LAB_5C_BANK,
  LAB_5C_CLIFF,
  LAB_5C_FLOOR_ROW,
  LAB_5C_HILOS,
  LAB_5C_ID,
  LAB_5C_LAJA,
  LAB_5C_LEDGE,
  LAB_5C_LEVEL,
  LAB_5C_POOLS,
  LAB_5C_TWIN,
} from './lab5c';
import { validateLevel } from './validate';

// GDD-WLD-26, GDD-MOV-10, GDD-WLD-24, GDD-WLD-25: 5-1's first rooms over the real level data (L-014), driven by small bots through `stepRun`.
const SURFACE = LAB_5C_POOLS[0].row0 * TILE;
const CLIFF_X = LAB_5C_CLIFF.col * TILE - 6;
const CLIFF_TOP = LAB_5C_CLIFF.row * TILE;
const LEDGE_TOP = LAB_5C_LEDGE.row * TILE;

/** Poncho put down at (x, y) in a fresh run, with the crust broken or whole. */
const at = (x: number, y: number, o: Partial<PlayerState> = {}, broken = false): RunState => {
  const r = startRun(LAB_5C_LEVEL);
  return { ...r, lajasBroken: [broken], player: { ...r.player, x, y, ...o } };
};
const swimmer = { grounded: false, swimming: true } as const;
/** Every state from `r` on, `play` giving each step's input, or null to stop. */
const drive = (r: RunState, play: (r: RunState, step: number) => PlayerInput | null, max = 1500): RunState[] => {
  const states = [r];
  for (let i = 0; i < max; i++) {
    const input = play(states.at(-1)!, i);
    if (input === null) return states;
    states.push(stepRun(states.at(-1)!, input, LAB_5C_LEVEL));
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
  return drive(at(31 * TILE, LAB_5C_FLOOR_ROW * TILE), ({ player: p }, i) => {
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

describe('GDD-WLD-26 lab-5c, the first rooms of 5-1', () => {
  it('GDD-WLD-26 lab-5c is a World 5 test level, 136 x 34, and passes the validator', () => {
    const entry = levelById(LAB_5C_ID)!;
    expect(LAB_5C_ID).toBe('lab-5c');
    expect(entry).toMatchObject({ world: 5, test: true });
    expect([LAB_5C_LEVEL.world.width, LAB_5C_LEVEL.world.height]).toEqual([136, 34]);
    expect(validateLevel(entry)).toEqual([]);
    expect(LAB_5C_LEVEL.abilities).toEqual({ glide: true, wallCling: true, dive: true });
    expect(LAB_5C_LEVEL.exit).toBeUndefined();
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
      expect(end.lajasBroken, `${late}`).toEqual([true]);
      expect(end.player.water, `${late}`).toBe('splash');
      expect(end.lives.lives).toBe(LIVES_MAX);
    }
  });

  it('GDD-WLD-26 La Costra: walking and jumping on the crust does not break it', () => {
    const states = drive(at(28 * TILE, LAB_5C_FLOOR_ROW * TILE), ({ player: p }, i) => (i > 240 ? null : { move: 1, jumpHeld: i % 40 < 12 && (p.grounded || p.vy < 0) }));
    expect(states.at(-1)!.player.x).toBeGreaterThan(LAB_5C_LAJA.col0 * TILE);
    expect(states.at(-1)!.lajasBroken).toEqual([false]);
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
    expect(LAB_5C_POOLS[0].row0 - LAB_5C_LEDGE.row).toBe(5);
    // His hat under, his feet over: level with the bottom of the twin's top row he is 5 under.
    expect(LAB_5C_TWIN.row - LAB_5C_POOLS[0].row0).toBe(4);
    expect(LAB_5C_LEVEL.world.solidTile(LAB_5C_TWIN.col0, LAB_5C_TWIN.row)).toBe(true);
    expect(LAB_5C_LEVEL.world.solidTile(LAB_5C_TWIN.col1, LAB_5C_TWIN.row)).toBe(true);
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
    const states = drive(at((LAB_5C_BALCONY_COL - 6) * TILE, LEDGE_TOP), ({ player: p }) => {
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
    expect(end.player).toMatchObject({ grounded: true, y: LAB_5C_BANK.row * TILE });
    expect(end.player.x).toBeGreaterThan(LAB_5C_BANK.col * TILE);
    expect(end.lives.lives).toBe(LIVES_MAX);
    expect(end.hilosTaken.filter(Boolean).length).toBe(LAB_5C_HILOS.length);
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
