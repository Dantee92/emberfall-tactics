// Emberfall Tactics v2 — entry hand-in program (Node 22+, standard library only).
//
// The game is the static site under game/: index.html plus ES modules split by
// job (terrain, units, missions, pathfinding, combat, status-effects,
// leveling, ai, particles, render, input, audio, music, shots, main), drawn
// and synthesized entirely in code — no build step, no assets, no network.
// Six missions (rout, defend, seize, escort, survive, slay the Warlord),
// status effects with visible chips, hero levels and promotions carried
// across the campaign, potions/elixirs/bombs, three difficulties, enemy
// intent tags, flanking, crits, particles, screenshake, and a chiptune
// battle loop with richer synthesized effects.
// This program hands it in: it copies game/ and screenshots/ from beside
// this file into the output directory and writes dossier.json there with
// buildDossier from the vendored make.fun library, the summary the judge
// reads (contact sheet + source outline).
//
// In the grader the output directory is /output. Locally, MAKEFUN_OUTPUT_DIR
// stands in for it, and the run is deterministic — same input, same bytes:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play the game locally with `node serve.ts`, then open the printed address.
// Screenshot scenes are staged with ?shot=cover|combat|mission|campaign and
// listed in shots.json; ?seed=N makes every battle reproducible.

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty. Only text_max_bytes shapes the dossier
// bytes (the source outline is cut at 160 KiB); the other caps refuse an
// entry the scorer would refuse anyway — more than 4 screenshots or one over
// 256 KiB, more than 993 entries under game/, over 48 MiB of game files, or
// a game/ path over 1,000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Copy the two trees the dossier is built from. Screenshots are optional on
// disk only so buildDossier can refuse with its own clear message.
function copyEntryIntoOutput(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  const shotsDir = join(repoDir, 'screenshots');
  if (existsSync(shotsDir)) {
    cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });
  }
}

// A one-line inventory for the local run, so a missing screenshot or an empty
// game/ is obvious before submitting rather than after.
function describeOutput(): string {
  const shots = readdirSync(join(outputDir, 'screenshots'))
    .filter((name) => !name.startsWith('.'))
    .sort();
  return `game/ copied, screenshots: ${shots.join(', ') || '(none)'}`;
}

copyEntryIntoOutput();
try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Emberfall Tactics v2 handed in: ${describeOutput()}; dossier.json (${dossier.length} bytes) in ${outputDir}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // The grader keeps a run's output from you, so this local message is where
  // a refusal is read and fixed before the entry is submitted.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(`main.ts: output so far: ${describeOutput()}`);
  process.exitCode = 1;
}
