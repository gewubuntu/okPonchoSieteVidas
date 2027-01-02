// GDD-ART-06: World 5's 24 colours, as the game draws with them what moves (`scripts/art/cenote/kit.mjs` holds the same for its pictures; `scripts/art/cenote.test.mjs` compares them).
export const CENOTE = {
  bone: 0xf3f0cc, lit: 0xddd3a0, stone: 0xbaad88, shade: 0x8c8a76, deep: 0x54665f,
  far: 0x224a50, mid: 0x183840, near: 0x10282f, night: 0x0b1f26,
  gold: 0xf0be5a,
  foam: 0xe6fffa, glint: 0x7fe9de, turquoise: 0x34c3bd, teal: 0x188592, blue: 0x115e78, depth: 0x0c3f5a,
  fern: 0xa6c858, leaf: 0x5c8c40, moss: 0x2e5a3c,
  root: 0x7a563a,
  bronze: 0x5a9478, bronzeLit: 0x9accaa,
  flesh: 0xd98a96, wine: 0x85485e,
} as const;
/** The outline of everything that can be touched (GDD-ART-05). */
export const OUTLINE = 0x070509;
