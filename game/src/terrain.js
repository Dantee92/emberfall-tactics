// Emberfall Tactics — terrain definitions. Terrain is a real tactical choice:
// forest hides you, hills extend your reach, forts mend you, water stops everyone.

export const TERRAIN = {
  plain:  { glyph: '.', name: 'Plains', moveCost: 1, defense: 0, evade: 0,  rangeBonus: 0, heal: 0, passable: true,
            blurb: 'Open ground. No bonus, no cover.' },
  forest: { glyph: 'F', name: 'Forest', moveCost: 2, defense: 2, evade: 20, rangeBonus: 0, heal: 0, passable: true,
            blurb: '+2 defense, attackers suffer -20% hit (cover). Costs 2 move.' },
  hill:   { glyph: 'H', name: 'Hill',   moveCost: 2, defense: 1, evade: 10, rangeBonus: 1, heal: 0, passable: true,
            blurb: '+1 defense, -10% to be hit, +1 attack range. Costs 2 move.' },
  water:  { glyph: '~', name: 'River',  moveCost: 99, defense: 0, evade: 0, rangeBonus: 0, heal: 0, passable: false,
            blurb: 'Impassable. Cross at a bridge or ford.' },
  bridge: { glyph: '=', name: 'Bridge', moveCost: 1, defense: 0, evade: 0,  rangeBonus: 0, heal: 0, passable: true,
            blurb: 'A narrow crossing. Whoever holds it holds the river.' },
  fort:   { glyph: 'K', name: 'Fort',   moveCost: 1, defense: 3, evade: 15, rangeBonus: 0, heal: 4, passable: true,
            blurb: '+3 defense, -15% to be hit, restores 4 HP each turn.' },
};

const GLYPH_TO_TERRAIN = Object.fromEntries(
  Object.entries(TERRAIN).map(([key, def]) => [def.glyph, key]),
);

// Turn a mission's rows of glyphs into a grid of terrain keys.
export function parseTerrainGrid(rows) {
  return rows.map((row) => [...row].map((glyph) => GLYPH_TO_TERRAIN[glyph] ?? 'plain'));
}

export function terrainAt(state, x, y) {
  return TERRAIN[state.grid[y][x]];
}

export function terrainKeyAt(state, x, y) {
  return state.grid[y][x];
}

// Why a shot missed, in words the player can learn from.
export function missReasonFor(state, defender) {
  const key = terrainKeyAt(state, defender.x, defender.y);
  if (key === 'forest') return 'Miss — forest cover';
  if (key === 'fort') return 'Miss — fort walls';
  if (key === 'hill') return 'Miss — high ground';
  return 'Miss!';
}
