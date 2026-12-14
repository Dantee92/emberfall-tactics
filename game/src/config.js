// Emberfall Tactics — shared constants: board geometry, palette, and the seeded RNG
// that makes every battle (and every screenshot) reproducible from a ?seed= value.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const COLS = 12;
export const ROWS = 9;
export const TILE = 62;
export const BOARD_X = 24;
export const BOARD_Y = 96;
export const PANEL_X = 792;
export const PANEL_W = 464;

export const PALETTE = {
  ink: '#1c1710',
  parchment: '#f3e5c3',
  panel: '#2a2118',
  panelEdge: '#8a6a3b',
  ember: '#ff8c3b',
  emberDeep: '#c85a1e',
  gold: '#f2c14e',
  playerBlue: '#3f7fd9',
  enemyRed: '#c63b31',
  moveBlue: 'rgba(64,140,255,0.30)',
  attackRed: 'rgba(255,70,55,0.27)',
  healGreen: 'rgba(80,220,140,0.36)',
  textLight: '#f7ecd2',
  textDim: '#c9b48c',
};

// mulberry32: tiny deterministic PRNG. The whole game draws hit rolls from one
// instance so a seed fully determines a battle.
export function makeSeededRandom(seed) {
  let a = (seed >>> 0) || 1;
  return function nextRandom() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function readQueryParams() {
  const params = new URLSearchParams(window.location.search);
  return {
    seed: Number.parseInt(params.get('seed') ?? '7', 10) || 7,
    shot: params.get('shot') ?? '',
    mission: Number.parseInt(params.get('mission') ?? '0', 10) || 0,
  };
}

export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
export const tileKey = (x, y) => `${x},${y}`;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

// Stable per-tile hash so terrain decoration never shimmers between frames.
export function tileHash(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
