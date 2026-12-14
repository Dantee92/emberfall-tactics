// Emberfall Tactics — game state and turn flow. Player phase: each hero moves
// once and acts once (attack, ability, potion, or wait). Enemy phase: the Ashen
// host answers unit by unit. Three missions, one campaign, a map that ends.

import { readQueryParams, makeSeededRandom, manhattan, tileKey, clamp } from './config.js';
import { parseTerrainGrid, terrainAt } from './terrain.js';
import { makeUnit, isAlive, isReady, classOf, refreshUnitForPhase } from './units.js';
import { MISSIONS } from './missions.js';
import { unitAt, computeThreatOverlay, computeAttackTiles, canAttackFrom } from './pathfinding.js';
import { ABILITIES, resolveStrike, resolveAttackWithCounter, abilityAreaTiles } from './combat.js';
import { chooseEnemyAction } from './ai.js';
import { drawGame } from './render.js';
import { attachInput } from './input.js';
import { sfx, toggleMute } from './audio.js';
import { applyShotScene } from './shots.js';

const params = readQueryParams();
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const state = {
  random: makeSeededRandom(params.seed),
  missionIndex: clamp(params.mission, 0, MISSIONS.length - 1),
  mission: MISSIONS[0],
  grid: [],
  units: [],
  phase: 'title',
  turn: 1,
  selected: null,
  hoverUnit: null,
  cursor: { x: 1, y: 4 },
  mouse: { x: 0, y: 0 },
  overlay: null,
  attackTilesNow: null,
  hoverPath: null,
  previewTarget: null,
  previewLocked: false,
  abilityMode: null,
  banner: '',
  bannerT: 0,
  floaters: [],
  effects: [],
  log: [],
  stats: { damageDealt: 0, kills: 0, unitsLost: 0 },
  score: 0,
  stars: 0,
  busy: false,
  frozen: false,
  time: 0,
  uiButtons: [],
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function pushLog(line) {
  state.log.push(line);
  if (state.log.length > 6) state.log.shift();
}

function updateScore() {
  state.score = state.stats.damageDealt * 2 + state.stats.kills * 100;
}

function addFloater(x, y, text, color, big = false) {
  state.floaters.push({ x, y, text, color, t: 1.3, life: 1.3, big });
}

function showBanner(text) {
  state.banner = text;
  state.bannerT = 1.5;
  sfx.banner();
}

// ---------- mission setup ----------

function startMission(index) {
  state.missionIndex = clamp(index, 0, MISSIONS.length - 1);
  state.mission = MISSIONS[state.missionIndex];
  state.grid = parseTerrainGrid(state.mission.grid);
  state.units = [
    ...state.mission.playerSpawns.map(([cls, x, y, name]) => makeUnit(cls, x, y, name)),
    ...state.mission.enemySpawns.map(([cls, x, y, name]) => makeUnit(cls, x, y, name)),
  ];
  state.turn = 1;
  state.phase = 'player';
  state.selected = null;
  state.previewTarget = null;
  state.previewLocked = false;
  state.abilityMode = null;
  state.floaters = [];
  state.effects = [];
  state.stats = { damageDealt: 0, kills: 0, unitsLost: 0 };
  state.score = 0;
  state.stars = 0;
  state.busy = false;
  state.log = [state.mission.intro, state.mission.objective];
  const first = state.units.find((u) => u.side === 'player');
  if (first) selectUnit(first);
}

function selectUnit(unit) {
  state.selected = unit;
  state.abilityMode = null;
  state.previewTarget = null;
  state.previewLocked = false;
  state.hoverPath = null;
  state.cursor = { x: unit.x, y: unit.y };
  refreshOverlays();
}

function refreshOverlays() {
  const unit = state.selected;
  if (!unit) { state.overlay = null; state.attackTilesNow = null; return; }
  state.overlay = unit.moved ? null : computeThreatOverlay(state, unit);
  state.attackTilesNow = computeAttackTiles(state, unit);
}

function deselect() {
  state.selected = null;
  state.overlay = null;
  state.attackTilesNow = null;
  state.previewTarget = null;
  state.previewLocked = false;
  state.abilityMode = null;
  state.hoverPath = null;
}

function selectNextReadyHero() {
  const ready = state.units.filter((u) => u.side === 'player' && isReady(u));
  if (ready.length > 0) selectUnit(ready[0]);
  else deselect();
}

// ---------- movement & combat presentation ----------

async function animateMove(unit, path) {
  if (!path || path.length < 2) return;
  unit.animating = true;
  for (const step of path.slice(1)) {
    const fromX = unit.px, fromY = unit.py;
    const started = performance.now();
    sfx.step();
    while (performance.now() - started < 105) {
      const p = (performance.now() - started) / 105;
      unit.px = fromX + (step.x - fromX) * p;
      unit.py = fromY + (step.y - fromY) * p;
      await sleep(16);
    }
    unit.px = step.x; unit.py = step.y;
  }
  unit.tilesMovedThisTurn += path.length - 1;
  unit.x = path[path.length - 1].x;
  unit.y = path[path.length - 1].y;
  unit.moved = true;
  unit.animating = false;
}

async function presentStrikeEvent(event) {
  const { attacker, defender } = event;
  const ranged = manhattan(attacker.x, attacker.y, defender.x, defender.y) > 1;
  state.effects.push(ranged
    ? { type: 'arrow', x: defender.x, y: defender.y, fromX: attacker.x, fromY: attacker.y, t: 0.4, life: 0.4 }
    : { type: 'slash', x: defender.x, y: defender.y, t: 0.45, life: 0.45 });
  if (event.type === 'miss') {
    sfx.miss();
    addFloater(defender.x, defender.y, event.text, '#cfe8ff');
    pushLog(`${attacker.name} attacks ${defender.name} — ${event.text.toLowerCase()}.`);
  } else {
    sfx.hit();
    addFloater(defender.x, defender.y, event.text, defender.side === 'enemy' ? '#ffd76a' : '#ff7a66', true);
    pushLog(`${attacker.name} hits ${defender.name} for ${event.damage}${event.type === 'kill' ? ' — defeated!' : '.'}`);
    if (event.type === 'kill') sfx.death();
  }
  updateScore();
  await sleep(430);
}

async function performAttack(attacker, defender, options = {}) {
  state.busy = true;
  sfx.swing();
  const events = resolveAttackWithCounter(state, attacker, defender, options);
  for (const event of events) await presentStrikeEvent(event);
  attacker.acted = true;
  state.busy = false;
  if (!checkMissionEnd() && attacker.side === 'player') selectNextReadyHero();
}

async function performAbilityStrike(attacker, defender, abilityKey) {
  state.busy = true;
  sfx.swing();
  const options = abilityKey === 'shieldBash'
    ? { damageScale: 0.6 }
    : { powerBonus: attacker.tilesMovedThisTurn * 2 };
  const event = resolveStrike(state, attacker, defender, options);
  await presentStrikeEvent(event);
  if (abilityKey === 'shieldBash' && event.type !== 'miss' && isAlive(defender)) {
    defender.stunned = true;
    addFloater(defender.x, defender.y, 'STUNNED', '#ffe9a8', true);
    pushLog(`${defender.name} is stunned and will skip a phase!`);
    await sleep(350);
  }
  attacker.acted = true;
  attacker.cooldown = ABILITIES[abilityKey].cooldown;
  state.busy = false;
  if (!checkMissionEnd()) selectNextReadyHero();
}

async function performAreaAbility(caster, abilityKey, targetX, targetY) {
  state.busy = true;
  if (abilityKey === 'fireball') sfx.fireball(); else sfx.swing();
  const tiles = abilityAreaTiles(abilityKey, targetX, targetY);
  for (const tile of tiles) {
    state.effects.push({ type: 'blast', x: tile.x, y: tile.y, t: 0.6, life: 0.6 });
  }
  await sleep(280);
  const victims = state.units.filter((u) => isAlive(u) && u !== caster
    && tiles.some((t) => t.x === u.x && t.y === u.y)
    && (abilityKey === 'fireball' || u.side === 'enemy'));
  if (victims.length === 0) pushLog(`${ABILITIES[abilityKey].name} hits nothing but dirt.`);
  for (const victim of victims) {
    const event = resolveStrike(state, caster, victim, {
      damageScale: abilityKey === 'fireball' ? 0.8 : 0.7,
      magic: abilityKey === 'fireball',
    });
    await presentStrikeEvent(event);
  }
  caster.acted = true;
  caster.cooldown = ABILITIES[abilityKey].cooldown;
  state.busy = false;
  if (!checkMissionEnd()) selectNextReadyHero();
}

function healUnit(healer, target, amount, label) {
  const healed = Math.min(amount, target.maxHp - target.hp);
  target.hp += healed;
  state.effects.push({ type: 'heal', x: target.x, y: target.y, t: 0.7, life: 0.7 });
  addFloater(target.x, target.y, `+${healed}`, '#7de89a', true);
  sfx.heal();
  pushLog(`${label}: ${target.name} recovers ${healed} HP.`);
}

// ---------- mission end ----------

function checkMissionEnd() {
  const heroesAlive = state.units.some((u) => u.side === 'player' && isAlive(u));
  if (!heroesAlive) {
    state.phase = 'defeat';
    updateScore();
    sfx.defeat();
    pushLog('The Ember Company has fallen.');
    return true;
  }
  const boss = state.units.find((u) => u.classKey === 'warlord');
  const enemiesAlive = state.units.some((u) => u.side === 'enemy' && isAlive(u));
  const won = state.mission.winCondition === 'boss' ? (boss && !isAlive(boss)) : !enemiesAlive;
  if (won) {
    state.phase = 'victory';
    const heroHp = state.units.filter((u) => u.side === 'player').reduce((sum, u) => sum + Math.max(0, u.hp), 0);
    state.score = 600 + heroHp * 5 + Math.max(0, 10 - state.turn) * 40 - state.stats.unitsLost * 120 + state.stats.kills * 50;
    state.stars = state.stats.unitsLost === 0 && state.turn <= 7 ? 3 : state.stats.unitsLost <= 1 ? 2 : 1;
    sfx.victory();
    pushLog('Victory! The map is yours.');
    return true;
  }
  return false;
}

// ---------- enemy phase ----------

function applyFortHealing(side) {
  for (const unit of state.units) {
    if (unit.side !== side || !isAlive(unit)) continue;
    const terrain = terrainAt(state, unit.x, unit.y);
    if (terrain.heal > 0 && unit.hp < unit.maxHp) healUnit(unit, unit, terrain.heal, 'Fort rest');
  }
}

async function runEnemyPhase() {
  state.phase = 'enemy';
  deselect();
  showBanner('ENEMY PHASE');
  await sleep(850);
  const enemies = state.units.filter((u) => u.side === 'enemy' && isAlive(u));
  for (const enemy of enemies) refreshUnitForPhase(enemy);
  applyFortHealing('enemy');
  for (const enemy of enemies) {
    if (!isAlive(enemy)) continue;
    if (enemy.stunned) {
      enemy.stunned = false;
      addFloater(enemy.x, enemy.y, 'STUNNED — skips', '#ffe9a8');
      pushLog(`${enemy.name} is stunned and loses the turn.`);
      await sleep(550);
      continue;
    }
    state.cursor = { x: enemy.x, y: enemy.y };
    const action = chooseEnemyAction(state, enemy);
    if (action.moveTo && (action.moveTo.x !== enemy.x || action.moveTo.y !== enemy.y)) {
      state.busy = true;
      await animateMove(enemy, action.moveTo.path);
      state.busy = false;
    }
    if (action.target && isAlive(action.target) && canAttackFrom(state, enemy, action.target)) {
      await performAttack(enemy, action.target);
      if (state.phase === 'defeat' || state.phase === 'victory') return;
    } else {
      await sleep(180);
    }
  }
  if (checkMissionEnd()) return;
  state.turn += 1;
  state.phase = 'player';
  for (const hero of state.units.filter((u) => u.side === 'player')) refreshUnitForPhase(hero);
  applyFortHealing('player');
  showBanner(`TURN ${state.turn} — PLAYER PHASE`);
  pushLog(`Turn ${state.turn}. Your move, commander.`);
  selectNextReadyHero();
}

// ---------- player actions ----------

function activateAbility() {
  const unit = state.selected;
  if (!unit || state.phase !== 'player' || unit.acted || state.busy) return;
  const abilityKey = classOf(unit).ability;
  if (unit.cooldown > 0) { pushLog(`${ABILITIES[abilityKey].name} recharges in ${unit.cooldown} turn(s).`); return; }
  state.abilityMode = state.abilityMode === abilityKey ? null : abilityKey;
  state.previewTarget = null;
  state.previewLocked = false;
  if (state.abilityMode) {
    sfx.select();
    pushLog(`${ABILITIES[abilityKey].name}: ${ABILITIES[abilityKey].blurb} Choose a target.`);
  }
}

function tryUseAbilityAt(x, y) {
  const unit = state.selected;
  const abilityKey = state.abilityMode;
  if (!unit || !abilityKey) return;
  const ability = ABILITIES[abilityKey];
  const target = unitAt(state, x, y);
  const dist = manhattan(unit.x, unit.y, x, y);
  if (ability.target === 'enemy') {
    if (target && target.side === 'enemy' && dist >= ability.minRange && dist <= ability.maxRange) {
      if (state.previewTarget === target && state.previewLocked) {
        state.abilityMode = null;
        performAbilityStrike(unit, target, abilityKey);
      } else {
        state.previewTarget = target;
        state.previewLocked = true;
        pushLog('Preview shown — click the foe again or USE IT to commit.');
      }
    } else pushLog(`${ability.name} needs an enemy within range ${ability.minRange}-${ability.maxRange}.`);
  } else if (ability.target === 'ally') {
    if (target && target.side === 'player' && dist <= ability.maxRange) {
      state.abilityMode = null;
      healUnit(unit, target, 12, 'Mend');
      unit.acted = true;
      unit.cooldown = ability.cooldown;
      selectNextReadyHero();
    } else pushLog('Mend needs an ally within range 2.');
  } else { // tile-targeted area ability
    if (dist >= ability.minRange && dist <= ability.maxRange) {
      state.abilityMode = null;
      performAreaAbility(unit, abilityKey, x, y);
    } else pushLog(`${ability.name} must be aimed within range ${ability.minRange}-${ability.maxRange}.`);
  }
}

async function moveSelectedTo(entry) {
  const unit = state.selected;
  state.busy = true;
  state.previewTarget = null;
  state.previewLocked = false;
  await animateMove(unit, entry.path);
  state.busy = false;
  refreshOverlays();
  const targets = state.units.filter((u) => u.side === 'enemy' && isAlive(u) && canAttackFrom(state, unit, u));
  pushLog(targets.length > 0
    ? `${unit.name} advances. ${targets.length} foe(s) in range — hover for the preview.`
    : `${unit.name} advances. No foe in range: ability, potion, or Wait (5).`);
}

function onTileClick(x, y) {
  if (state.busy || state.phase !== 'player') return;
  state.cursor = { x, y };
  const clicked = unitAt(state, x, y);
  state.hoverUnit = clicked;
  if (state.abilityMode) { tryUseAbilityAt(x, y); return; }
  const unit = state.selected;
  if (unit && isReady(unit)) {
    if (clicked && clicked.side === 'enemy') {
      if (canAttackFrom(state, unit, clicked)) {
        if (state.previewTarget === clicked && state.previewLocked) {
          state.previewTarget = null;
          state.previewLocked = false;
          performAttack(unit, clicked);
        } else {
          state.previewTarget = clicked;
          state.previewLocked = true;
          sfx.select();
          pushLog('Damage preview open — click the foe again or ATTACK to commit.');
        }
      } else if (!unit.moved && state.overlay) {
        // March into range first, then show the preview from the new square.
        const spots = [...state.overlay.moveTiles.values()]
          .filter((tile) => canAttackFrom(state, unit, clicked, tile.x, tile.y))
          .sort((a, b) => (terrainAt(state, b.x, b.y).defense - terrainAt(state, a.x, a.y).defense) || (a.cost - b.cost));
        if (spots.length > 0) {
          moveSelectedTo(spots[0]).then(() => {
            state.previewTarget = clicked;
            state.previewLocked = true;
          });
        } else {
          pushLog(manhattan(unit.x, unit.y, clicked.x, clicked.y) < unit.minRange
            ? `${unit.name} cannot strike that close (range ${unit.minRange}-${unit.maxRange}). Step back!`
            : `${clicked.name} is out of ${unit.name}'s reach this turn.`);
        }
      } else {
        pushLog(`${clicked.name} is out of ${unit.name}'s range (${unit.minRange}-${unit.maxRange}).`);
      }
      return;
    }
    if (clicked === unit) {
      if (unit.moved) waitSelected();
      else pushLog(`${unit.name} ready. Blue = move, red = strike range.`);
      return;
    }
    if (clicked && clicked.side === 'player' && isReady(clicked)) {
      selectUnit(clicked);
      sfx.select();
      return;
    }
    if (!unit.moved && state.overlay) {
      const entry = state.overlay.moveTiles.get(tileKey(x, y));
      if (entry && (x !== unit.x || y !== unit.y)) { moveSelectedTo(entry); return; }
    }
  }
  if (clicked && clicked.side === 'player' && isReady(clicked)) {
    selectUnit(clicked);
    sfx.select();
  }
}

function onHover(x, y) {
  state.cursor = { x, y };
  state.hoverUnit = unitAt(state, x, y);
  const unit = state.selected;
  state.hoverPath = null;
  if (unit && state.phase === 'player' && !unit.moved && state.overlay) {
    const entry = state.overlay.moveTiles.get(tileKey(x, y));
    if (entry) state.hoverPath = entry.path;
  }
  if (!state.previewLocked && unit && state.phase === 'player' && isReady(unit)) {
    const hovered = state.hoverUnit;
    if (hovered && hovered.side === 'enemy'
        && (canAttackFrom(state, unit, hovered)
          || (state.abilityMode && ABILITIES[state.abilityMode].target === 'enemy'
            && manhattan(unit.x, unit.y, hovered.x, hovered.y) <= ABILITIES[state.abilityMode].maxRange))) {
      state.previewTarget = hovered;
    } else if (!state.abilityMode) {
      state.previewTarget = null;
    }
  }
}

function waitSelected() {
  const unit = state.selected;
  if (!unit || unit.acted) return;
  unit.acted = true;
  pushLog(`${unit.name} waits, watching the field.`);
  selectNextReadyHero();
}

function useFocusOrGuard(kind) {
  const unit = state.selected;
  if (!unit || state.phase !== 'player' || unit.acted || state.busy) return;
  if (kind === 'focus' && !unit.focused) {
    unit.focused = true;
    pushLog(`${unit.name} focuses: +20% hit on the next strike.`);
    sfx.select();
  } else if (kind === 'guard' && !unit.guarded) {
    unit.guarded = true;
    pushLog(`${unit.name} guards: -3 damage taken until next turn.`);
    sfx.select();
  }
}

function usePotion() {
  const unit = state.selected;
  if (!unit || state.phase !== 'player' || unit.acted || state.busy) return;
  if (unit.potions <= 0) { pushLog(`${unit.name} has no potions left.`); return; }
  unit.potions -= 1;
  healUnit(unit, unit, 8, 'Potion');
  unit.acted = true;
  selectNextReadyHero();
}

function endTurn() {
  if (state.phase !== 'player' || state.busy) return;
  runEnemyPhase();
}

function onButton(id) {
  if (id === 'mute') { toggleMute(); return; }
  if (state.busy && id !== 'mute') return;
  switch (id) {
    case 'start':
      state.phase = 'player';
      showBanner('TURN 1 — PLAYER PHASE');
      pushLog('Select a hero. Blue tiles move, red tiles strike.');
      break;
    case 'endTurn': endTurn(); break;
    case 'restart': startMission(state.missionIndex); showBanner('PLAYER PHASE'); break;
    case 'nextMission': startMission(state.missionIndex + 1); showBanner('PLAYER PHASE'); break;
    case 'restartCampaign': startMission(0); showBanner('PLAYER PHASE'); break;
    case 'ability': activateAbility(); break;
    case 'focus': useFocusOrGuard('focus'); break;
    case 'guard': useFocusOrGuard('guard'); break;
    case 'potion': usePotion(); break;
    case 'confirmAttack': {
      const unit = state.selected;
      const target = state.previewTarget;
      if (!unit || !target) break;
      if (state.abilityMode) {
        const abilityKey = state.abilityMode;
        state.abilityMode = null;
        state.previewTarget = null;
        state.previewLocked = false;
        performAbilityStrike(unit, target, abilityKey);
      } else {
        state.previewTarget = null;
        state.previewLocked = false;
        performAttack(unit, target);
      }
      break;
    }
    default: break;
  }
}

function onKey(key) {
  const lower = key.toLowerCase();
  if (lower === 'm') { toggleMute(); return; }
  if (state.phase === 'title' && (key === 'Enter' || key === ' ')) { onButton('start'); return; }
  if ((state.phase === 'victory' || state.phase === 'defeat') && key === 'Enter') {
    onButton(state.phase === 'victory' && state.missionIndex < 2 ? 'nextMission' : 'restart');
    return;
  }
  if (lower === 'r' && state.phase !== 'title') { onButton('restart'); return; }
  if (state.phase !== 'player' || state.busy) return;
  const moves = {
    arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
  };
  if (moves[lower]) {
    const [dx, dy] = moves[lower];
    onHover(clamp(state.cursor.x + dx, 0, 11), clamp(state.cursor.y + dy, 0, 8));
  } else if (key === 'Enter' || key === ' ') {
    onTileClick(state.cursor.x, state.cursor.y);
  } else if (key === 'Escape') {
    if (state.abilityMode) state.abilityMode = null;
    else if (state.previewLocked) { state.previewTarget = null; state.previewLocked = false; }
    else deselect();
  } else if (key === 'Tab') {
    const ready = state.units.filter((u) => u.side === 'player' && isReady(u));
    if (ready.length > 0) {
      const at = ready.indexOf(state.selected);
      selectUnit(ready[(at + 1) % ready.length]);
      sfx.select();
    }
  } else if (lower === 'e') endTurn();
  else if (key === '1') activateAbility();
  else if (key === '2') useFocusOrGuard('focus');
  else if (key === '3') useFocusOrGuard('guard');
  else if (key === '4') usePotion();
  else if (key === '5') waitSelected();
}

// ---------- boot & render loop ----------

startMission(state.missionIndex);
if (params.shot) {
  applyShotScene(state, params.shot, {
    startMission,
    selectUnit,
    refreshAttackTiles: refreshOverlays,
  });
} else {
  state.phase = 'title';
  deselect();
}
attachInput(canvas, state, { onTileClick, onHover, onButton, onKey });
canvas.focus();

let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (!state.frozen) {
    state.time += dt;
    if (state.bannerT > 0) state.bannerT -= dt;
    for (const floater of state.floaters) floater.t -= dt;
    state.floaters = state.floaters.filter((f) => f.t > 0);
    for (const fx of state.effects) fx.t -= dt;
    state.effects = state.effects.filter((f) => f.t > 0);
    for (const unit of state.units) {
      if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - dt * 2.2);
      if (!unit.animating) {
        unit.px += (unit.x - unit.px) * Math.min(1, dt * 14);
        unit.py += (unit.y - unit.py) * Math.min(1, dt * 14);
      }
    }
  }
  drawGame(state, ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for automated play-testing in a headless browser.
window.__emberfall = {
  state, startMission, selectUnit, onTileClick, onHover, onButton, onKey, endTurn,
  activateAbility, tryUseAbilityAt, checkMissionEnd,
};
