// Shared units and survival tuning. All coordinates are world pixels.
export const VIEW = { width: 1280, height: 720 };
export const MAP = { width: 2688, height: 2112, tile: 48 };
export const HOME = { x: 1344, y: 1056 };
export const CYCLE = 180;
export const DAY_END = 90;
export const NIGHT_START = 114;
export const GOAL = 3;
export const STEP = 1 / 30;
export const RECIPES = [
  { name: 'Campfire', kind: 'fire', wood: 5, stone: 3, hint: 'Light, shelter & slow healing' },
  { name: 'Timber wall', kind: 'wall', wood: 4, stone: 0, hint: 'Blocks wolves · 110 durability' },
];
export const SLOT_NAMES = ['AXE', 'WOOD', 'STONE', 'BERRIES', 'MEAT'];
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function randomSeed(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let n = Math.imul(value ^ value >>> 15, value | 1);
    n ^= n + Math.imul(n ^ n >>> 7, n | 61);
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  };
}
export function phaseAt(time) {
  const tick = time % CYCLE;
  return tick < DAY_END ? 'day' : tick < NIGHT_START ? 'dusk' : 'night';
}
