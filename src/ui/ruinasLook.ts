// GDD-ART-06: the frames of Las Ruinas' things (`scripts/art/ruinas-things.mjs`), in sheet order, each one tile: the loose stone at rest and in
// its pale flash (GDD-WLD-31), the cat's-claw vine on a floor and on a wall at its left (GDD-WLD-32), Balam's claw marks (GDD-WLD-21),
// and the carved vent rising air comes from (GDD-WLD-20).
export const RUINAS_LOOKS = ['sillar', 'sillarFlash', 'thornFloor', 'thornWall', 'garras', 'vent'] as const;
export type RuinasLook = (typeof RUINAS_LOOKS)[number];
