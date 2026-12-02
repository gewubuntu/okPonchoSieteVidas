// Poncho's forward serape wingsuit glide frames (GDD-MOV-07, GDD-ART-04, GDD-ART-05): 3 frames facing right, pitched belly-down,
// his serape inflated into a cel-shaded airfoil wingsuit with trailing fringe and paws gripping the wing corners.
// `glide0` is the 1-frame unfurl snap; `glide1` and `glide2` form the 2-frame wind-ripple loop.
import { COLOURS } from '../poncho-pixels.mjs';
import { Grid } from '../raster.mjs';
import { check, pose, POSE_FRAME } from './rig.mjs';

export { POSE_FRAME };

export const LOOKS = ['glide0', 'glide1', 'glide2'];

const C = COLOURS;
const OUTLINE = C['#'];
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Extract Poncho's exact head + ears + sombrero from rig.mjs without touching rig.mjs. */
function extractHeadHat(tilt = 0, hatDx = 0, hatDy = 0, face = 'normal') {
  const raw = pose({ head: { dy: -22 }, hat: { tilt, dx: hatDx, dy: hatDy }, face });
  const out = new Grid(POSE_FRAME.w, POSE_FRAME.h);
  for (let y = 0; y < 58; y++) {
    for (let x = 0; x < POSE_FRAME.w; x++) {
      const c = raw.get(x, y);
      if (c) out.set(x, y + 22, c);
    }
  }
  return out;
}

/** Paint a smooth tapered polyline tube into a local Map<key, colour> with upper-left lighting. */
function paintTube(local, pts, rStart, rEnd, { litCol = C.f, midCol = C.s, darkCol = C.F, tipCream = 0 } = {}) {
  const segs = pts.slice(1).map((b, i) => ({ a: pts[i], b }));
  let total = 0;
  for (const s of segs) {
    s.from = total;
    s.len = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
    total += s.len;
  }
  const L = [-Math.SQRT1_2, -Math.SQRT1_2];
  for (let y = 1; y < POSE_FRAME.h - 1; y++) {
    for (let x = 1; x < POSE_FRAME.w - 1; x++) {
      const px = x + 0.5, py = y + 0.5;
      let best = null;
      for (const s of segs) {
        const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1];
        const k = Math.max(0, Math.min(1, ((px - s.a[0]) * dx + (py - s.a[1]) * dy) / (s.len * s.len)));
        const cx = s.a[0] + k * dx, cy = s.a[1] + k * dy;
        const d = Math.hypot(px - cx, py - cy);
        if (!best || d < best.d) best = { d, t: (s.from + k * s.len) / total, ox: px - cx, oy: py - cy };
      }
      const r = rStart + (rEnd - rStart) * best.t;
      if (best.d > r) continue;
      const lit = best.ox * L[0] + best.oy * L[1];
      let col = litCol;
      if (tipCream > 0 && best.t > 1 - tipCream) {
        col = lit < -0.3 * r ? C.p : C.w;
      } else if (lit < -0.35 * r) {
        col = darkCol;
      } else if (lit < 0.05 * r) {
        col = midCol;
      }
      local.set(`${x},${y}`, col);
    }
  }
}

/** Stamp a local Map<key, colour> with a crisp 1-px `#070509` outline ring. */
function stampOutlined(grid, local) {
  const ring = new Set();
  for (const k of local.keys()) {
    const [x, y] = k.split(',').map(Number);
    for (const [dx, dy] of N4) {
      const nk = `${x + dx},${y + dy}`;
      if (!local.has(nk)) ring.add(nk);
    }
  }
  for (const k of ring) {
    const [x, y] = k.split(',').map(Number);
    if (x > 0 && y > 0 && x < grid.width - 1 && y < grid.height) grid.set(x, y, OUTLINE);
  }
  for (const [k, c] of local) {
    const [x, y] = k.split(',').map(Number);
    if (x > 0 && y > 0 && x < grid.width - 1 && y < grid.height) grid.set(x, y, c);
  }
}

function paintPaw(local, cx, cy, rows) {
  const my = Math.floor(rows.length / 2);
  const mx = Math.floor(rows[0].length / 2);
  rows.forEach((row, j) => {
    [...row].forEach((ch, i) => {
      if (ch !== '.') local.set(`${cx - mx + i},${cy - my + j}`, C[ch]);
    });
  });
}

// Crisp chibi cat paws matching sprite-pixel.jpg
const PAW_GRIP = [
  '.wwww.',
  'wwwwpw',
  'wwwwww',
  'wwwpwp',
  '.pppp.',
];

const PAW_FAR = [
  '.wwww.',
  'wwwwpw',
  'wwwpwp',
  '.pppp.',
];

