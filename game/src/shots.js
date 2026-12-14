// Emberfall Tactics — deterministic screenshot scenes (?shot=cover|combat|mission|victory).
// Each scene stages a real mid-game state through the same state the player uses,
// so the screenshots are honest renders of the game, frozen for the camera.

function place(unit, x, y, hp) {
  if (!unit) return;
  unit.x = x; unit.y = y; unit.px = x; unit.py = y;
  if (hp !== undefined) unit.hp = hp;
}

function hero(state, classKey) {
  return state.units.find((u) => u.side === 'player' && u.classKey === classKey);
}
function foe(state, classKey, index = 0) {
  return state.units.filter((u) => u.side === 'enemy' && u.classKey === classKey)[index];
}

export function applyShotScene(state, shotName, api) {
  state.frozen = true;
  state.time = 1.35;

  if (shotName === 'cover') {
    // Mid-battle on mission 1: Wren the Archer stands on a hill (range +1),
    // her blue move tiles and red strike tiles are up, and the damage preview
    // against the raider in the open is open in the side panel.
    api.startMission(0, { keepPhase: true });
    state.phase = 'player';
    state.turn = 3;
    state.score = 420;
    place(hero(state, 'knight'), 4, 4, 24);
    place(hero(state, 'archer'), 4, 2, 20);
    place(hero(state, 'mage'), 3, 5, 15);
    place(hero(state, 'cleric'), 3, 6, 21);
    place(hero(state, 'cavalry'), 5, 7, 22);
    place(foe(state, 'raider', 0), 7, 2, 16);
    place(foe(state, 'raider', 1), 8, 4, 22);
    place(foe(state, 'crossbow'), 9, 1, 19);
    place(foe(state, 'raider', 2), 7, 5, 13);
    place(foe(state, 'warlock'), 9, 6, 18);
    place(foe(state, 'brute'), 10, 4, 31);
    hero(state, 'cleric').acted = true;
    state.log = ['Ser Brann held the road against the Brute.', 'Wren takes the hill — range +1. Pick a target!'];
    api.selectUnit(hero(state, 'archer'));
    state.cursor = { x: 7, y: 2 };
    state.previewTarget = foe(state, 'raider', 0);
    state.hoverPath = [{ x: 4, y: 2 }, { x: 5, y: 2 }, { x: 6, y: 2 }];
  } else if (shotName === 'combat') {
    // The enemy phase resolving: damage numbers, an explained miss in the
    // forest, a fireball blast, and the phase banner.
    api.startMission(0, { keepPhase: true });
    state.phase = 'enemy';
    state.turn = 4;
    state.score = 610;
    state.banner = 'ENEMY PHASE';
    state.bannerT = 1.4;
    place(hero(state, 'knight'), 6, 4, 17);
    place(hero(state, 'archer'), 5, 3, 20);
    place(hero(state, 'mage'), 4, 5, 12);
    place(hero(state, 'cleric'), 4, 6, 21);
    place(hero(state, 'cavalry'), 5, 7, 19);
    place(foe(state, 'raider', 0), 7, 4, 9);
    place(foe(state, 'raider', 1), 8, 3, 22);
    place(foe(state, 'crossbow'), 10, 2, 14);
    place(foe(state, 'raider', 2), 8, 6, 13);
    place(foe(state, 'warlock'), 9, 5, 18);
    place(foe(state, 'brute'), 9, 4, 26);
    state.selected = null;
    state.cursor = { x: 7, y: 4 };
    state.floaters = [
      { x: 6, y: 4, text: '-9', color: '#ff7a66', t: 1.05, life: 1.3, big: true },
      { x: 5, y: 3, text: 'Miss — forest cover', color: '#cfe8ff', t: 1.15, life: 1.3, big: false },
      { x: 7, y: 4, text: '-11', color: '#ffd76a', t: 0.95, life: 1.3, big: true },
    ];
    state.effects = [
      { type: 'slash', x: 6, y: 4, t: 0.32, life: 0.45 },
      { type: 'blast', x: 9, y: 4, t: 0.4, life: 0.6 },
      { type: 'arrow', x: 5, y: 3, fromX: 10, fromY: 2, t: 0.3, life: 0.4 },
    ];
    state.log = ['Crossbowman shoots Wren — Miss, forest cover!', 'Raider hits Ser Brann for 9. Counter for 11!'];
  } else if (shotName === 'mission') {
    // Mission 3: Sella aims a Fireball at the Warlord's fort guard — the 3x3
    // blast area is painted over the boss, the Brute, and the Warlock.
    api.startMission(2, { keepPhase: true });
    state.phase = 'player';
    state.turn = 5;
    state.score = 1480;
    place(hero(state, 'knight'), 3, 6, 21);
    place(hero(state, 'archer'), 2, 5, 16);
    place(hero(state, 'mage'), 4, 6, 18);
    place(hero(state, 'cleric'), 7, 7, 21);
    place(hero(state, 'cavalry'), 8, 6, 24);
    place(foe(state, 'warlord'), 5, 3, 34);
    place(foe(state, 'brute'), 6, 4, 29);
    place(foe(state, 'raider', 0), 3, 3, 15);
    place(foe(state, 'raider', 1), 8, 3, 22);
    place(foe(state, 'crossbow', 0), 2, 1, 19);
    place(foe(state, 'crossbow', 1), 9, 1, 12);
    place(foe(state, 'warlock'), 6, 2, 18);
    place(foe(state, 'raider', 2), 5, 5, 8);
    state.log = ['The Warlord holds his fort. Break the guard first.', 'Sella readies Fireball — 3x3 blast, magic ignores armour.'];
    api.selectUnit(hero(state, 'mage'));
    hero(state, 'mage').moved = true;
    api.refreshAttackTiles();
    state.abilityMode = 'fireball';
    state.cursor = { x: 5, y: 3 };
  } else if (shotName === 'victory') {
    // Mission 2 won at the ford: stars, score breakdown, next-mission button.
    api.startMission(1, { keepPhase: true });
    state.turn = 6;
    state.score = 1240;
    state.stars = 3;
    state.stats = { damageDealt: 118, kills: 7, unitsLost: 0 };
    place(hero(state, 'knight'), 7, 3, 19);
    place(hero(state, 'archer'), 6, 2, 14);
    place(hero(state, 'mage'), 6, 5, 18);
    place(hero(state, 'cleric'), 5, 4, 21);
    place(hero(state, 'cavalry'), 8, 6, 22);
    for (const enemy of state.units.filter((u) => u.side === 'enemy')) enemy.hp = 0;
    state.selected = null;
    state.phase = 'victory';
    state.log = ['The ford is held. The Ashen host breaks and runs.'];
  }
}
