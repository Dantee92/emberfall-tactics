// Emberfall Tactics — the five Ember Company heroes, the Pilgrim they escort,
// and the Ashen host they face. Every class has a distinct silhouette, weapon,
// range band, and signature trick, so a screenshot reads at a glance and no
// two units play the same way. Enemies carry status tricks too: Warlocks
// poison, Crossbowmen slow, Brutes slow, Acolytes mend their own.
import { hasStatus } from './status-effects.js';
export const CLASSES = {
  knight:  { name: 'Knight',  side: 'player', letter: 'K', hp: 30, atk: 11, def: 6, move: 4, minRange: 1, maxRange: 1,
             color: '#3f7fd9', dark: '#2456a8', ability: 'shieldBash', blurb: 'Armoured wall. Shield Bash stuns an enemy for a phase.' },
  archer:  { name: 'Archer',  side: 'player', letter: 'A', hp: 20, atk: 10, def: 3, move: 5, minRange: 2, maxRange: 3,
             color: '#2fae72', dark: '#1c7a4c', ability: 'volley', blurb: 'Range 2-3, dead zone up close. Volley slows a 3-tile row.' },
  mage:    { name: 'Mage',    side: 'player', letter: 'M', hp: 18, atk: 13, def: 2, move: 4, minRange: 1, maxRange: 2,
             color: '#9b5de5', dark: '#653a9e', ability: 'fireball', blurb: 'Magic ignores half of defense. Fireball burns a 3x3 area.' },
  cleric:  { name: 'Cleric',  side: 'player', letter: 'C', hp: 21, atk: 7,  def: 4, move: 4, minRange: 1, maxRange: 1,
             color: '#f2ead8', dark: '#c9b48c', ability: 'mend', blurb: 'Mend heals 12 HP and cleanses poison and burn.' },
  cavalry: { name: 'Cavalry', side: 'player', letter: 'V', hp: 26, atk: 11, def: 4, move: 7, minRange: 1, maxRange: 1,
             color: '#f08c2e', dark: '#b25f14', ability: 'charge', blurb: 'Move 7. Charge adds +2 damage per tile ridden this turn.' },
  pilgrim: { name: 'Pilgrim', side: 'player', letter: 'P', hp: 16, atk: 4, def: 2, move: 4, minRange: 1, maxRange: 1,
             color: '#e8dcc0', dark: '#a89468', ability: null, blurb: 'No weapon worth naming. Get her to the Ember Gate alive.' },
  raider:    { name: 'Raider',     side: 'enemy', letter: 'R', hp: 22, atk: 10, def: 3, move: 5, minRange: 1, maxRange: 1,
               color: '#c63b31', dark: '#8c2b22', ability: null, blurb: 'Fast axe-man. Hunts your wounded and flanks.' },
  crossbow:  { name: 'Crossbowman', side: 'enemy', letter: 'X', hp: 19, atk: 10, def: 3, move: 4, minRange: 2, maxRange: 3,
               color: '#a85a3a', dark: '#743c24', ability: null, blurb: 'Bolts Slow their target. Keeps his distance.' },
  warlock:   { name: 'Warlock',    side: 'enemy', letter: 'W', hp: 18, atk: 12, def: 2, move: 4, minRange: 1, maxRange: 2,
               color: '#6e4a9e', dark: '#452c66', ability: null, blurb: 'Ashen magic that slips past armour and Poisons.' },
  acolyte:   { name: 'Acolyte',    side: 'enemy', letter: 'Y', hp: 17, atk: 8, def: 2, move: 4, minRange: 1, maxRange: 2,
               color: '#7a8a5a', dark: '#4c5a36', ability: null, blurb: 'Mends wounded Ashen allies. Kill her first.' },
  brute:     { name: 'Brute',      side: 'enemy', letter: 'B', hp: 36, atk: 13, def: 5, move: 3, minRange: 1, maxRange: 1,
               color: '#8c3a30', dark: '#5c2620', ability: null, blurb: 'Slow, huge, and his maul Slows whoever it hits.' },
  warlord:   { name: 'Ashen Warlord', side: 'enemy', letter: '!', hp: 52, atk: 15, def: 7, move: 4, minRange: 1, maxRange: 1,
               color: '#3d3230', dark: '#211b1a', ability: null, blurb: 'Enrages below half HP (+3 attack). Slay him!' },
};
export const MAGIC_CLASSES = new Set(['mage', 'warlock', 'acolyte']);
export const ON_HIT_STATUS = {
  warlock: { key: 'poison', turns: 2 }, crossbow: { key: 'slow', turns: 1 }, brute: { key: 'slow', turns: 1 },
}; let nextUnitId = 1;
export function makeUnit(classKey, x, y, name) {
  const def = CLASSES[classKey];
  return {
    id: nextUnitId++, classKey, name: name ?? def.name, side: def.side, x, y,
    px: x, py: y,           // animated position, in tile units
    hp: def.hp, maxHp: def.hp, atk: def.atk, def: def.def, move: def.move, minRange: def.minRange, maxRange: def.maxRange, level: 1, xp: 0,
    statuses: {}, moved: false, acted: false, cooldown: 0, potions: 2, elixirs: 1, bombs: 1, focused: false, guarded: false, tilesMovedThisTurn: 0,
    flash: 0,               // hit-flash timer for render feedback
    lungeX: 0, lungeY: 0,   // attack lunge offset, in tile units
    intent: null,           // enemy intent tag, computed by the AI
  };
}
export const isAlive = (unit) => unit.hp > 0;
export const isReady = (unit) => isAlive(unit) && !unit.acted && !hasStatus(unit, 'stun');
export const classOf = (unit) => CLASSES[unit.classKey];
export const effectiveMove = (unit) => Math.max(1, unit.move - (hasStatus(unit, 'slow') ? 2 : 0));
export function refreshUnitForPhase(unit) {
  unit.moved = false; unit.acted = false; unit.focused = false; unit.guarded = false; unit.tilesMovedThisTurn = 0;
  if (unit.cooldown > 0) unit.cooldown -= 1;
}

