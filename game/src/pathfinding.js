// Emberfall Tactics — movement ranges and paths. Dijkstra over terrain costs;
// allies can be passed through, enemies block, water stops everyone.

import { COLS, ROWS, inBoard, manhattan, tileKey } from './config.js';
import { terrainAt } from './terrain.js';
import { isAlive } from './units.js';

export function unitAt(state, x, y) {
  return state.units.find((u) => isAlive(u) && u.x === x && u.y === y) ?? null;
}

// Every tile the unit can end its move on, with the cheapest path to each.
// Returns a Map keyed "x,y" -> { x, y, cost, path: [{x,y}...] }.
export function computeMovementRange(state, unit) {
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] };
  best.set(tileKey(unit.x, unit.y), start);
  const frontier = [start];
  while (frontier.length > 0) {
    frontier.sort((a, b) => a.cost - b.cost);
    const node = frontier.shift();
    if (node.cost > (best.get(tileKey(node.x, node.y))?.cost ?? Infinity)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = node.x + dx, ny = node.y + dy;
      if (!inBoard(nx, ny)) continue;
      const terrain = terrainAt(state, nx, ny);
      if (!terrain.passable) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue; // enemies block the road
      const cost = node.cost + terrain.moveCost;
      if (cost > unit.move) continue;
      const key = tileKey(nx, ny);
      if (cost < (best.get(key)?.cost ?? Infinity)) {
        const entry = { x: nx, y: ny, cost, path: [...node.path, { x: nx, y: ny }] };
        best.set(key, entry);
        frontier.push(entry);
      }
    }
  }
  // Cannot stop on a tile another unit holds (own tile excepted).
  for (const [key, entry] of best) {
    const occupant = unitAt(state, entry.x, entry.y);
    if (occupant && occupant !== unit) best.delete(key);
  }
  return best;
}

// Tiles a unit could strike from a given square, honouring its range band and
// the +1 range a hill grants. Archer/Crossbowman have a dead zone up close.
export function computeAttackTiles(state, unit, fromX = unit.x, fromY = unit.y) {
  const bonus = terrainAt(state, fromX, fromY).rangeBonus;
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const dist = manhattan(fromX, fromY, x, y);
      if (dist >= unit.minRange && dist <= unit.maxRange + bonus) tiles.push({ x, y });
    }
  }
  return tiles;
}

export function canAttackFrom(state, attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  const bonus = terrainAt(state, fromX, fromY).rangeBonus;
  const dist = manhattan(fromX, fromY, defender.x, defender.y);
  return dist >= attacker.minRange && dist <= attacker.maxRange + bonus;
}

// The full threat picture for the overlay: blue tiles to move to, red tiles that
// can be struck from any of them. The board stays readable under both.
export function computeThreatOverlay(state, unit) {
  const moveTiles = computeMovementRange(state, unit);
  const attackKeys = new Set();
  for (const tile of moveTiles.values()) {
    for (const t of computeAttackTiles(state, unit, tile.x, tile.y)) {
      if (!moveTiles.has(tileKey(t.x, t.y))) attackKeys.add(tileKey(t.x, t.y));
    }
  }
  const attackTiles = [...attackKeys].map((key) => {
    const [x, y] = key.split(',').map(Number);
    return { x, y };
  });
  return { moveTiles, attackTiles };
}
