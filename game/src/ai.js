// Emberfall Tactics — the Ashen host's brain. Each enemy weighs every square it
// can reach against every hero it could strike from there: expected damage,
// finishing the wounded, terrain cover, and keeping ranged units at range.

import { manhattan } from './config.js';
import { terrainAt } from './terrain.js';
import { isAlive } from './units.js';
import { computeMovementRange, canAttackFrom } from './pathfinding.js';
import { strikeNumbers } from './combat.js';

// Score one candidate (stand on tile, strike target) from the enemy's view.
function scoreStrikeOption(state, enemy, tile, target) {
  const ghost = { ...enemy, x: tile.x, y: tile.y };
  const { damage, hit } = strikeNumbers(state, ghost, target);
  let score = (damage * hit) / 100;
  if (damage >= target.hp) score += 14;                       // finish them
  score += (1 - target.hp / target.maxHp) * 6;               // prefer the wounded
  if (target.classKey === 'cleric' || target.classKey === 'mage') score += 3; // hunt the fragile
  const terrain = terrainAt(state, tile.x, tile.y);
  score += terrain.defense * 0.8 + terrain.evade / 25;       // stand in cover
  if (enemy.minRange >= 2) {
    const dist = manhattan(tile.x, tile.y, target.x, target.y);
    if (dist >= 2) score += 2;                                // archers keep distance
  }
  // Eating a counter hurts; price it in.
  if (target.hp > damage && canAttackFrom(state, target, ghost)) {
    const counter = strikeNumbers(state, target, ghost, { damageScale: 0.6 });
    score -= (counter.damage * counter.hit) / 160;
  }
  return score;
}

// Decide one enemy's whole turn: where to move, and who to hit (if anyone).
export function chooseEnemyAction(state, enemy) {
  const heroes = state.units.filter((u) => u.side === 'player' && isAlive(u));
  if (heroes.length === 0) return { moveTo: null, target: null };
  const reachable = computeMovementRange(state, enemy);

  let best = null;
  for (const tile of reachable.values()) {
    for (const hero of heroes) {
      if (!canAttackFrom(state, enemy, hero, tile.x, tile.y)) continue;
      const score = scoreStrikeOption(state, enemy, tile, hero) - tile.cost * 0.05;
      if (!best || score > best.score) best = { score, moveTo: tile, target: hero };
    }
  }
  if (best) return { moveTo: best.moveTo, target: best.target };

  // No shot this turn: advance on the nearest hero, favouring cover on the way.
  let advance = null;
  for (const tile of reachable.values()) {
    const nearest = Math.min(...heroes.map((h) => manhattan(tile.x, tile.y, h.x, h.y)));
    const terrain = terrainAt(state, tile.x, tile.y);
    const score = -nearest * 2 + terrain.defense * 0.6 + terrain.evade / 30;
    if (!advance || score > advance.score) advance = { score, moveTo: tile };
  }
  return { moveTo: advance?.moveTo ?? null, target: null };
}
