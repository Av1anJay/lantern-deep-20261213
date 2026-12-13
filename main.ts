// Hand-in script for "Lantern Deep" (Node 22, no dependencies).
//
// The actual game lives in the game/ folder next to this file: static HTML
// and ES modules that a desktop browser can open with no network. Running
// this script assembles the submission: it mirrors game/ and screenshots/
// into the output directory and writes dossier.json there using the kit's
// vendored buildDossier helper (vendor/makefun-game.ts, used as-is). That
// dossier is what the judge sees — the screenshots plus a source outline.
//
// The grader writes to /output; for a local dry run, point
// MAKEFUN_OUTPUT_DIR at a scratch folder instead:
//   MAKEFUN_OUTPUT_DIR=out node main.ts
// To play the game itself, run `node serve.ts` and open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// Resolve everything relative to this file so the script works from any cwd.
const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Mirror the scorer's limits so a local run rejects exactly what the grader
// would: game/ capped at 993 files / 48 MiB total, paths up to 1000 bytes,
// at most 4 screenshots of 256 KiB each, dossier text up to 160 KiB.
const limits: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Stage the deliverables first: the game tree, then the screenshots
// (the screenshots folder is optional, so guard the copy).
mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// Build the dossier last, once everything it summarizes is in place.
try {
  const dossier = buildDossier(outputDir, limits);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Lantern Deep handed in: game, screenshots and dossier.json (${dossier.byteLength} bytes) written to ${outputDir}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier bails on its first refusal; surface the reason and fail.
  console.error(`Lantern Deep hand-in refused: ${err.message}`);
  process.exitCode = 1;
}
