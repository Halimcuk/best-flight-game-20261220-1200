// BANDA NUTMEG RUN 1936 — entry program.
// Copies game/ and screenshots/ into the output directory and writes
// dossier.json with the vendored make.fun library. Node 22 stdlib only,
// deterministic: same entry directory in, same bytes out.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const entryDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR
  ? resolve(process.env.MAKEFUN_OUTPUT_DIR)
  : '/output';

if (!existsSync(outputDir)) mkdirSync(outputDir, { recursive: true });

// Empty the output contents one by one, never deleting the directory itself.
for (const name of readdirSync(outputDir).sort()) {
  rmSync(join(outputDir, name), { recursive: true, force: true });
}

cpSync(join(entryDir, 'game'), join(outputDir, 'game'), { recursive: true });
cpSync(join(entryDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);
