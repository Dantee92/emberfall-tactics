// Emberfall Tactics — damage maths, the pre-attack preview, and resolution.
// The preview is the heart of the game feel: damage, hit chance, and the counter
// are all shown before you commit, and a miss always explains itself.

import { clamp, manhattan } from './config.js';
import { terrainAt, missReasonFor } from './terrain.js';
import { MAGIC_CLASSES, isAlive } from './units.js';
import { canAttackFrom } from './pathfinding.js';

export const ABILITIES = {
  shieldBash: { name: 'Shield Bash', key: '1', cooldown: 3, target: 'enemy', minRange: 1, maxRange: 1,
                blurb: '60% damage and STUN: the enemy skips its next phase.' },
  volley:     { name: 'Volley', key: '1', cooldown: 3, target: 'tile', minRange: 2, maxRange: 4,
                blurb: 'Arrows rake a 3-tile row for 70% damage.' },
  fireball:   { name: 'Fireball', key: '1', cooldown: 3, target: 'tile', minRange: 1, maxRange: 3,
                blurb: 'Explodes over a 3x3 area for 80% magic damage.' },
  mend:       { name: 'Mend', key: '1', cooldown: 2, target: 'ally', minRange: 0, maxRange: 2,
                blurb: 'Restore 12 HP to an ally (or yourself).' },
  charge:     { name: 'Charge', key: '1', cooldown: 2, target: 'enemy', minRange: 1, maxRange: 1,
                blurb: 'Strike with +2 damage per tile ridden this turn.' },
};

// One strike's numbers, before any dice are rolled.
export function strikeNumbers(state, attacker, defender, options = {}) {
  const atkTerrain = terrainAt(state, attacker.x, attacker.y);
  const defTerrain = terrainAt(state, defender.x, defender.y);
  const magic = MAGIC_CLASSES.has(attacker.classKey) || options.magic;
  const effectiveDef = magic ? Math.floor(defender.def / 2) : defender.def;
  let power = attacker.atk + (options.powerBonus ?? 0);
  if (atkTerrain.rangeBonus > 0) power += 1; // fighting downhill
  let damage = Math.max(1, Math.round(power * (options.damageScale ?? 1)) - effectiveDef - defTerrain.defense);
  if (defender.guarded) damage = Math.max(1, damage - 3);
  let hit = 88 - defTerrain.evade + (attacker.focused ? 20 : 0) + (options.hitBonus ?? 0);
  if (manhattan(attacker.x, attacker.y, defender.x, defender.y) >= 3) hit -= 5;
  return { damage, hit: clamp(hit, 30, 98), magic };
}

// The full preview panel data: your strike, and the counter you would eat.
export function previewDamage(state, attacker, defender, options = {}) {
  const strike = strikeNumbers(state, attacker, defender, options);
  let counter = null;
  const defenderSurvives = defender.hp > strike.damage;
  if (!options.noCounter && defenderSurvives && !defender.stunned
      && canAttackFrom(state, defender, attacker)) {
    const c = strikeNumbers(state, defender, attacker, { damageScale: 0.6, hitBonus: -10 });
    counter = { damage: c.damage, hit: c.hit };
  }
  return {
    attacker, defender,
    damage: strike.damage, hit: strike.hit, magic: strike.magic,
    kills: strike.damage >= defender.hp,
    counter,
    defenderTerrain: terrainAt(state, defender.x, defender.y).name,
  };
}

// Roll one strike. Returns an event the renderer turns into numbers and sound.
export function resolveStrike(state, attacker, defender, options = {}) {
  const { damage, hit } = strikeNumbers(state, attacker, defender, options);
  const roll = state.random() * 100;
  if (roll >= hit) {
    return { type: 'miss', attacker, defender, text: missReasonFor(state, defender) };
  }
  defender.hp = Math.max(0, defender.hp - damage);
  defender.flash = 1;
  if (attacker.side === 'player') state.stats.damageDealt += damage;
  const died = !isAlive(defender);
  if (died) {
    if (defender.side === 'enemy') state.stats.kills += 1;
    else state.stats.unitsLost += 1;
  }
  return { type: died ? 'kill' : 'hit', attacker, defender, damage, text: `-${damage}` };
}

// Attack plus the defender's counterattack, as one clean sequence of events.
export function resolveAttackWithCounter(state, attacker, defender, options = {}) {
  const events = [resolveStrike(state, attacker, defender, options)];
  const preview = previewDamage(state, attacker, defender, options);
  if (isAlive(defender) && isAlive(attacker) && preview.counter) {
    events.push(resolveStrike(state, defender, attacker, { damageScale: 0.6, hitBonus: -10 }));
  }
  return events;
}

// Tiles an area ability would cover if aimed at (x, y) — shown before firing.
export function abilityAreaTiles(abilityKey, x, y) {
  const tiles = [];
  if (abilityKey === 'fireball') {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) tiles.push({ x: x + dx, y: y + dy });
  } else if (abilityKey === 'volley') {
    for (let dx = -1; dx <= 1; dx++) tiles.push({ x: x + dx, y });
  } else {
    tiles.push({ x, y });
  }
  return tiles;
}
