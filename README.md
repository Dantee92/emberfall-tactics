# Emberfall Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Dantee92/emberfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Dantee92/emberfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Built by [@eagle-e-sports](https://make.fun/r/4bbk343w) — join make.fun free via my referral link: https://make.fun/r/4bbk343w

A complete turn-based tactics game in the browser: five heroes, six missions
with six different objectives, a 12×9 grid where terrain is a weapon, damage
previews before you commit, status-effect combos, hero levels and promotions
carried across the campaign, enemy intent tags that telegraph who will be hit
next, and a chiptune battle loop. Original names, art, and sound — every
unit silhouette, particle, and note is drawn and synthesized in code, no
assets, no network, no build step.

## The game

The Ashen host has crossed the river. Command the Ember Company:

- **Ser Brann, Knight** — armoured wall; *Shield Bash* stuns an enemy for a phase.
- **Wren, Archer** — range 2–3 with a dead zone up close; *Volley* rakes a 3-tile row and Slows.
- **Sella, Mage** — magic ignores half of defense; *Fireball* burns a 3×3 area and leaves victims Burning (friendly fire is real).
- **Mother Ivo, Cleric** — *Mend* restores 12 HP and cleanses poison and burn.
- **Tomas, Cavalry** — move 7; *Charge* adds +2 damage per tile ridden this turn.

Heroes earn XP for striking, finishing, and mending; levels raise HP, attack,
and defense for the rest of the campaign, and at level 3 each hero is
promoted (Paladin, Ranger, Pyromancer, High Cleric, Lancer). Every hero
carries 2 Potions (+8 HP), 1 Elixir (+16 HP and cure all status), and 1 Bomb
(7 damage at range 2–3, ignores defense, no counter).

Against them: Raiders who hunt the wounded and set up flanks, Crossbowmen
whose bolts Slow, Warlocks whose magic slips past armour and Poisons,
Acolytes who mend their own wounded (kill them first), Brutes whose mauls
Slow, and in mission 6 the Ashen Warlord, who enrages below half HP. The AI
focus-fires the wounded, stands in cover, prices in counterattacks, presses
the objective on defend/seize/escort maps, and falls back to guard when badly
hurt — and an intent tag over each enemy (⚔ name, ☠ lethal, ✚ mend,
⛨ retreat, ➜ advance) shows its plan before you commit. Flanking is real:
an ally next to your target grants +2 damage and +10% hit. Crits (12%, more
when Focused) deal 150%.

**Status effects** tick at the start of the victim's phase and show as chips
with turns left: Poison (3/turn), Burning (4/turn), Stunned (skips a phase),
Slowed (−2 movement). Combo them: bash-stun, then burn; poison, then focus
fire; slow the charger before he reaches your Cleric.

**Terrain changes the plan:** forest gives +2 defense and −20% to be hit
(cover), hills give +1 defense, −10% to be hit, and +1 attack range, forts
give +3 defense and heal 4 HP a turn, swamps cost 3 move and −1 defense,
ember fields deal 3 damage and set you Burning if you end a phase there,
rivers are impassable except at bridges, and the glowing Ember Gate is the
seize/escort objective. Hover any tile to inspect it.

**Feel:** selecting a hero paints translucent blue move tiles and red strike
tiles without hiding the board; hovering a foe opens a damage preview (damage,
hit %, crit %, flank bonus, status on hit, counterattack, lethal check)
before you commit; combat resolves with attack lunges, hit sparks, death
bursts, heal sparkles, level-up fountains, screenshake on crits and kills,
and floating damage numbers — and a miss always explains itself ("Miss —
forest cover"). A turn-order strip, objective banner with live progress,
level/XP bars, and a battle log keep the whole state readable. The enemy
phase resolves unit by unit under a banner. Victory/defeat screens score
turns, damage, kills, and heroes lost with a 1–3 star rating, show party
levels, and offer the next mission, a replay, or the campaign map.

**Missions:** 1) *Embers on the Road* — ROUT the raiders. 2) *Hold Ember
Fort* — DEFEND: survive 6 turns against reinforcements. 3) *Seize the Ember
Gate* — SEIZE the glowing gate. 4) *The Pilgrim of Ashes* — ESCORT Sister
Ash to the gate; if she falls, all is lost. 5) *Night of Embers* — SURVIVE
7 turns in burning fields against waves. 6) *The Ashen Warlord* — SLAY THE
BOSS behind his fort walls. Pick any mission from the campaign map, and pick
a difficulty first: Story, Normal, or Hard (enemy HP/attack and score scale).

## Controls

- **Mouse click / touch tap** — select a hero, move on blue, attack red
  (click a foe once for the preview, again — or the ATTACK button — to commit;
  clicking a foe just out of reach marches into range first). Buttons also
  start the campaign, open mission select, pick difficulty, and use items.
- **Arrows / WASD** — move the cursor. **Enter / Space** — confirm (also
  starts from the title and advances from victory/defeat).
- **Tab** — cycle to the next ready hero. **Esc** — cancel / deselect
  (from the campaign map, back to title).
- **1** — signature ability. **2** — Focus (+20% hit, +8% crit).
  **3** — Guard (−3 damage taken). **4** — Potion. **5** — Wait.
  **6** — Elixir. **7** — Bomb (then click an enemy at range 2–3).
- **E** — end turn. **C** — campaign / mission select (from title, victory,
  or defeat). **R** — restart mission. **M** — mute music and effects.

## Run it

Static files, zero build step:

```sh
node serve.ts          # serves game/ — then open the printed local address
```

Or serve `game/` with any static HTTP server. `?seed=N` makes battles
reproducible; `?shot=cover|combat|mission|campaign` stages the screenshot
scenes listed in `shots.json`.

Hand the entry in (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Files

- `game/index.html` — the page; loads the ES modules below.
- `game/src/config.js` — board geometry, palette, difficulties, seeded RNG.
- `game/src/terrain.js` — terrain definitions and their tactical effects.
- `game/src/units.js` — hero classes, the Pilgrim, and the Ashen host.
- `game/src/missions.js` — six maps, spawns, objectives, reinforcements.
- `game/src/pathfinding.js` — movement ranges, paths, threat overlay.
- `game/src/combat.js` — damage maths, flanking, crits, preview, abilities, items.
- `game/src/status-effects.js` — poison, burn, stun, slow: apply, tick, expire.
- `game/src/leveling.js` — XP, levels, stat growth, promotions.
- `game/src/ai.js` — enemy decisions and the intent tags shown to the player.
- `game/src/particles.js` — hit sparks, death bursts, heal and level-up effects.
- `game/src/render.js` — all canvas drawing: terrain, silhouettes, HUD, screens.
- `game/src/input.js` — mouse, touch, and keyboard.
- `game/src/audio.js` — synthesized WebAudio sound effects.
- `game/src/music.js` — the chiptune battle loop sequencer.
- `game/src/shots.js` — deterministic screenshot scenes.
- `game/src/main.js` — game state and the player/enemy turn flow.
- `main.ts` — hands the game in and writes the dossier.
- `serve.ts` — tiny static server for local play.
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged.

MIT licensed — see `LICENSE`.
