// Emberfall Tactics — deterministic screenshot scenes
// (?shot=cover|combat|mission|campaign). Each scene stages a real mid-game
// state through the same state the player uses, so the screenshots are
// honest renders of the game, frozen for the camera: leveled heroes, status
// chips, enemy intent tags, flanking previews, and the six-mission campaign.
function place(unit, x, y, hp) {
  if (!unit) return; unit.x = x; unit.y = y; unit.px = x; unit.py = y; if (hp !== undefined) unit.hp = hp;
}
function hero(state, classKey) {
  return state.units.find((u) => u.side === 'player' && u.classKey === classKey);
}
function foe(state, classKey, index = 0) {
  return state.units.filter((u) => u.side === 'enemy' && u.classKey === classKey)[index];
}
function setPartyLevels(state, levels) {
  for (const [classKey, level, xp] of levels) {
    const record = state.campaign[classKey]; record.level = level; record.xp = xp;
    record.bonusHp = (level - 1) * 3 + (level >= 3 ? 3 : 0); record.bonusAtk = (level - 1) + (level >= 3 ? 1 : 0);
    record.bonusDef = Math.floor(level / 2);
  }
}
const PARTY_MID_CAMPAIGN = [
  ['knight', 3, 24], ['archer', 3, 31], ['mage', 3, 18], ['cleric', 2, 26], ['cavalry', 3, 12], ];
