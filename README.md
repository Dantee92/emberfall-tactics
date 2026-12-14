# Emberfall Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Dantee92/emberfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Dantee92/emberfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Built by [@eagle-e-sports](https://make.fun/r/4bbk343w) — join make.fun free via my referral link: https://make.fun/r/4bbk343w

A complete turn-based tactics game in the browser: five heroes, three missions,
a 12×9 grid where terrain is a weapon, damage previews before you commit, and
an enemy host that hunts your wounded. Original names, art, and sound — every
unit silhouette and every effect is drawn and synthesized in code, no assets,
no network, no build step.

## The game

The Ashen host has crossed the river. Command the Ember Company:

- **Ser Brann, Knight** — armoured wall; *Shield Bash* stuns an enemy for a phase.
- **Wren, Archer** — range 2–3 with a dead zone up close; *Volley* rakes a 3-tile row.
- **Sella, Mage** — magic ignores half of defense; *Fireball* burns a 3×3 area (friendly fire is real).
- **Mother Ivo, Cleric** — *Mend* restores 12 HP to an ally.
- **Tomas, Cavalry** — move 7; *Charge* adds +2 damage per tile ridden this turn.

Against them: Raiders who hunt the wounded, Crossbowmen who keep their
distance, Warlocks whose magic slips past armour, Brutes, and in mission 3 the
Ashen Warlord in his fort.

**Terrain changes the plan:** forest gives +2 defense and −20% to be hit
(cover), hills give +1 defense, −10% to be hit, and +1 attack range, forts
give +3 defense and heal 4 HP a turn, rivers are impassable except at bridges.
Hover any tile to inspect it.

**Feel:** selecting a hero paints translucent blue move tiles and red strike
tiles without hiding the board; hovering a foe opens a damage preview (damage,
hit %, counterattack, lethal check) before you commit; combat resolves with
floating damage numbers, and a miss always explains itself ("Miss — forest
cover"). Abilities have cooldowns with pips; Focus (+20% hit), Guard (−3 damage
taken), and potions round out each hero's turn. The enemy AI weighs expected
damage, finishing blows, cover, and counterattacks, then acts unit by unit in
a clean enemy phase. Victory/defeat screens score turns, damage, kills, and
heroes lost with a 1–3 star rating, then offer the next mission or a replay.

**Missions:** 1) *Embers on the Road* — rout the raiders. 2) *Hold the Ford* —
one bridge, one ford, the host on the far bank. 3) *The Ashen Warlord* — slay
the boss behind his fort walls.

## Controls

- **Mouse click / touch tap** — select a hero, move on blue, attack red
  (click a foe once for the preview, again — or the ATTACK button — to commit;
  clicking a foe just out of reach marches into range first).
- **Arrows / WASD** — move the cursor. **Enter / Space** — confirm.
- **Tab** — cycle to the next ready hero. **Esc** — cancel / deselect.
- **1** — signature ability. **2** — Focus. **3** — Guard. **4** — Potion.
  **5** — Wait.
- **E** — end turn. **R** — restart mission. **M** — mute.

## Run it

Static files, zero build step:

```sh
node serve.ts          # serves game/ — then open the printed local address
```

Or serve `game/` with any static HTTP server. `?seed=N` makes battles
reproducible; `?shot=cover|combat|mission|victory` stages the screenshot
scenes listed in `shots.json`.

Hand the entry in (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Files

- `game/index.html` — the page; loads the ES modules below.
- `game/src/config.js` — board geometry, palette, seeded RNG.
- `game/src/terrain.js` — terrain definitions and their tactical effects.
- `game/src/units.js` — the five hero classes and the Ashen host.
- `game/src/missions.js` — three maps, spawns, and objectives.
- `game/src/pathfinding.js` — movement ranges, paths, threat overlay.
- `game/src/combat.js` — damage maths, the preview, abilities, resolution.
- `game/src/ai.js` — how each enemy chooses where to stand and who to hit.
- `game/src/render.js` — all canvas drawing: terrain, silhouettes, HUD.
- `game/src/input.js` — mouse, touch, and keyboard.
- `game/src/audio.js` — synthesized WebAudio sound effects.
- `game/src/shots.js` — deterministic screenshot scenes.
- `game/src/main.js` — game state and the player/enemy turn flow.
- `main.ts` — hands the game in and writes the dossier.
- `serve.ts` — tiny static server for local play.
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged.

MIT licensed — see `LICENSE`.
