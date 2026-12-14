// Emberfall Tactics — three missions, three maps, three problems.
// Terrain glyphs: . plains  F forest  H hill  ~ river  = bridge  K fort

export const MISSIONS = [
  {
    name: 'Mission 1 — Embers on the Road',
    objective: 'Rout the raiders: defeat every enemy.',
    winCondition: 'rout',
    intro: 'Raiders burned the tollhouse at dawn. The Ember Company answers.',
    grid: [
      '............',
      '.FF....HH...',
      '.FF.HK......',
      '.....FF..F..',
      '..H..FF.....',
      '......~~....',
      '.F....~~.FF.',
      '......~~....',
      '...HH.......',
    ],
    playerSpawns: [
      ['knight', 1, 4, 'Ser Brann'], ['archer', 0, 3, 'Wren'], ['mage', 0, 5, 'Sella'],
      ['cleric', 1, 6, 'Mother Ivo'], ['cavalry', 2, 7, 'Tomas'],
    ],
    enemySpawns: [
      ['raider', 9, 2], ['raider', 10, 4], ['crossbow', 11, 1],
      ['raider', 8, 6], ['warlock', 10, 7], ['brute', 11, 5],
    ],
  },
  {
    name: 'Mission 2 — Hold the Ford',
    objective: 'Hold the ford: defeat every enemy across the river.',
    winCondition: 'rout',
    intro: 'One bridge, one ford, and the Ashen host coming down the far bank.',
    grid: [
      '.....~~..FF.',
      '.FF..~~.....',
      '.....~~.HH..',
      '..K..==.....',
      '.....~~..F..',
      '.H...~~.....',
      '.....==..FF.',
      '..FF.~~.....',
      '.....~~..K..',
    ],
    playerSpawns: [
      ['knight', 3, 3, 'Ser Brann'], ['archer', 2, 2, 'Wren'], ['mage', 2, 5, 'Sella'],
      ['cleric', 1, 4, 'Mother Ivo'], ['cavalry', 3, 6, 'Tomas'],
    ],
    enemySpawns: [
      ['raider', 8, 3], ['raider', 9, 6], ['crossbow', 10, 2], ['crossbow', 10, 7],
      ['warlock', 9, 4], ['brute', 8, 5], ['raider', 11, 4],
    ],
  },
  {
    name: 'Mission 3 — The Ashen Warlord',
    objective: 'Slay the Ashen Warlord in his fort.',
    winCondition: 'boss',
    intro: 'The Warlord waits behind fort walls. Break his guard, then him.',
    grid: [
      '..FF....FF..',
      '.F...HH...F.',
      '....F..F....',
      '.HH..KK..HH.',
      '.....KK.....',
      '..F......F..',
      '.FF..~~..FF.',
      '.....~~.....',
      '...H....H...',
    ],
    playerSpawns: [
      ['knight', 5, 8, 'Ser Brann'], ['archer', 3, 7, 'Wren'], ['mage', 7, 7, 'Sella'],
      ['cleric', 5, 7, 'Mother Ivo'], ['cavalry', 8, 8, 'Tomas'],
    ],
    enemySpawns: [
      ['warlord', 5, 3, 'Ashen Warlord'], ['brute', 6, 4], ['raider', 3, 3],
      ['raider', 8, 3], ['crossbow', 2, 1], ['crossbow', 9, 1],
      ['warlock', 6, 2], ['raider', 5, 5],
    ],
  },
];