const PAW_FOOT = [
  '.fwwp.',
  'fwwwwp',
  'Fwwpwp',
  '.Fppp.',
];

function sampleCurve(pts, x) {
  if (x <= pts[0][0]) return pts[0][1];
  if (x >= pts.at(-1)[0]) return pts.at(-1)[1];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    if (x >= x0 && x <= x1) {
      const t = (x - x0) / (x1 - x0);
      const s = t * t * (3 - 2 * t);
      return y0 + (y1 - y0) * s;
    }
  }
  return pts.at(-1)[1];
}

/**
 * Draw one wingsuit glide frame (`phase`: 'open' | 'a' | 'b').
 * Facing right, pitched ~38° belly-down, Poncho's serape transformed into a wind-filled wingsuit.
 */
export function drawGlide(phase) {
  const g = new Grid(POSE_FRAME.w, POSE_FRAME.h);

  const isOpen = phase === 'open';
  const isB = phase === 'b';
  // Float height: lifted to centre cleanly on BOX; phase B bobs 1 px down gently in the breeze
  const fy = (isB ? 1 : 0) - 5;
  const fx = 2;

  // Head + hat: keep exact sprite-pixel sombrero (tilt 0 = razor-sharp pixels, already swept back!); wind lifts it 1 px higher on unfurl snap.
  const headDx = (isOpen ? 5 : 4) + fx;
  const headDy = (isOpen ? 4 : 5) + fy;
  const hatTilt = 0;
  const hatDy = isOpen ? -2 : -1;

  // ---- 1. Far outstretched wing + far paw (reaching forward cleanly BELOW his muzzle/chin!) ----
  {
    const local = new Map();
    const wx0 = 60 + fx;
    const wx1 = (isOpen ? 83 : isB ? 80 : 81) + fx;
    const tipY = (isOpen ? 65 : isB ? 67 : 66) + fy;
    const topPts = [[wx0, 66 + fy], [wx0 + 10, (isOpen ? 64 : 65) + fy], [wx1, tipY]];
    const botPts = [[wx0, 76 + fy], [wx0 + 11, (isOpen ? 73 : 74) + fy], [wx1, tipY + 6]];
    for (let x = wx0; x <= wx1; x++) {
      const y0 = Math.round(sampleCurve(topPts, x));
      const y1 = Math.round(sampleCurve(botPts, x));
      for (let y = y0; y <= y1; y++) {
        let col = C.d;
        if (y <= y0 + 1) col = C.b;
        else if (y >= y1 - 1) col = C.n;
        else if (y === y1 - 2) col = (x + (isB ? 2 : 0)) % 4 === 0 ? C.W : C.c;
        local.set(`${x},${y}`, col);
      }
    }
    paintPaw(local, wx1 - 1, tipY + 2, PAW_FAR);
    stampOutlined(g, local);
  }

  // ---- 2. Streaming ginger tail with cream tip (clear expressive wave between frames, reach.behind <= 13) ----
  {
    const local = new Map();
    const tailPts = isOpen
      ? [[28 + fx, 70 + fy], [20 + fx, 66 + fy], [15 + fx, 61 + fy], [11 + fx, 56 + fy]]
      : isB
        ? [[28 + fx, 72 + fy], [21 + fx, 74 + fy], [15 + fx, 73 + fy], [11 + fx, 69 + fy]]
        : [[28 + fx, 71 + fy], [21 + fx, 70 + fy], [15 + fx, 66 + fy], [11 + fx, 61 + fy]];
    paintTube(local, tailPts, 2.5, 2.0, { litCol: C.f, midCol: C.s, darkCol: C.F, tipCream: 0.36 });
    stampOutlined(g, local);
  }

  // ---- 3. Trailing back legs & cream paws (streamlined diagonally back beneath the wingsuit) ----
  {
    // Far leg (higher, shaded darker)
    const farLeg = new Map();
    const fl = isOpen
      ? [[43 + fx, 76 + fy], [34 + fx, 79 + fy], [25 + fx, 82 + fy]]
      : isB
        ? [[43 + fx, 76 + fy], [35 + fx, 79 + fy], [27 + fx, 82 + fy]]
        : [[43 + fx, 76 + fy], [35 + fx, 78 + fy], [26 + fx, 80 + fy]];
    paintTube(farLeg, fl, 3.0, 2.3, { litCol: C.s, midCol: C.F, darkCol: C.F });
    paintPaw(farLeg, fl[2][0] - 1, fl[2][1] + 1, PAW_FOOT);
    stampOutlined(g, farLeg);

    // Near leg (lower, lit warm fur, cleanly visible beneath the smooth wing underside)
    const nearLeg = new Map();
    const nl = isOpen
      ? [[48 + fx, 77 + fy], [39 + fx, 84 + fy], [29 + fx, 89 + fy]]
      : isB
        ? [[48 + fx, 77 + fy], [39 + fx, 83 + fy], [30 + fx, 88 + fy]]
        : [[48 + fx, 77 + fy], [40 + fx, 82 + fy], [31 + fx, 86 + fy]];
    paintTube(nearLeg, nl, 3.2, 2.4, { litCol: C.f, midCol: C.s, darkCol: C.F });
    paintPaw(nearLeg, nl[2][0] - 1, nl[2][1] + 1, PAW_FOOT);
    stampOutlined(g, nearLeg);
  }

  // ---- 4. Hero Piece: Inflated Serape Wingsuit Canopy (cel-shaded airfoil wing!) ----
  {
    const local = new Map();
    const x0 = (isOpen ? 15 : 17) + fx;
    const x1 = (isOpen ? 69 : 67) + fx;

    // Upper billowing wing ridge:
    // glide0 pops +3 px higher & wider; glide1 crests forward with trailing tip angled up; glide2 rolls crest back & tips trailing edge down
    const topPts = isOpen
      ? [[x0, 66 + fy], [24 + fx, 54 + fy], [37 + fx, 50 + fy], [51 + fx, 55 + fy], [64 + fx, 63 + fy], [x1, 70 + fy]]
      : isB
        ? [[x0, 72 + fy], [25 + fx, 58 + fy], [35 + fx, 54 + fy], [49 + fx, 58 + fy], [63 + fx, 64 + fy], [x1, 70 + fy]]
        : [[x0, 68 + fy], [27 + fx, 58 + fy], [40 + fx, 54 + fy], [52 + fx, 57 + fy], [63 + fx, 64 + fy], [x1, 70 + fy]];

    // Smooth, taut lower wingsuit belly curve from trailing wingtip to near outstretched gripping paw!
    const botPts = isOpen
      ? [[x0, 72 + fy], [27 + fx, 78 + fy], [42 + fx, 81 + fy], [55 + fx, 84 + fy], [65 + fx, 82 + fy], [x1, 75 + fy]]
      : isB
        ? [[x0, 76 + fy], [28 + fx, 80 + fy], [41 + fx, 83 + fy], [54 + fx, 82 + fy], [64 + fx, 81 + fy], [x1, 75 + fy]]
        : [[x0, 73 + fy], [28 + fx, 79 + fy], [42 + fx, 81 + fy], [54 + fx, 83 + fy], [64 + fx, 81 + fy], [x1, 75 + fy]];

    // Clean wing-rib crease separating upper-left lit dome from shaded lower wing fold
    const ribPts = isOpen
      ? [[x0 + 4, 69 + fy], [31 + fx, 66 + fy], [48 + fx, 70 + fy], [63 + fx, 75 + fy]]
      : isB
        ? [[x0 + 4, 73 + fy], [30 + fx, 68 + fy], [46 + fx, 72 + fy], [61 + fx, 75 + fy]]
        : [[x0 + 4, 70 + fy], [34 + fx, 68 + fy], [49 + fx, 71 + fy], [61 + fx, 75 + fy]];

    for (let x = x0; x <= x1; x++) {
      const yTop = Math.round(sampleCurve(topPts, x));
      const yBot = Math.round(sampleCurve(botPts, x));
      const yRib = sampleCurve(ribPts, x);
      const span = Math.max(1, yBot - yTop);
      for (let y = yTop; y <= yBot; y++) {
        const v = (y - yTop) / span;
        const u = (x - x0) / (x1 - x0);

        // Clean 3-tone cel shading (upper-left light!)
        let col = C.b;
        if (y >= yRib + 2 || (u > 0.72 && v > 0.45)) col = C.d;
        if (y >= yBot - 1 && u > 0.25) col = C.n;
        if (y <= yTop + 3 && u > 0.08 && u < 0.78) col = C.b;

        // Signature Poncho red-and-white diagonal serape chevron stripe sweeping from collar to trailing edge!
        const diag1 = (x - (44 + fx)) * 0.58 - (y - (66 + fy));
        if (Math.abs(diag1) <= 2.3 && y < yBot - 3) {
          const isLit = y < yRib + 2 && u < 0.75;
          col = isLit ? C.r : C.c;
          if (Math.abs(diag1) <= 0.85 && (x + y) % 4 === 0) col = C.W;
        }

        // Secondary slender red-white accent band near trailing wingtip
        const diag2 = (x - (26 + fx)) * 0.62 - (y - (66 + fy));
        if (Math.abs(diag2) <= 1.25 && y > yTop + 2 && y < yBot - 3) {
          col = y < yRib + 2 ? C.r : C.c;
          if (Math.abs(diag2) <= 0.55 && (x + y) % 4 === 1) col = C.W;
        }

        // Deliberate sparse white & red serape marks in the lit blue field (matching sprite-pixel.jpg)
        if (col === C.b && y > yTop + 2 && y < yBot - 5 && Math.abs(diag1) > 3.5 && Math.abs(diag2) > 2.5) {
          const mx = x - fx, my = y - fy;
          if ((mx === 33 && my === 60) || (mx === 34 && my === 61)
            || (mx === 39 && my === 57)
            || (mx === 50 && my === 66) || (mx === 51 && my === 67)
            || (mx === 23 && my === 65)
            || (mx === 36 && my === 72)) {
            col = C.W;
          } else if ((mx === 30 && my === 58) || (mx === 43 && my === 59) || (mx === 24 && my === 63)) {
            col = C.r;
          }
        }

        // Crisp red-and-white patterned hem band along the curved trailing/lower wing edge!
        if (y >= yBot - 3 && y <= yBot) {
          const hemBand = yBot - y;
          const shift = isB ? 2 : 0;
          if (hemBand === 2) {
            col = (x + shift) % 4 === 0 ? C.W : (u > 0.7 ? C.c : C.r);
          } else if (hemBand === 1) {
            col = (x + shift) % 4 === 2 ? C.W : C.c;
          } else if (hemBand === 0) {
            col = u > 0.35 ? C.n : C.c;
          } else if (hemBand === 3 && (x + shift) % 5 === 0) {
            col = C.W;
          }
        }

        local.set(`${x},${y}`, col);
      }
    }

    // Sleek, wind-swept serape fringe streaming BACKWARD off the trailing wingtip only (clean & fast!)
    const rearTips = isOpen
      ? [[x0, 68 + fy, -4, 0], [x0, 71 + fy, -5, 1], [x0 + 3, 73 + fy, -4, 1], [x0 + 7, 76 + fy, -3, 1]]
      : isB
        ? [[x0, 73 + fy, -4, 1], [x0, 76 + fy, -4, 2], [x0 + 3, 78 + fy, -3, 1], [x0 + 7, 79 + fy, -3, 1]]
        : [[x0, 69 + fy, -4, -1], [x0, 72 + fy, -5, 0], [x0 + 3, 74 + fy, -4, 0], [x0 + 7, 76 + fy, -3, 1]];
    for (const [sx, sy, dx, dy] of rearTips) {
      const steps = Math.max(Math.abs(dx), Math.abs(dy));
      for (let k = 1; k <= steps; k++) {
        const px = sx + Math.round((dx * k) / steps);
        const py = sy + Math.round((dy * k) / steps);
        local.set(`${px},${py}`, k <= 2 ? C.r : C.c);
      }
    }

    // Near outstretched paw gripping the leading-lower corner of the serape wing (cleanly below his chin!)
    const nearPawX = (isOpen ? 61 : 59) + fx;
    const nearPawY = (isOpen ? 81 : 79) + fy;
    const pawLocal = new Map();
    paintPaw(pawLocal, nearPawX, nearPawY, PAW_GRIP);

    stampOutlined(g, local);
    stampOutlined(g, pawLocal);
  }

  // ---- 5. Frontmost: Poncho's exact head, ears & sombrero from rig.mjs ----
  const headHat = extractHeadHat(hatTilt, 0, hatDy, 'normal');
  for (let y = 0; y < POSE_FRAME.h; y++) {
    for (let x = 0; x < POSE_FRAME.w; x++) {
      const c = headHat.get(x, y);
      if (!c) continue;
      const nx = x + headDx, ny = y + headDy;
      if (nx > 0 && ny > 0 && nx < POSE_FRAME.w - 1 && ny < POSE_FRAME.h) g.set(nx, ny, c);
    }
  }

  // Close any open outline pixel cleanly
  const add = [];
  for (let y = 1; y < g.height - 1; y++) {
    for (let x = 1; x < g.width - 1; x++) {
      if (g.get(x, y) !== null) continue;
      if (N4.some(([dx, dy]) => { const c = g.get(x + dx, y + dy); return c !== null && c !== OUTLINE; })) add.push([x, y]);
    }
  }
  for (const [x, y] of add) g.set(x, y, OUTLINE);

  return g;
}

const FRAMES = [
  { look: 'glide0', phase: 'open', hand: { x: 63, y: 76 } },
  { look: 'glide1', phase: 'a', hand: { x: 61, y: 74 } },
  { look: 'glide2', phase: 'b', hand: { x: 61, y: 75 } },
];

export function drawFrames() {
  return FRAMES.map(({ look, phase, hand }) => {
    const grid = drawGlide(phase);
    const problems = check(grid);
    if (problems.length) throw new Error(`${look}: ${problems.slice(0, 3).join('; ')}`);
    return { look, grid, hand, holds: 'none' };
  });
}
