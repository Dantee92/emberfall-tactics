// Emberfall Tactics — six missions, six different problems: rout, defend the
// fort, seize the gate, escort the Pilgrim, survive the ember night, and slay
// the Ashen Warlord. Terrain glyphs:
//   . plains  F forest  H hill  ~ river  = bridge  K fort
//   S swamp   * ember field (burns)     G Ember Gate (objective)
export const MISSIONS = [
  {
    name: 'Mission 1 — Embers on the Road', kind: 'ROUT', objective: 'Rout the raiders: defeat every enemy.', winCondition: 'rout', parTurns: 7,
    intro: 'Raiders burned the tollhouse at dawn. The Ember Company answers.',
    grid: [
      '..FF....HH..', '.FF..H...F..', '....FF..K...', '.H...FF.....', '..F....S....', '.....FF.~~..', '.F..H...~~F.', '....S...~~..', '...HH...~~..', ],
    playerSpawns: [
      ['knight', 1, 4, 'Ser Brann'], ['archer', 0, 3, 'Wren'], ['mage', 0, 5, 'Sella'], ['cleric', 1, 6, 'Mother Ivo'], ['cavalry', 2, 7, 'Tomas'], ],
    enemySpawns: [
      ['raider', 9, 2], ['raider', 10, 4], ['crossbow', 11, 1], ['raider', 8, 6], ['warlock', 10, 7], ['brute', 11, 5], ],
  },
  {
    name: 'Mission 2 — Hold Ember Fort', kind: 'DEFEND', objective: 'Defend Ember Fort: survive 6 turns!', winCondition: 'defend', turnsToSurvive: 6,
    parTurns: 6, intro: 'The host wants the fort before nightfall. Hold the walls, hold the bridges.',
    grid: [
      '.FF...H~~.F.', '....F..~~...', '.H....F==.H.', '..KK....~~..', '..KK.F..~~..', '.H......~~F.', '....S.==....', '.FF...~~.*..', '...H..~~..F.', ],
    playerSpawns: [
      ['knight', 3, 4, 'Ser Brann'], ['archer', 2, 2, 'Wren'], ['mage', 2, 5, 'Sella'], ['cleric', 2, 3, 'Mother Ivo'], ['cavalry', 4, 6, 'Tomas'], ],
    enemySpawns: [
      ['raider', 9, 2], ['raider', 10, 4], ['crossbow', 11, 1], ['warlock', 10, 6], ['raider', 9, 7], ['brute', 11, 5], ],
    reinforcements: [
      { turn: 3, spawns: [['raider', 11, 2], ['crossbow', 11, 7]] }, { turn: 5, spawns: [['brute', 11, 4], ['warlock', 11, 6]] }, ],
  },
  {
    name: 'Mission 3 — Seize the Ember Gate', kind: 'SEIZE', objective: 'Seize the glowing Ember Gate (east)!', winCondition: 'seize', parTurns: 8,
    intro: 'Whoever holds the Gate holds the valley road. Race them to it — then take it.',
    grid: [
      '..FF..~~..F.', '.F.H..~~.H..', '....F.~~.KK.', '.H....~~.K..', '..F...==..G.', '....S.~~.K..', '.FF...~~.KK.', '...H*.~~..F.', '..S...~~.H..', ],
    playerSpawns: [
      ['knight', 1, 4, 'Ser Brann'], ['archer', 0, 3, 'Wren'], ['mage', 0, 5, 'Sella'], ['cleric', 1, 6, 'Mother Ivo'], ['cavalry', 2, 7, 'Tomas'], ],
    enemySpawns: [
      ['raider', 8, 3], ['brute', 9, 5], ['crossbow', 11, 2], ['crossbow', 11, 6], ['warlock', 9, 4], ['raider', 8, 6], ['acolyte', 10, 3], ],
  },
  {
    name: 'Mission 4 — The Pilgrim of Ashes', kind: 'ESCORT', objective: 'Escort the Pilgrim to the Ember Gate!', winCondition: 'escort', parTurns: 9,
    intro: 'Sister Ash carries the last ember-flame. Walk her through the ambush country.',
    grid: [
      '.FF....F..H.', '....HH...F..', '.F....~~....', '...F..~~.FF.', '.H....==..G.', '....S.~~.FF.', '..FF..~~....', '.H..*...HH..', '....F..S..F.', ],
    playerSpawns: [
      ['knight', 2, 4, 'Ser Brann'], ['archer', 1, 3, 'Wren'], ['mage', 1, 5, 'Sella'],
      ['cleric', 2, 6, 'Mother Ivo'], ['cavalry', 3, 7, 'Tomas'], ['pilgrim', 0, 4, 'Sister Ash'], ],
    enemySpawns: [
      ['raider', 8, 2], ['raider', 9, 6], ['crossbow', 10, 3], ['warlock', 9, 4], ['raider', 7, 7], ['brute', 10, 5], ['acolyte', 11, 4], ],
    reinforcements: [
      { turn: 4, spawns: [['raider', 0, 0], ['raider', 0, 8]] }, ],
  },
  {
    name: 'Mission 5 — Night of Embers', kind: 'SURVIVE', objective: 'Survive 7 turns in the ember fields!', winCondition: 'survive', turnsToSurvive: 7,
    parTurns: 7, intro: 'The fields themselves are burning. Stand on the fort, mind the embers, endure.',
    grid: [
      '..FF..**..F.', '.F...*..*...', '....F.**..H.', '.KK...**....', '.KK.H.**..F.', '....S.**....', '.FF...*...H.', '...H.*..FF..', '..S....*....', ],
    playerSpawns: [
      ['knight', 2, 4, 'Ser Brann'], ['archer', 1, 2, 'Wren'], ['mage', 1, 6, 'Sella'], ['cleric', 2, 3, 'Mother Ivo'], ['cavalry', 3, 7, 'Tomas'], ],
    enemySpawns: [
      ['raider', 9, 2], ['raider', 10, 6], ['crossbow', 11, 4], ['warlock', 10, 3], ['brute', 9, 5], ['acolyte', 11, 6], ],
    reinforcements: [
      { turn: 3, spawns: [['raider', 11, 1], ['raider', 11, 7], ['crossbow', 11, 3]] },
      { turn: 5, spawns: [['brute', 11, 5], ['warlock', 11, 2], ['raider', 11, 8]] }, ],
  },
  {
    name: 'Mission 6 — The Ashen Warlord', kind: 'SLAY THE BOSS', objective: 'Slay the Ashen Warlord in his fort. Beware his Acolyte!',
    winCondition: 'boss', parTurns: 9, intro: 'The Warlord waits behind fort walls, his Acolyte at his side. Break the guard, then him.',
    grid: [
      '..FF....FF..', '.F...HH...F.', '....F..F....', '.HH..KK..HH.', '.....KK..*..', '..F..S...F..', '.FF..~~..FF.', '.....~~..*..', '...H....H...', ],
    playerSpawns: [
      ['knight', 5, 8, 'Ser Brann'], ['archer', 3, 7, 'Wren'], ['mage', 7, 7, 'Sella'], ['cleric', 5, 7, 'Mother Ivo'], ['cavalry', 8, 8, 'Tomas'], ],
    enemySpawns: [
      ['warlord', 5, 3, 'Ashen Warlord'], ['brute', 6, 4], ['raider', 3, 3], ['raider', 8, 3], ['crossbow', 2, 1], ['crossbow', 9, 1],
      ['warlock', 6, 2], ['acolyte', 4, 2], ['raider', 5, 5], ],
  },
];

