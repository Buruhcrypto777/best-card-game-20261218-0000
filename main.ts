// Thornledger entrypoint (Node 22, standard library only).
//
// The playable game is the static game/ folder beside this file: plain HTML,
// CSS and ES modules that a desktop browser loads fully offline. This program
// hands the entry in — it copies game/ and screenshots/ to /output (or to
// MAKEFUN_OUTPUT_DIR when running outside the grader) and writes dossier.json
// with the vendored make.fun library, using the bounty's own caps so a local
// run refuses exactly what the scorer would refuse.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps: dossier text budget, at most four screenshots of 256 KiB,
// and the game tree limits that keep /output inside its entry budget.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copy one entry folder into the output, creating the destination first. */
function stageFolder(name: string): void {
  const from = join(here, name);
  const to = join(outDir, name);
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

/** Total bytes of every file under a directory, for the run summary. */
function treeBytes(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    total += entry.isDirectory() ? treeBytes(path) : statSync(path).size;
  }
  return total;
}

mkdirSync(outDir, { recursive: true });
stageFolder('game');
stageFolder('screenshots');

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  const shots = readdirSync(join(outDir, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
  if (shots.length !== 4) console.warn(`  note: ${shots.length} screenshots staged; the entry ships four (duel, title, victory, defeat)`);
  console.log(`Thornledger staged to ${outDir}`);
  console.log(`  game/        ${treeBytes(join(outDir, 'game'))} bytes`);
  console.log(`  screenshots/ ${shots.join(', ')}`);
  console.log(`  dossier.json ${dossier.length} bytes (cap ${Math.floor(1.5 * 1024 * 1024)})`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
