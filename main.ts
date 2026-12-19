// Lentera Skies — Ring Run over the Archipelago.
// Entry point for the make.fun flight-game bounty (Node 22, standard library only).
//
// The deliverable is the static game in game/ beside this file: plain HTML plus
// ES modules, no build step, no network. This program stages that folder and
// the screenshots/ captures into the output directory and asks the vendored
// make.fun library to summarise the staged tree as dossier.json, which is
// what the judge reads.
//
// Local run:  MAKEFUN_OUTPUT_DIR=/tmp/out-flight node main.ts
// In the grader the output directory defaults to /output.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const entryDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Preflight: refuse to stage a half-built entry. The judge should never
// receive a dossier for a game whose page or cover capture is missing, and
// a local run should say exactly which piece is absent.
function preflight(): string[] {
  const problems: string[] = [];
  const indexHtml = join(entryDir, 'game', 'index.html');
  if (!existsSync(indexHtml)) problems.push('game/index.html is missing');
  const shotsDir = join(entryDir, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort()
    : [];
  if (shots.length < 3 || shots.length > 4) {
    problems.push(`screenshots/ holds ${shots.length} captures, expected 3 or 4`);
  }
  for (const name of shots) {
    const bytes = statSync(join(shotsDir, name)).size;
    if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes, over the 256 KiB cap`);
    if (!/\.(jpe?g|png)$/i.test(name)) problems.push(`screenshots/${name} is not a JPEG or PNG`);
  }
  return problems;
}

const problems = preflight();
if (problems.length > 0) {
  for (const problem of problems) console.error(`main.ts: preflight: ${problem}`);
  process.exit(1);
}

// Stage the playable game exactly as authored; the browser loads
// game/index.html and its modules offline.
mkdirSync(outputDir, { recursive: true });
cpSync(join(entryDir, 'game'), join(outputDir, 'game'), { recursive: true });

// Stage the four captures; the first by name (1-chase-ring.jpg) is the cover.
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
cpSync(join(entryDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

// Caps mirror the scorer: a 160 KiB dossier text budget, at most four
// screenshots of 256 KiB each, and the game tree limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Lentera Skies staged in ${outputDir} (dossier ${dossier.length} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
