// LANTERN DEEP tuning: three depths, three difficulties, one lantern.
export const W = 1280, H = 720;
export const TILE = 30;
export const VIEW = { x: 24, y: 92, w: 876, h: 600 };   // maze viewport
export const PANEL = { x: 924, y: 92, w: 332, h: 600 }; // map + objectives

export const DEPTHS = [
  { name: 'I · The Sunken Gallery', cols: 31, rows: 21, keys: 2, gems: 14, sentinels: 2, hue: 222 },
  { name: 'II · The Flooded Vaults', cols: 37, rows: 25, keys: 3, gems: 18, sentinels: 3, hue: 190 },
  { name: 'III · The Heart of the Deep', cols: 43, rows: 29, keys: 3, gems: 22, sentinels: 4, hue: 268 },
];

export const DIFFICULTIES = [
  { name: 'Wanderer', speed: 4.6, sentinelSpeed: 1.55, hearts: 4, scoreMul: 1 },
  { name: 'Delver', speed: 4.6, sentinelSpeed: 1.95, hearts: 3, scoreMul: 1.5 },
  { name: 'Lanternbearer', speed: 4.8, sentinelSpeed: 2.35, hearts: 3, scoreMul: 2.25 },
];

export const SCORE = { gem: 40, key: 250, depth: 600, heartBonus: 300, parSecond: 6 };
export const PAR_SECONDS = [95, 130, 165]; // beat par for a time bonus per depth
