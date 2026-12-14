// Emberfall Tactics — the Ashen host's brain. Each enemy weighs every square
// it can reach against every hero it could strike from there: expected
// damage, finishing the wounded (focus fire), flanking setups, terrain
// cover, counterattacks, and status value. Acolytes mend their own, the
// badly hurt fall back to forts and guard, and on defend/seize/escort maps
// the host presses the objective, not just the nearest hero. The same
// decision is shown to the player as an intent tag over each enemy's head —
// telegraphed danger you can plan around.
import { manhattan } from './config.js';
import { terrainAt, gateTiles } from './terrain.js';
import { isAlive } from './units.js';
import { computeMovementRange, canAttackFrom } from './pathfinding.js';
import { strikeNumbers } from './combat.js';
import { hasStatus } from './status-effects.js';
function scoreStrikeOption(state, enemy, tile, target) {
  const ghost = { ...enemy, x: tile.x, y: tile.y };
  const { damage, hit, flanked } = strikeNumbers(state, ghost, target); let score = (damage * hit) / 100;
  if (damage >= target.hp) score += 16;                        // finish them
  score += (1 - target.hp / target.maxHp) * 7;                 // focus fire the wounded
  if (target.classKey === 'cleric' || target.classKey === 'mage') score += 3; // hunt the fragile
  if (target.classKey === 'pilgrim') score += 9;               // stop the escort
  if (flanked) score += 2.5;                                   // flank setups pay
  if (hasStatus(target, 'poison') || hasStatus(target, 'burn')) score += 1.5; // pile on the doomed
  if (enemy.classKey === 'warlock' && !hasStatus(target, 'poison')) score += 2; // spread poison
  if (enemy.classKey === 'crossbow' && target.classKey === 'cavalry') score += 2; // slow the charger
  const terrain = terrainAt(state, tile.x, tile.y);
  score += terrain.defense * 0.8 + terrain.evade / 25;         // stand in cover
  if (terrain.hazard > 0) score -= 4;                          // do not stand in fire
  if (enemy.minRange >= 2 && manhattan(tile.x, tile.y, target.x, target.y) >= 2) score += 2;
  if (target.hp > damage && canAttackFrom(state, target, ghost)) {
    const counter = strikeNumbers(state, target, ghost, { damageScale: 0.6 });
    score -= (counter.damage * counter.hit) / 150;             // price in the counter
  }
  return score;
}
function pressurePoint(state, heroes) {
  const pilgrim = heroes.find((u) => u.classKey === 'pilgrim'); if (pilgrim) return pilgrim;
  if (['defend', 'seize', 'escort'].includes(state.mission.winCondition)) {
    const gates = gateTiles(state); if (gates.length > 0) return gates[0];
    for (let y = 0; y < state.grid.length; y++) {
      for (let x = 0; x < state.grid[y].length; x++) {
        if (state.grid[y][x] === 'fort') return { x, y };
      }
    }
  }
  return null;
}
export function chooseEnemyAction(state, enemy) {
  const heroes = state.units.filter((u) => u.side === 'player' && isAlive(u));
  if (heroes.length === 0) return { kind: 'wait', moveTo: null, target: null }; const reachable = computeMovementRange(state, enemy);
  const hurt = enemy.hp <= enemy.maxHp * 0.3 && enemy.classKey !== 'warlord';
  if (enemy.classKey === 'acolyte') {
    const wounded = state.units.filter((u) => u.side === 'enemy' && u !== enemy
      && isAlive(u) && u.hp < u.maxHp - 3); let bestHeal = null;
    for (const tile of reachable.values()) {
      for (const ally of wounded) {
        if (manhattan(tile.x, tile.y, ally.x, ally.y) > 2) continue;
        const score = (ally.maxHp - ally.hp) + (ally.classKey === 'warlord' ? 12 : 0) - tile.cost * 0.1;
        if (!bestHeal || score > bestHeal.score) bestHeal = { score, moveTo: tile, target: ally };
      }
    }
    if (bestHeal) return { kind: 'heal', moveTo: bestHeal.moveTo, target: bestHeal.target };
  }
  let best = null;
  for (const tile of reachable.values()) {
    for (const hero of heroes) {
      if (!canAttackFrom(state, enemy, hero, tile.x, tile.y)) continue; const score = scoreStrikeOption(state, enemy, tile, hero) - tile.cost * 0.05;
      if (!best || score > best.score) best = { score, moveTo: tile, target: hero };
    }
  }
  if (best && (!hurt || strikeNumbers(state, { ...enemy, x: best.moveTo.x, y: best.moveTo.y }, best.target).damage >= best.target.hp)) {
    return { kind: 'attack', moveTo: best.moveTo, target: best.target };
  }
  if (hurt) {
    let retreat = null;
    for (const tile of reachable.values()) {
      const nearest = Math.min(...heroes.map((h) => manhattan(tile.x, tile.y, h.x, h.y))); const terrain = terrainAt(state, tile.x, tile.y);
      const score = nearest * 1.6 + terrain.defense * 1.4 + terrain.heal * 1.2 - (terrain.hazard > 0 ? 6 : 0);
      if (!retreat || score > retreat.score) retreat = { score, moveTo: tile };
    }
    return { kind: 'retreat', moveTo: retreat?.moveTo ?? null, target: null };
  }
  const pressure = pressurePoint(state, heroes); let advance = null;
  for (const tile of reachable.values()) {
    const goal = pressure
      ? manhattan(tile.x, tile.y, pressure.x, pressure.y)
      : Math.min(...heroes.map((h) => manhattan(tile.x, tile.y, h.x, h.y))); const terrain = terrainAt(state, tile.x, tile.y);
    const score = -goal * 2 + terrain.defense * 0.6 + terrain.evade / 30 - (terrain.hazard > 0 ? 5 : 0);
    if (!advance || score > advance.score) advance = { score, moveTo: tile };
  }
  return { kind: 'advance', moveTo: advance?.moveTo ?? null, target: null };
}
export function computeEnemyIntents(state) {
  for (const enemy of state.units) {
    if (enemy.side !== 'enemy' || !isAlive(enemy)) continue;
    if (hasStatus(enemy, 'stun')) {
      enemy.intent = { kind: 'stunned', label: 'STUNNED' }; continue;
    }
    const action = chooseEnemyAction(state, enemy);
    if (action.kind === 'attack' && action.target) {
      const ghost = { ...enemy, x: action.moveTo.x, y: action.moveTo.y };
      const { damage } = strikeNumbers(state, ghost, action.target); const lethal = damage >= action.target.hp;
      enemy.intent = {
        kind: 'attack', target: action.target, lethal, label: `${lethal ? '☠' : '⚔'} ${action.target.name.split(' ').pop()}`,
      };
    } else if (action.kind === 'heal') {
      enemy.intent = { kind: 'heal', target: action.target, label: `✚ ${action.target.name.split(' ').pop()}` };
    } else if (action.kind === 'retreat') {
      enemy.intent = { kind: 'retreat', label: '⛨ retreat' };
    } else {
      enemy.intent = { kind: 'advance', label: '➜ advance' };
    }
  }
}