function stageParticles(state, bursts) {
  state.particles = [];
  for (const [bx, by, color, count] of bursts) {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + bx; const dist = 0.14 + ((i * 37) % 10) / 22;
      state.particles.push({
        x: bx + Math.cos(angle) * dist, y: by - 0.15 + Math.sin(angle) * dist * 0.7, vx: Math.cos(angle), vy: Math.sin(angle) - 1,
        t: 0.5, life: 0.6, color, size: 3.4, gravity: 3, shape: 'spark',
      });
    }
  }
}
export function applyShotScene(state, shotName, api) {
  state.frozen = true; state.time = 1.35;
  if (shotName === 'cover') {
    setPartyLevels(state, PARTY_MID_CAMPAIGN); state.missionStars = [3, 0, 0, 0, 0, 0];
    api.startMission(1, { keepPhase: true }); state.phase = 'player'; state.turn = 4; state.score = 1180;
    place(hero(state, 'knight'), 4, 3, 27); place(hero(state, 'archer'), 1, 2, 23);
    place(hero(state, 'mage'), 3, 5, 20); place(hero(state, 'cleric'), 2, 4, 24);
    place(hero(state, 'cavalry'), 5, 6, 29); place(foe(state, 'raider', 0), 4, 2, 13);
    place(foe(state, 'raider', 1), 6, 3, 20); place(foe(state, 'crossbow'), 9, 2, 16);
    place(foe(state, 'warlock'), 9, 5, 15); place(foe(state, 'raider', 2), 8, 6, 18);
    place(foe(state, 'brute'), 9, 4, 31); foe(state, 'raider', 0).statuses = { burn: 2 };
    foe(state, 'raider', 1).statuses = { poison: 2 }; foe(state, 'warlock').statuses = { slow: 1 };
    hero(state, 'cleric').acted = true; hero(state, 'mage').statuses = { poison: 1 }; state.log = ['Sella is poisoned — Mend or Elixir cures her.',
      'Wren on the hill: FLANKED, burning raider!']; api.selectUnit(hero(state, 'archer'));
    state.cursor = { x: 4, y: 2 }; state.previewTarget = foe(state, 'raider', 0);
    state.hoverPath = [{ x: 1, y: 2 }, { x: 2, y: 2 }, { x: 3, y: 2 }]; api.refreshIntents();
  } else if (shotName === 'combat') {
    setPartyLevels(state, PARTY_MID_CAMPAIGN); state.missionStars = [3, 3, 2, 2, 0, 0];
    api.startMission(4, { keepPhase: true }); state.phase = 'enemy'; state.turn = 4; state.score = 1640;
    state.banner = 'ENEMY PHASE'; state.bannerT = 1.4; place(hero(state, 'knight'), 4, 4, 24);
    place(hero(state, 'archer'), 3, 3, 19); place(hero(state, 'mage'), 3, 6, 17);
    place(hero(state, 'cleric'), 2, 4, 24); place(hero(state, 'cavalry'), 5, 6, 22);
    place(foe(state, 'raider', 0), 5, 3, 9); place(foe(state, 'raider', 1), 8, 6, 18);
    place(foe(state, 'crossbow'), 9, 4, 14); place(foe(state, 'warlock'), 8, 3, 13);
    place(foe(state, 'brute'), 7, 5, 28); place(foe(state, 'acolyte'), 10, 6, 17);
    foe(state, 'raider', 0).statuses = { burn: 2, slow: 1 }; foe(state, 'brute').statuses = { poison: 2 };
    hero(state, 'knight').statuses = { poison: 2 }; hero(state, 'cavalry').statuses = { slow: 1 }; state.selected = null; state.cursor = { x: 5, y: 3 };
    state.floaters = [
      { x: 4.1, y: 4.35, text: 'CRIT -14', color: '#ffe9a8', t: 1.1, life: 1.3, big: true },
      { x: 2.5, y: 2.7, text: 'Miss — forest cover', color: '#cfe8ff', t: 1.15, life: 1.3, big: false },
      { x: 5.6, y: 2.8, text: 'BRN -4', color: '#ff7a2e', t: 1.0, life: 1.3, big: true },
      { x: 5, y: 6, text: 'SLW', color: '#5ec8e8', t: 1.05, life: 1.3, big: false }, ];
    state.effects = [
      { type: 'slash', x: 4, y: 4, t: 0.32, life: 0.45 }, { type: 'blast', x: 7, y: 5, t: 0.4, life: 0.6 },
      { type: 'arrow', x: 3, y: 3, fromX: 9, fromY: 4, t: 0.3, life: 0.4 }, { type: 'heal', x: 2, y: 4, t: 0.5, life: 0.7 },
    ]; stageParticles(state, [[4, 4, '#ffd76a', 16], [7, 5, '#ff8c3b', 14], [5, 3, '#ff7a2e', 10]]);
    state.log = ['Crossbowman shoots Wren — Miss, forest cover!', 'Brute CRITS Ser Brann for 14. Poison ticks on the Brute…'];
  } else if (shotName === 'mission') {
    setPartyLevels(state, [['knight', 4, 20], ['archer', 4, 8], ['mage', 4, 33], ['cleric', 3, 29], ['cavalry', 4, 15]]);
    state.missionStars = [3, 3, 2, 3, 2, 0]; api.startMission(5, { keepPhase: true }); state.phase = 'player';
    state.turn = 5; state.score = 2480; place(hero(state, 'knight'), 3, 6, 30);
    place(hero(state, 'archer'), 2, 5, 22); place(hero(state, 'mage'), 4, 6, 21);
    place(hero(state, 'cleric'), 7, 7, 25); place(hero(state, 'cavalry'), 8, 6, 31);
    place(foe(state, 'warlord'), 5, 3, 34); place(foe(state, 'brute'), 6, 4, 27);
    place(foe(state, 'raider', 0), 3, 3, 14); place(foe(state, 'raider', 1), 8, 3, 20);
    place(foe(state, 'crossbow', 0), 2, 1, 19); place(foe(state, 'crossbow', 1), 9, 1, 12);
    place(foe(state, 'warlock'), 6, 2, 16); place(foe(state, 'acolyte'), 4, 2, 17);
    place(foe(state, 'raider', 2), 5, 5, 8); foe(state, 'raider', 2).statuses = { stun: 1 }; foe(state, 'brute').statuses = { poison: 2 };
    state.log = ['The Acolyte will mend the Warlord — burn both!', 'Fireball: 3x3, Burning, ignores armour.']; api.selectUnit(hero(state, 'mage'));
    hero(state, 'mage').moved = true; api.refreshAttackTiles(); state.abilityMode = 'fireball'; state.cursor = { x: 5, y: 3 }; api.refreshIntents();
  } else if (shotName === 'campaign') {
    setPartyLevels(state, [['knight', 3, 24], ['archer', 3, 31], ['mage', 4, 12], ['cleric', 3, 29], ['cavalry', 2, 36]]);
    state.missionStars = [3, 3, 2, 2, 0, 0]; state.difficulty = 'normal'; api.startMission(1, { keepPhase: true });
    state.phase = 'campaign'; state.selected = null; state.overlay = null; state.attackTilesNow = null;
    state.score = 3240; state.log = ['Four missions won. The Night of Embers and the Warlord remain.'];
  }
}

