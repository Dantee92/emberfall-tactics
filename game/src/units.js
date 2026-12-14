// Emberfall Tactics — the five Ember Company classes and the Ashen host they face.
// Every class has a distinct silhouette, weapon, range band, and signature ability,
// so a screenshot reads at a glance and no two units play the same way.

export const CLASSES = {
  // --- The Ember Company (player) ---
  knight:  { name: 'Knight',  side: 'player', letter: 'K', hp: 30, atk: 11, def: 6, move: 4, minRange: 1, maxRange: 1,
             color: '#4a86d9', dark: '#2c548c', ability: 'shieldBash',
             blurb: 'Armoured wall. Shield Bash stuns an enemy for a turn.' },
  archer:  { name: 'Archer',  side: 'player', letter: 'A', hp: 20, atk: 10, def: 3, move: 5, minRange: 2, maxRange: 3,
             color: '#57a05a', dark: '#35663a', ability: 'volley',
             blurb: 'Range 2-3, cannot counter up close. Volley rakes a row.' },
  mage:    { name: 'Mage',    side: 'player', letter: 'M', hp: 18, atk: 13, def: 2, move: 4, minRange: 1, maxRange: 2,
             color: '#8b5fd6', dark: '#5a3a94', ability: 'fireball',
             blurb: 'Magic ignores half of defense. Fireball burns a 3x3 area.' },
  cleric:  { name: 'Cleric',  side: 'player', letter: 'C', hp: 21, atk: 7,  def: 4, move: 4, minRange: 1, maxRange: 1,
             color: '#e8e2d2', dark: '#b3a888', ability: 'mend',
             blurb: 'Mend restores an ally. Keep her behind the Knight.' },
  cavalry: { name: 'Cavalry', side: 'player', letter: 'V', hp: 26, atk: 11, def: 4, move: 7, minRange: 1, maxRange: 1,
             color: '#d9822b', dark: '#9c5a18', ability: 'charge',
             blurb: 'Move 7. Charge adds +2 damage per tile ridden this turn.' },

  // --- The Ashen host (enemy) ---
  raider:    { name: 'Raider',     side: 'enemy', letter: 'R', hp: 22, atk: 10, def: 3, move: 5, minRange: 1, maxRange: 1,
               color: '#b04a3a', dark: '#74302a', ability: null, blurb: 'Fast axe-man. Hunts your wounded.' },
  crossbow:  { name: 'Crossbowman', side: 'enemy', letter: 'X', hp: 19, atk: 10, def: 3, move: 4, minRange: 2, maxRange: 3,
               color: '#8a5a44', dark: '#5c3c2c', ability: null, blurb: 'Keeps his distance and shoots over the line.' },
  warlock:   { name: 'Warlock',    side: 'enemy', letter: 'W', hp: 18, atk: 12, def: 2, move: 4, minRange: 1, maxRange: 2,
               color: '#5d4a7a', dark: '#3a2d52', ability: null, blurb: 'Ashen magic that slips past armour.' },
  brute:     { name: 'Brute',      side: 'enemy', letter: 'B', hp: 36, atk: 13, def: 5, move: 3, minRange: 1, maxRange: 1,
               color: '#7a3b32', dark: '#4f2620', ability: null, blurb: 'Slow, huge, and very hard to move.' },
  warlord:   { name: 'Ashen Warlord', side: 'enemy', letter: '!', hp: 46, atk: 15, def: 7, move: 4, minRange: 1, maxRange: 1,
               color: '#3d3230', dark: '#211b1a', ability: null, blurb: 'Slay him and the host breaks. Boss of mission 3.' },
};

export const MAGIC_CLASSES = new Set(['mage', 'warlock']);

let nextUnitId = 1;

// Build one unit instance from its class definition at a board position.
export function makeUnit(classKey, x, y, name) {
  const def = CLASSES[classKey];
  return {
    id: nextUnitId++,
    classKey,
    name: name ?? def.name,
    side: def.side,
    x, y,
    px: x, py: y,           // animated pixel-space position, in tile units
    hp: def.hp, maxHp: def.hp,
    atk: def.atk, def: def.def, move: def.move,
    minRange: def.minRange, maxRange: def.maxRange,
    moved: false, acted: false, stunned: false,
    cooldown: 0, potions: 2, focused: false, guarded: false,
    tilesMovedThisTurn: 0,
    flash: 0,               // hit-flash timer for render feedback
  };
}

export const isAlive = (unit) => unit.hp > 0;
export const isReady = (unit) => isAlive(unit) && !unit.acted && !unit.stunned;
export const classOf = (unit) => CLASSES[unit.classKey];

// Reset the per-phase flags when a side's phase begins; cooldowns tick down here.
export function refreshUnitForPhase(unit) {
  unit.moved = false;
  unit.acted = false;
  unit.focused = false;
  unit.guarded = false;
  unit.tilesMovedThisTurn = 0;
  if (unit.cooldown > 0) unit.cooldown -= 1;
}
