// Emberfall Tactics — damage maths, the pre-attack preview, and resolution.
// The preview is the heart of the game feel: damage, hit chance, flanking,
// crit chance, status on hit, and the counter are all shown before you
// commit, and a miss always explains itself.
import { clamp, manhattan } from './config.js';
import { terrainAt, missReasonFor } from './terrain.js';
import { MAGIC_CLASSES, ON_HIT_STATUS, isAlive } from './units.js';
import { canAttackFrom } from './pathfinding.js';
import { applyStatus, hasStatus, STATUS_DEFS } from './status-effects.js';
export const ABILITIES = {
  shieldBash: { name: 'Shield Bash', key: '1', cooldown: 3, target: 'enemy', minRange: 1, maxRange: 1,
                blurb: '60% damage and STUN: the enemy skips its next phase.' },
  volley:     { name: 'Volley', key: '1', cooldown: 3, target: 'tile', minRange: 2, maxRange: 4,
                blurb: 'Arrows rake a 3-tile row for 70% damage and Slow.' },
  fireball:   { name: 'Fireball', key: '1', cooldown: 3, target: 'tile', minRange: 1, maxRange: 3,
                blurb: 'Explodes over 3x3 for 80% magic damage and Burning.' },
  mend:       { name: 'Mend', key: '1', cooldown: 2, target: 'ally', minRange: 0, maxRange: 2, blurb: 'Restore 12 HP and cleanse poison and burn.' },
  charge:     { name: 'Charge', key: '1', cooldown: 2, target: 'enemy', minRange: 1, maxRange: 1,
                blurb: 'Strike with +2 damage per tile ridden this turn.' },
};
export const ITEMS = {
  potion: { name: 'Potion', key: '4', blurb: 'Restore 8 HP.' },
  elixir: { name: 'Elixir', key: '6', blurb: 'Restore 16 HP and cure all status effects.' },
  bomb:   { name: 'Bomb', key: '7', blurb: 'Throw at range 2-3: 7 damage, ignores defense, no counter.' },
};
export const CRIT_CHANCE = 12;
export function flankBonus(state, attacker, defender) {
  const alliesAdjacent = state.units.filter((u) => u !== attacker && u.side === attacker.side
    && isAlive(u) && manhattan(u.x, u.y, defender.x, defender.y) === 1);
  return alliesAdjacent.length > 0
    ? { flanked: true, damage: 2, hit: 10, helpers: alliesAdjacent.length }
    : { flanked: false, damage: 0, hit: 0, helpers: 0 };
}
export function strikeNumbers(state, attacker, defender, options = {}) {
  const atkTerrain = terrainAt(state, attacker.x, attacker.y); const defTerrain = terrainAt(state, defender.x, defender.y);
  const magic = MAGIC_CLASSES.has(attacker.classKey) || options.magic;
  const flank = options.noFlank ? { flanked: false, damage: 0, hit: 0 } : flankBonus(state, attacker, defender);
  const effectiveDef = options.ignoreDefense ? 0 : magic ? Math.floor(defender.def / 2) : defender.def;
  let power = attacker.atk + (options.powerBonus ?? 0) + flank.damage;
  if (attacker.classKey === 'warlord' && attacker.hp <= attacker.maxHp / 2) power += 3; // enrage
  if (atkTerrain.rangeBonus > 0) power += 1; // fighting downhill
  let damage = Math.max(1, Math.round(power * (options.damageScale ?? 1)) - effectiveDef - defTerrain.defense);
  if (options.flatDamage) damage = options.flatDamage; if (defender.guarded && !options.ignoreDefense) damage = Math.max(1, damage - 3);
  let hit = 88 - defTerrain.evade + (attacker.focused ? 20 : 0) + flank.hit + (options.hitBonus ?? 0);
  if (manhattan(attacker.x, attacker.y, defender.x, defender.y) >= 3) hit -= 5;
  if (hasStatus(defender, 'stun')) hit += 15; // a stunned foe cannot dodge
  return {
    damage, hit: clamp(hit, 30, 98), magic, flanked: flank.flanked, critChance: options.noCrit ? 0 : CRIT_CHANCE + (attacker.focused ? 8 : 0),
    statusOnHit: options.statusOnHit ?? ON_HIT_STATUS[attacker.classKey] ?? null,
  };
}
export function previewDamage(state, attacker, defender, options = {}) {
  const strike = strikeNumbers(state, attacker, defender, options); let counter = null; const defenderSurvives = defender.hp > strike.damage;
  if (!options.noCounter && defenderSurvives && !hasStatus(defender, 'stun')
      && canAttackFrom(state, defender, attacker)) {
    const c = strikeNumbers(state, defender, attacker, { damageScale: 0.6, hitBonus: -10 }); counter = { damage: c.damage, hit: c.hit };
  }
  return {
    attacker, defender, damage: strike.damage, hit: strike.hit, magic: strike.magic, flanked: strike.flanked, critChance: strike.critChance,
    statusOnHit: strike.statusOnHit ? STATUS_DEFS[strike.statusOnHit.key].name : null, kills: strike.damage >= defender.hp, counter,
    defenderTerrain: terrainAt(state, defender.x, defender.y).name,
  };
}
export function resolveStrike(state, attacker, defender, options = {}) {
  const numbers = strikeNumbers(state, attacker, defender, options); const roll = state.random() * 100;
  if (roll >= numbers.hit) {
    return { type: 'miss', attacker, defender, text: missReasonFor(state, defender), flanked: numbers.flanked };
  }
  const crit = state.random() * 100 < numbers.critChance; const damage = crit ? Math.round(numbers.damage * 1.5) : numbers.damage;
  defender.hp = Math.max(0, defender.hp - damage); defender.flash = 1;
  if (attacker.side === 'player') state.stats.damageDealt += damage; const died = !isAlive(defender); let appliedStatus = null;
  if (!died && numbers.statusOnHit) {
    if (applyStatus(defender, numbers.statusOnHit.key, numbers.statusOnHit.turns)) {
      appliedStatus = numbers.statusOnHit.key;
    }
  }
  if (died) {
    if (defender.side === 'enemy') state.stats.kills += 1; else state.stats.unitsLost += 1;
  }
  return {
    type: died ? 'kill' : 'hit', attacker, defender, damage, crit,
    flanked: numbers.flanked, appliedStatus, text: crit ? `CRIT -${damage}` : `-${damage}`,
  };
}
export function resolveAttackWithCounter(state, attacker, defender, options = {}) {
  const events = [resolveStrike(state, attacker, defender, options)]; const preview = previewDamage(state, attacker, defender, options);
  if (isAlive(defender) && isAlive(attacker) && preview.counter) {
    events.push(resolveStrike(state, defender, attacker, { damageScale: 0.6, hitBonus: -10 }));
  }
  return events;
}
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

