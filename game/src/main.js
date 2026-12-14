// Emberfall Tactics — game state and turn flow. Player phase: each hero moves
// once and acts once (attack, ability, item, or wait). Enemy phase: the Ashen
// host answers unit by unit. Six missions (rout, defend, seize, escort,
// survive, slay the boss), hero levels carried across the campaign, status
// effects ticking, reinforcements arriving, and a map that always ends.
import { readQueryParams, makeSeededRandom, manhattan, tileKey, clamp, DIFFICULTIES } from './config.js';
import { parseTerrainGrid, terrainAt, terrainKeyAt } from './terrain.js';
import { makeUnit, isAlive, isReady, classOf, refreshUnitForPhase } from './units.js';
import { MISSIONS } from './missions.js';
import { unitAt, computeThreatOverlay, computeAttackTiles, canAttackFrom } from './pathfinding.js';
import { ABILITIES, resolveStrike, resolveAttackWithCounter, abilityAreaTiles } from './combat.js';
import { chooseEnemyAction, computeEnemyIntents } from './ai.js';
import { applyStatus, clearStatuses, tickDamageStatuses, expirePhaseStatuses, STATUS_DEFS } from './status-effects.js';
import { freshCampaign, applyCampaignRecord, gainXp, displayClassName } from './leveling.js';
import { hitSparks, deathBurst, healSparkles, levelUpFountain, statusPuff, updateParticles } from './particles.js';
import { drawGame } from './render.js';
import { attachInput } from './input.js';
import { sfx, toggleMute } from './audio.js';
import { startMusic } from './music.js';
import { applyShotScene } from './shots.js';
const params = readQueryParams(); const canvas = document.getElementById('game'); const ctx = canvas.getContext('2d');
const state = {
  random: makeSeededRandom(params.seed), missionIndex: clamp(params.mission, 0, MISSIONS.length - 1), mission: MISSIONS[0], grid: [], units: [],
  phase: 'title', turn: 1, selected: null, hoverUnit: null, cursor: { x: 1, y: 4 }, mouse: { x: 0, y: 0 }, overlay: null, attackTilesNow: null,
  hoverPath: null, previewTarget: null, previewLocked: false, abilityMode: null, itemMode: null, difficulty: 'normal', campaign: freshCampaign(),
  missionStars: [0, 0, 0, 0, 0, 0], reinforcementsSent: [], banner: '', bannerT: 0, floaters: [], effects: [], particles: [], shake: 0, log: [],
  stats: { damageDealt: 0, kills: 0, unitsLost: 0 }, score: 0, stars: 0, busy: false, frozen: false, time: 0, uiButtons: [],
}; const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function pushLog(line) {
  state.log.push(line); if (state.log.length > 6) state.log.shift();
}
function updateScore() {
  state.score = state.stats.damageDealt * 2 + state.stats.kills * 100;
}
function addFloater(x, y, text, color, big = false) {
  state.floaters.push({ x, y, text, color, t: 1.3, life: 1.3, big });
}
function showBanner(text) {
  state.banner = text; state.bannerT = 1.5; if (text.includes('ENEMY') || text.includes('WAVE')) sfx.enemyBanner(); else sfx.banner();
}
function refreshIntents() {
  if (state.phase === 'player' || state.phase === 'title' || state.phase === 'campaign') {
    computeEnemyIntents(state);
  }
}
function awardXp(unit, amount) {
  const levelUps = gainXp(state, unit, amount);
  for (const up of levelUps) {
    levelUpFountain(state, unit.x, unit.y); addFloater(unit.x, unit.y, `LEVEL UP! Lv${up.level}`, '#ffe9a8', true); sfx.levelUp();
    pushLog(up.promoted
      ? `${unit.name} is promoted to ${displayClassName(unit, classOf(unit).name)}! +${up.hpGain} HP, +${up.atkGain} ATK, +${up.defGain} DEF.`
      : `${unit.name} reaches level ${up.level}! +${up.hpGain} HP, +${up.atkGain} ATK${up.defGain ? `, +${up.defGain} DEF` : ''}.`);
  }
  return levelUps;
}
function spawnEnemy(classKey, x, y, name) {
  const unit = makeUnit(classKey, x, y, name); const scale = DIFFICULTIES[state.difficulty];
  unit.maxHp = Math.round(unit.maxHp * scale.enemyHp); unit.hp = unit.maxHp; unit.atk = Math.max(1, unit.atk + scale.enemyAtk); return unit;
}
function startMission(index) {
  state.missionIndex = clamp(index, 0, MISSIONS.length - 1); state.mission = MISSIONS[state.missionIndex];
  state.grid = parseTerrainGrid(state.mission.grid);
  state.units = [
    ...state.mission.playerSpawns.map(([cls, x, y, name]) =>
      applyCampaignRecord(makeUnit(cls, x, y, name), state.campaign[cls])),
    ...state.mission.enemySpawns.map(([cls, x, y, name]) => spawnEnemy(cls, x, y, name)),
  ]; state.turn = 1; state.phase = 'player'; state.selected = null; state.previewTarget = null;
  state.previewLocked = false; state.abilityMode = null; state.itemMode = null; state.floaters = [];
  state.effects = []; state.particles = []; state.shake = 0; state.reinforcementsSent = [];
  state.stats = { damageDealt: 0, kills: 0, unitsLost: 0 }; state.score = 0; state.stars = 0; state.busy = false;
  state.log = [state.mission.intro, state.mission.objective]; const first = state.units.find((u) => u.side === 'player' && u.classKey !== 'pilgrim');
  if (first) selectUnit(first); refreshIntents();
}
function selectUnit(unit) {
  state.selected = unit; state.abilityMode = null; state.itemMode = null; state.previewTarget = null;
  state.previewLocked = false; state.hoverPath = null; state.cursor = { x: unit.x, y: unit.y }; refreshOverlays();
}
function refreshOverlays() {
  const unit = state.selected;
  if (!unit) { state.overlay = null; state.attackTilesNow = null; return; }
  state.overlay = unit.moved ? null : computeThreatOverlay(state, unit); state.attackTilesNow = computeAttackTiles(state, unit);
}
function deselect() {
  state.selected = null; state.overlay = null; state.attackTilesNow = null; state.previewTarget = null;
  state.previewLocked = false; state.abilityMode = null; state.itemMode = null; state.hoverPath = null;
}
function selectNextReadyHero() {
  const ready = state.units.filter((u) => u.side === 'player' && isReady(u)); if (ready.length > 0) selectUnit(ready[0]); else deselect();
}
async function animateMove(unit, path) {
  if (!path || path.length < 2) return; unit.animating = true;
  for (const step of path.slice(1)) {
    const fromX = unit.px, fromY = unit.py; const started = performance.now(); sfx.step();
    while (performance.now() - started < 105) {
      const p = (performance.now() - started) / 105; unit.px = fromX + (step.x - fromX) * p; unit.py = fromY + (step.y - fromY) * p; await sleep(16);
    }
    unit.px = step.x; unit.py = step.y;
  }
  unit.tilesMovedThisTurn += path.length - 1; unit.x = path[path.length - 1].x; unit.y = path[path.length - 1].y;
  unit.moved = true; unit.animating = false;
}
async function presentStrikeEvent(event) {
  const { attacker, defender } = event; const ranged = manhattan(attacker.x, attacker.y, defender.x, defender.y) > 1;
  const dx = Math.sign(defender.x - attacker.x), dy = Math.sign(defender.y - attacker.y);
  attacker.lungeX = dx * (ranged ? 0.14 : 0.34); attacker.lungeY = dy * (ranged ? 0.14 : 0.34); if (ranged) sfx.bow();
  state.effects.push(ranged
    ? { type: 'arrow', x: defender.x, y: defender.y, fromX: attacker.x, fromY: attacker.y, t: 0.4, life: 0.4 }
    : { type: 'slash', x: defender.x, y: defender.y, t: 0.45, life: 0.45 });
  if (event.type === 'miss') {
    sfx.miss(); addFloater(defender.x, defender.y, event.text, '#cfe8ff');
    pushLog(`${attacker.name} attacks ${defender.name} — ${event.text.toLowerCase()}.`);
  } else {
    if (event.crit) { sfx.crit(); state.shake = Math.max(state.shake, 9); }
    else sfx.hit(); hitSparks(state, defender.x, defender.y, event.crit); addFloater(defender.x, defender.y, event.text,
      event.crit ? '#ffe9a8' : defender.side === 'enemy' ? '#ffd76a' : '#ff7a66', true);
    if (event.flanked) addFloater(defender.x, defender.y - 0.55, 'FLANK!', '#8fe89a');
    pushLog(`${attacker.name} ${event.crit ? 'CRITS' : 'hits'} ${defender.name} for ${event.damage}${event.flanked ? ' (flanked!)' : ''}${event.type === 'kill' ? ' — defeated!' : '.'}`);
    if (event.appliedStatus) {
      const def = STATUS_DEFS[event.appliedStatus]; statusPuff(state, defender.x, defender.y, def.color);
      addFloater(defender.x, defender.y - 0.55, def.name.toUpperCase(), def.color, true);
      pushLog(`${defender.name} is ${def.name.toLowerCase()}! ${def.blurb}`);
      if (event.appliedStatus === 'poison') sfx.poison(); if (event.appliedStatus === 'burn') sfx.burn();
    }
    if (event.type === 'kill') {
      sfx.death(); state.shake = Math.max(state.shake, 7); deathBurst(state, defender.x, defender.y, defender.side);
      if (attacker.side === 'player') awardXp(attacker, defender.classKey === 'warlord' ? 60 : 22);
    } else if (attacker.side === 'player') {
      awardXp(attacker, 7);
    }
  }
  updateScore(); await sleep(event.crit || event.type === 'kill' ? 560 : 430);
}
async function performAttack(attacker, defender, options = {}) {
  state.busy = true; sfx.swing(); const events = resolveAttackWithCounter(state, attacker, defender, options);
  for (const event of events) await presentStrikeEvent(event); attacker.acted = true; state.busy = false;
  if (!checkMissionEnd() && attacker.side === 'player') selectNextReadyHero(); refreshIntents();
}
async function performAbilityStrike(attacker, defender, abilityKey) {
  state.busy = true; sfx.swing();
  const options = abilityKey === 'shieldBash'
    ? { damageScale: 0.6 }
    : { powerBonus: attacker.tilesMovedThisTurn * 2 }; const event = resolveStrike(state, attacker, defender, options); await presentStrikeEvent(event);
  if (abilityKey === 'shieldBash' && event.type !== 'miss' && isAlive(defender)) {
    applyStatus(defender, 'stun', 1); statusPuff(state, defender.x, defender.y, STATUS_DEFS.stun.color);
    addFloater(defender.x, defender.y - 0.55, 'STUNNED', '#ffe9a8', true);
    pushLog(`${defender.name} is stunned and will skip a phase!`); sfx.stun(); await sleep(350);
  }
  attacker.acted = true; attacker.cooldown = ABILITIES[abilityKey].cooldown; state.busy = false;
  if (!checkMissionEnd()) selectNextReadyHero(); refreshIntents();
}
async function performAreaAbility(caster, abilityKey, targetX, targetY) {
  state.busy = true;
  if (abilityKey === 'fireball') { sfx.fireball(); state.shake = Math.max(state.shake, 8); }
  else sfx.bow(); const tiles = abilityAreaTiles(abilityKey, targetX, targetY);
  for (const tile of tiles) {
    state.effects.push({ type: 'blast', x: tile.x, y: tile.y, t: 0.6, life: 0.6 });
    if (abilityKey === 'fireball') statusPuff(state, tile.x, tile.y, '#ff7a2e');
  }
  await sleep(300);
  const victims = state.units.filter((u) => isAlive(u) && u !== caster
    && tiles.some((t) => t.x === u.x && t.y === u.y)
    && (abilityKey === 'fireball' || u.side === 'enemy')); if (victims.length === 0) pushLog(`${ABILITIES[abilityKey].name} hits nothing but dirt.`);
  for (const victim of victims) {
    const event = resolveStrike(state, caster, victim, {
      damageScale: abilityKey === 'fireball' ? 0.8 : 0.7, magic: abilityKey === 'fireball',
      statusOnHit: abilityKey === 'fireball' ? { key: 'burn', turns: 2 } : { key: 'slow', turns: 1 },
    }); await presentStrikeEvent(event);
  }
  caster.acted = true; caster.cooldown = ABILITIES[abilityKey].cooldown; state.busy = false;
  if (!checkMissionEnd()) selectNextReadyHero(); refreshIntents();
}
function healUnit(healer, target, amount, label) {
  const healed = Math.min(amount, target.maxHp - target.hp); target.hp += healed;
  state.effects.push({ type: 'heal', x: target.x, y: target.y, t: 0.7, life: 0.7 });
  healSparkles(state, target.x, target.y); addFloater(target.x, target.y, `+${healed}`, '#7de89a', true); sfx.heal();
  pushLog(`${label}: ${target.name} recovers ${healed} HP.`); if (healer !== target && healer.side === 'player') awardXp(healer, 9);
}
function winMission(reason) {
  state.phase = 'victory'; const heroHp = state.units.filter((u) => u.side === 'player').reduce((sum, u) => sum + Math.max(0, u.hp), 0);
  const par = state.mission.parTurns ?? 8;
  state.score = Math.round((600 + heroHp * 5 + Math.max(0, par + 3 - state.turn) * 40
    - state.stats.unitsLost * 120 + state.stats.kills * 50) * DIFFICULTIES[state.difficulty].score);
  state.stars = state.stats.unitsLost === 0 && state.turn <= par ? 3 : state.stats.unitsLost <= 1 ? 2 : 1;
  state.missionStars[state.missionIndex] = Math.max(state.missionStars[state.missionIndex], state.stars);
  for (const hero of state.units.filter((u) => u.side === 'player' && isAlive(u))) awardXp(hero, 12); sfx.victory();
  pushLog(`Victory! ${reason}`); return true;
}
function loseMission(reason) {
  state.phase = 'defeat'; updateScore(); sfx.defeat(); pushLog(reason); return true;
}
function checkMissionEnd() {
  const heroesAlive = state.units.some((u) => u.side === 'player' && u.classKey !== 'pilgrim' && isAlive(u));
  if (!heroesAlive) return loseMission('The Ember Company has fallen.'); const pilgrim = state.units.find((u) => u.classKey === 'pilgrim');
  if (state.mission.winCondition === 'escort' && pilgrim && !isAlive(pilgrim)) {
    return loseMission('Sister Ash has fallen, and the ember-flame with her.');
  }
  const boss = state.units.find((u) => u.classKey === 'warlord'); const enemiesAlive = state.units.some((u) => u.side === 'enemy' && isAlive(u));
  switch (state.mission.winCondition) {
    case 'boss':
      if (boss && !isAlive(boss)) return winMission('The Ashen Warlord is slain — the host breaks!'); break;
    case 'seize': {
      const seizer = state.units.find((u) => u.side === 'player' && isAlive(u)
        && terrainKeyAt(state, u.x, u.y) === 'gate');
      if (seizer) { sfx.seize(); return winMission(`${seizer.name} seizes the Ember Gate!`); }
      if (!enemiesAlive) return winMission('The guard is routed — the Gate is yours.'); break;
    }
    case 'escort':
      if (pilgrim && isAlive(pilgrim) && terrainKeyAt(state, pilgrim.x, pilgrim.y) === 'gate') {
        sfx.seize(); return winMission('Sister Ash reaches the Ember Gate — the flame is lit!');
      }
      if (!enemiesAlive) return winMission('The ambush is routed — the road is safe.'); break;
    case 'defend':
    case 'survive':
      if (state.turn > state.mission.turnsToSurvive) {
        return winMission(state.mission.winCondition === 'defend'
          ? 'Dawn breaks — Ember Fort still stands!' : 'You endured the Night of Embers!');
      }
      if (!enemiesAlive && state.reinforcementsSent.length >= (state.mission.reinforcements?.length ?? 0)) {
        return winMission('Every wave is broken. The field is yours.');
      }
      break;
    default: // rout
      if (!enemiesAlive) return winMission('Every raider is defeated. The road is clear.');
  }
  return false;
}
function applyFortHealing(side) {
  for (const unit of state.units) {
    if (unit.side !== side || !isAlive(unit)) continue; const terrain = terrainAt(state, unit.x, unit.y);
    if (terrain.heal > 0 && unit.hp < unit.maxHp) healUnit(unit, unit, terrain.heal, 'Fort rest');
  }
}
async function applyPhaseStartEffects(side) {
  for (const event of tickDamageStatuses(state, side)) {
    const def = STATUS_DEFS[event.key]; statusPuff(state, event.unit.x, event.unit.y, def.color);
    addFloater(event.unit.x, event.unit.y, `${def.label} -${event.damage}`, def.color, true);
    pushLog(`${event.unit.name} suffers ${event.damage} ${def.name.toLowerCase()} damage${event.died ? ' — and falls!' : '.'}`);
    if (event.key === 'poison') sfx.poison(); else sfx.burn();
    if (event.died) {
      if (event.unit.side === 'enemy') state.stats.kills += 1; else state.stats.unitsLost += 1;
      deathBurst(state, event.unit.x, event.unit.y, event.unit.side); sfx.death();
    }
    await sleep(420);
  }
  for (const unit of state.units) {
    if (unit.side !== side || !isAlive(unit)) continue; const terrain = terrainAt(state, unit.x, unit.y);
    if (terrain.hazard > 0) {
      unit.hp = Math.max(0, unit.hp - terrain.hazard); unit.flash = 1; applyStatus(unit, 'burn', 1); statusPuff(state, unit.x, unit.y, '#ff7a2e');
      addFloater(unit.x, unit.y, `EMBER -${terrain.hazard}`, '#ff9a5c', true);
      pushLog(`${unit.name} stands in the ember field and catches fire!`); sfx.burn();
      if (!isAlive(unit)) {
        if (unit.side === 'enemy') state.stats.kills += 1; else state.stats.unitsLost += 1; deathBurst(state, unit.x, unit.y, unit.side);
      }
      await sleep(420);
    }
  }
  applyFortHealing(side); updateScore(); return checkMissionEnd();
}
async function spawnReinforcements() {
  const waves = state.mission.reinforcements ?? [];
  for (let i = 0; i < waves.length; i++) {
    if (waves[i].turn !== state.turn || state.reinforcementsSent.includes(i)) continue;
    state.reinforcementsSent.push(i); showBanner('⚠ REINFORCEMENTS!');
    pushLog('Ashen reinforcements arrive at the edge of the field!'); await sleep(800);
    for (const [cls, x, y, name] of waves[i].spawns) {
      let spot = { x, y };
      if (unitAt(state, x, y)) {
        outer: for (let r = 1; r < 4; r++) {
          for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && ny >= 0 && nx < 12 && ny < 9 && !unitAt(state, nx, ny)
                && terrainAt(state, nx, ny).passable) { spot = { x: nx, y: ny }; break outer; }
          }
        }
      }
      const unit = spawnEnemy(cls, spot.x, spot.y, name); state.units.push(unit);
      statusPuff(state, spot.x, spot.y, '#ff8a7a'); addFloater(spot.x, spot.y, '!', '#ff8a7a', true);
    }
    await sleep(450);
  }
}
async function runEnemyPhase() {
  expirePhaseStatuses(state, 'player'); state.phase = 'enemy'; deselect(); showBanner('ENEMY PHASE'); await sleep(850); await spawnReinforcements();
  const enemies = state.units.filter((u) => u.side === 'enemy' && isAlive(u));
  for (const enemy of enemies) refreshUnitForPhase(enemy); if (await applyPhaseStartEffects('enemy')) return;
  for (const enemy of enemies) {
    if (!isAlive(enemy)) continue;
    if (enemy.statuses?.stun > 0) {
      addFloater(enemy.x, enemy.y, 'STUNNED — skips', '#ffe9a8');
      pushLog(`${enemy.name} is stunned and loses the turn.`); sfx.stun(); await sleep(550); continue;
    }
    state.cursor = { x: enemy.x, y: enemy.y }; const action = chooseEnemyAction(state, enemy);
    if (action.moveTo && (action.moveTo.x !== enemy.x || action.moveTo.y !== enemy.y)) {
      state.busy = true; await animateMove(enemy, action.moveTo.path); state.busy = false;
    }
    if (action.kind === 'heal' && action.target && isAlive(action.target)) {
      healUnit(enemy, action.target, 10, 'Acolyte mend'); pushLog(`The Acolyte mends ${action.target.name} — kill her first!`); await sleep(480);
    } else if (action.kind === 'retreat') {
      enemy.guarded = true; if (enemy.hp < enemy.maxHp) healUnit(enemy, enemy, 3, 'Falling back');
      addFloater(enemy.x, enemy.y, '⛨ GUARD', '#cfe8ff'); pushLog(`${enemy.name} falls back to cover and guards.`); await sleep(420);
    } else if (action.target && isAlive(action.target) && canAttackFrom(state, enemy, action.target)) {
      await performAttack(enemy, action.target); if (state.phase === 'defeat' || state.phase === 'victory') return;
    } else {
      await sleep(180);
    }
    if (checkMissionEnd()) return;
  }
  expirePhaseStatuses(state, 'enemy'); if (checkMissionEnd()) return; state.turn += 1;
  if (checkMissionEnd()) return; // defend/survive: the clock wins it
  state.phase = 'player'; for (const hero of state.units.filter((u) => u.side === 'player')) refreshUnitForPhase(hero);
  if (await applyPhaseStartEffects('player')) return; showBanner(`TURN ${state.turn} — PLAYER PHASE`);
  pushLog(`Turn ${state.turn}. Your move, commander.`); selectNextReadyHero(); refreshIntents();
}
function activateAbility() {
  const unit = state.selected; if (!unit || state.phase !== 'player' || unit.acted || state.busy) return; const abilityKey = classOf(unit).ability;
  if (!abilityKey) { pushLog(`${unit.name} has no ability — move her to the gate, or Wait (5).`); return; }
  if (unit.cooldown > 0) { pushLog(`${ABILITIES[abilityKey].name} recharges in ${unit.cooldown} turn(s).`); return; }
  state.itemMode = null; state.abilityMode = state.abilityMode === abilityKey ? null : abilityKey;
  state.previewTarget = null; state.previewLocked = false;
  if (state.abilityMode) {
    sfx.select(); pushLog(`${ABILITIES[abilityKey].name}: ${ABILITIES[abilityKey].blurb} Choose a target.`);
  }
}
function tryUseAbilityAt(x, y) {
  const unit = state.selected; const abilityKey = state.abilityMode; if (!unit || !abilityKey) return;
  const ability = ABILITIES[abilityKey]; const target = unitAt(state, x, y); const dist = manhattan(unit.x, unit.y, x, y);
  if (ability.target === 'enemy') {
    if (target && target.side === 'enemy' && dist >= ability.minRange && dist <= ability.maxRange) {
      if (state.previewTarget === target && state.previewLocked) {
        state.abilityMode = null; performAbilityStrike(unit, target, abilityKey);
      } else {
        state.previewTarget = target; state.previewLocked = true; pushLog('Preview shown — click the foe again or USE IT to commit.');
      }
    } else pushLog(`${ability.name} needs an enemy within range ${ability.minRange}-${ability.maxRange}.`);
  } else if (ability.target === 'ally') {
    if (target && target.side === 'player' && dist <= ability.maxRange) {
      state.abilityMode = null; healUnit(unit, target, 12, 'Mend'); const cleansed = clearStatuses(target);
      if (cleansed.length > 0) {
        addFloater(target.x, target.y - 0.55, 'CLEANSED', '#c8ffd8', true);
        pushLog(`Mend cleanses ${target.name} of ${cleansed.map((k) => STATUS_DEFS[k].name.toLowerCase()).join(' and ')}.`);
      }
      unit.acted = true; unit.cooldown = ability.cooldown; selectNextReadyHero(); refreshIntents();
    } else pushLog('Mend needs an ally within range 2.');
  } else { // tile-targeted area ability
    if (dist >= ability.minRange && dist <= ability.maxRange) {
      state.abilityMode = null; performAreaAbility(unit, abilityKey, x, y);
    } else pushLog(`${ability.name} must be aimed within range ${ability.minRange}-${ability.maxRange}.`);
  }
}
async function moveSelectedTo(entry) {
  const unit = state.selected; state.busy = true; state.previewTarget = null; state.previewLocked = false;
  await animateMove(unit, entry.path); state.busy = false; refreshOverlays(); refreshIntents();
  if (checkMissionEnd()) return; // seize / escort: reaching the gate wins now
  const targets = state.units.filter((u) => u.side === 'enemy' && isAlive(u) && canAttackFrom(state, unit, u));
  pushLog(targets.length > 0
    ? `${unit.name} advances. ${targets.length} foe(s) in range — hover for the preview.`
    : `${unit.name} advances. No foe in range: ability, item, or Wait (5).`);
}
async function throwBombAt(unit, target) {
  state.busy = true; unit.bombs -= 1; sfx.bomb(); state.shake = Math.max(state.shake, 7);
  state.effects.push({ type: 'blast', x: target.x, y: target.y, t: 0.6, life: 0.6 });
  statusPuff(state, target.x, target.y, '#ffb03b'); await sleep(260);
  const event = resolveStrike(state, unit, target, {
    flatDamage: 7, ignoreDefense: true, noCounter: true, noCrit: true, hitBonus: 12,
  }); await presentStrikeEvent(event); unit.acted = true; state.busy = false;
  if (!checkMissionEnd()) selectNextReadyHero(); refreshIntents();
}
function onTileClick(x, y) {
  startMusic(); if (state.busy || state.phase !== 'player') return; state.cursor = { x, y };
  const clicked = unitAt(state, x, y); state.hoverUnit = clicked;
  if (state.itemMode === 'bomb') {
    const unit = state.selected; const dist = unit ? manhattan(unit.x, unit.y, x, y) : 99;
    if (unit && clicked && clicked.side === 'enemy' && dist >= 2 && dist <= 3) {
      state.itemMode = null; throwBombAt(unit, clicked);
    } else pushLog('Bomb: click an enemy at range 2-3 (amber tiles). Esc cancels.'); return;
  }
  if (state.abilityMode) { tryUseAbilityAt(x, y); return; }
  const unit = state.selected;
  if (unit && isReady(unit)) {
    if (clicked && clicked.side === 'enemy' && unit.classKey === 'pilgrim') {
      pushLog('Sister Ash cannot fight — move her toward the glowing gate!'); return;
    }
    if (clicked && clicked.side === 'enemy') {
      if (canAttackFrom(state, unit, clicked)) {
        if (state.previewTarget === clicked && state.previewLocked) {
          state.previewTarget = null; state.previewLocked = false; performAttack(unit, clicked);
        } else {
          state.previewTarget = clicked; state.previewLocked = true; sfx.select();
          pushLog('Damage preview open — click the foe again or ATTACK to commit.');
        }
      } else if (!unit.moved && state.overlay) {
        const spots = [...state.overlay.moveTiles.values()]
          .filter((tile) => canAttackFrom(state, unit, clicked, tile.x, tile.y))
          .sort((a, b) => (terrainAt(state, b.x, b.y).defense - terrainAt(state, a.x, a.y).defense) || (a.cost - b.cost));
        if (spots.length > 0) {
          moveSelectedTo(spots[0]).then(() => {
            state.previewTarget = clicked; state.previewLocked = true; });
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
      if (unit.moved) waitSelected(); else pushLog(`${unit.name} ready. Blue = move, red = strike range.`); return;
    }
    if (clicked && clicked.side === 'player' && isReady(clicked)) {
      selectUnit(clicked); sfx.select(); return;
    }
    if (!unit.moved && state.overlay) {
      const entry = state.overlay.moveTiles.get(tileKey(x, y));
      if (entry && (x !== unit.x || y !== unit.y)) { moveSelectedTo(entry); return; }
    }
  }
  if (clicked && clicked.side === 'player' && isReady(clicked)) {
    selectUnit(clicked); sfx.select();
  }
}
function onHover(x, y) {
  state.cursor = { x, y }; state.hoverUnit = unitAt(state, x, y); const unit = state.selected; state.hoverPath = null;
  if (unit && state.phase === 'player' && !unit.moved && state.overlay) {
    const entry = state.overlay.moveTiles.get(tileKey(x, y)); if (entry) state.hoverPath = entry.path;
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
  const unit = state.selected; if (!unit || unit.acted) return; unit.acted = true;
  pushLog(`${unit.name} waits, watching the field.`); if (checkMissionEnd()) return; selectNextReadyHero(); refreshIntents();
}
function useFocusOrGuard(kind) {
  const unit = state.selected; if (!unit || state.phase !== 'player' || unit.acted || state.busy) return;
  if (kind === 'focus' && !unit.focused) {
    unit.focused = true; addFloater(unit.x, unit.y, '◎ FOCUS +20%', '#ffe9a8');
    pushLog(`${unit.name} focuses: +20% hit and +8% crit on the next strike.`); sfx.select();
  } else if (kind === 'guard' && !unit.guarded) {
    unit.guarded = true; addFloater(unit.x, unit.y, '⛨ GUARD -3', '#cfe8ff');
    pushLog(`${unit.name} guards: -3 damage taken until next turn.`); sfx.select();
  }
}
function usePotion() {
  const unit = state.selected; if (!unit || state.phase !== 'player' || unit.acted || state.busy) return;
  if (unit.potions <= 0) { pushLog(`${unit.name} has no potions left.`); return; }
  unit.potions -= 1; healUnit(unit, unit, 8, 'Potion'); unit.acted = true; selectNextReadyHero(); refreshIntents();
}
function useElixir() {
  const unit = state.selected; if (!unit || state.phase !== 'player' || unit.acted || state.busy) return;
  if (unit.elixirs <= 0) { pushLog(`${unit.name} has no elixir left.`); return; }
  unit.elixirs -= 1; healUnit(unit, unit, 16, 'Elixir'); const cured = clearStatuses(unit);
  if (cured.length > 0) {
    addFloater(unit.x, unit.y - 0.55, 'CURED', '#c8ffd8', true);
    pushLog(`The elixir cures ${unit.name} of ${cured.map((k) => STATUS_DEFS[k].name.toLowerCase()).join(', ')}.`);
  }
  unit.acted = true; selectNextReadyHero(); refreshIntents();
}
function activateBomb() {
  const unit = state.selected; if (!unit || state.phase !== 'player' || unit.acted || state.busy) return;
  if (unit.bombs <= 0) { pushLog(`${unit.name} has no bombs left.`); return; }
  state.abilityMode = null; state.itemMode = state.itemMode === 'bomb' ? null : 'bomb';
  if (state.itemMode) {
    sfx.select(); pushLog('Bomb: 7 damage ignoring defense, no counter. Click an enemy at range 2-3.');
  }
}
function endTurn() {
  if (state.phase !== 'player' || state.busy) return; runEnemyPhase();
}
function onButton(id) {
  startMusic();
  if (id === 'mute') { toggleMute(); return; }
  if (state.busy && id !== 'mute') return;
  if (id.startsWith('difficulty-')) {
    state.difficulty = id.slice('difficulty-'.length); sfx.select();
    if (state.phase === 'player' || state.phase === 'enemy') startMission(state.missionIndex); return;
  }
  if (id.startsWith('mission-')) {
    const index = Number(id.slice('mission-'.length)); startMission(index);
    showBanner(`${state.mission.kind} — TURN 1`); pushLog(state.mission.objective); return;
  }
  switch (id) {
    case 'start':
      startMission(0); showBanner('TURN 1 — PLAYER PHASE'); pushLog('Select a hero. Blue tiles move, red tiles strike. Tags show enemy intent.'); break;
    case 'campaign': state.phase = 'campaign'; deselect(); sfx.select(); break;
    case 'backTitle': state.phase = 'title'; deselect(); sfx.select(); break; case 'endTurn': endTurn(); break;
    case 'restart': startMission(state.missionIndex); showBanner('PLAYER PHASE'); break;
    case 'nextMission': startMission(state.missionIndex + 1); showBanner(`${state.mission.kind} — TURN 1`); break;
    case 'restartCampaign':
      state.campaign = freshCampaign(); state.missionStars = [0, 0, 0, 0, 0, 0]; startMission(0);
      showBanner('TURN 1 — PLAYER PHASE'); break; case 'ability': activateAbility(); break;
    case 'focus': useFocusOrGuard('focus'); break; case 'guard': useFocusOrGuard('guard'); break;
    case 'potion': usePotion(); break; case 'elixir': useElixir(); break; case 'bomb': activateBomb(); break;
    case 'confirmAttack': {
      const unit = state.selected; const target = state.previewTarget; if (!unit || !target) break;
      if (state.abilityMode) {
        const abilityKey = state.abilityMode; state.abilityMode = null; state.previewTarget = null;
        state.previewLocked = false; performAbilityStrike(unit, target, abilityKey);
      } else {
        state.previewTarget = null; state.previewLocked = false; performAttack(unit, target);
      }
      break;
    }
    default: break;
  }
}
function onKey(key) {
  startMusic(); const lower = key.toLowerCase();
  if (lower === 'm') { toggleMute(); return; }
  if (state.phase === 'title' && (key === 'Enter' || key === ' ')) { onButton('start'); return; }
  if (lower === 'c' && ['title', 'victory', 'defeat'].includes(state.phase)) { onButton('campaign'); return; }
  if (state.phase === 'campaign' && key === 'Escape') { onButton('backTitle'); return; }
  if ((state.phase === 'victory' || state.phase === 'defeat') && key === 'Enter') {
    onButton(state.phase === 'victory' && state.missionIndex < MISSIONS.length - 1 ? 'nextMission' : 'restart'); return;
  }
  if (lower === 'r' && !['title', 'campaign'].includes(state.phase)) { onButton('restart'); return; }
  if (state.phase !== 'player' || state.busy) return;
  const moves = {
    arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
  };
  if (moves[lower]) {
    const [dx, dy] = moves[lower]; onHover(clamp(state.cursor.x + dx, 0, 11), clamp(state.cursor.y + dy, 0, 8));
  } else if (key === 'Enter' || key === ' ') {
    onTileClick(state.cursor.x, state.cursor.y);
  } else if (key === 'Escape') {
    if (state.itemMode) state.itemMode = null; else if (state.abilityMode) state.abilityMode = null;
    else if (state.previewLocked) { state.previewTarget = null; state.previewLocked = false; }
    else deselect();
  } else if (key === 'Tab') {
    const ready = state.units.filter((u) => u.side === 'player' && isReady(u));
    if (ready.length > 0) {
      const at = ready.indexOf(state.selected); selectUnit(ready[(at + 1) % ready.length]); sfx.select();
    }
  } else if (lower === 'e') endTurn(); else if (key === '1') activateAbility();
  else if (key === '2') useFocusOrGuard('focus'); else if (key === '3') useFocusOrGuard('guard');
  else if (key === '4') usePotion(); else if (key === '5') waitSelected(); else if (key === '6') useElixir(); else if (key === '7') activateBomb();
}
startMission(state.missionIndex);
if (params.shot) {
  applyShotScene(state, params.shot, {
    startMission, selectUnit, refreshAttackTiles: refreshOverlays, refreshIntents, awardXp,
  });
} else {
  state.phase = 'title'; deselect();
}
attachInput(canvas, state, { onTileClick, onHover, onButton, onKey }); canvas.focus(); let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000); lastFrame = now;
  if (!state.frozen) {
    state.time += dt; if (state.bannerT > 0) state.bannerT -= dt;
    for (const floater of state.floaters) floater.t -= dt; state.floaters = state.floaters.filter((f) => f.t > 0);
    for (const fx of state.effects) fx.t -= dt; state.effects = state.effects.filter((f) => f.t > 0);
    updateParticles(state, dt); if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 34);
    for (const unit of state.units) {
      if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - dt * 2.2); unit.lungeX *= Math.max(0, 1 - dt * 9);
      unit.lungeY *= Math.max(0, 1 - dt * 9);
      if (!unit.animating) {
        unit.px += (unit.x - unit.px) * Math.min(1, dt * 14); unit.py += (unit.y - unit.py) * Math.min(1, dt * 14);
      }
    }
  }
  drawGame(state, ctx); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__emberfall = {
  state, startMission, selectUnit, onTileClick, onHover, onButton, onKey, endTurn,
  activateAbility, tryUseAbilityAt, checkMissionEnd, refreshIntents, awardXp, usePotion, useElixir, activateBomb, waitSelected,
};

