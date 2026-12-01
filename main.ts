// Emberfall's hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/ beside this file: index.html
// and its ES modules, no library, no network. This program hands it in: it
// copies game/ and screenshots/ into the output directory and writes
// dossier.json there with the vendored make.fun library — the summary of
// screenshots and source that the judge reads.
//
// Run it locally the way the grader does:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// MAKEFUN_OUTPUT_DIR stands in for /output outside the grader's container.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, mirrored so a local run refuses what the scorer would
// refuse, with the reason printed instead of a silent bad entry.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`main.ts: dossier.json written (${dossier.length} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const line of localRefusals(out)) console.error(`  ${line}`);
  process.exitCode = 1;
}

// A compact local re-check of the caps a maker can actually break: the
// game tree's size and file count, and the screenshots' count and weight.
// buildDossier remains the authority; this only explains its refusal.
function localRefusals(root: string): string[] {
  const lines: string[] = [];
  let files = 0;
  let bytes = 0;
  const walk = (dir: string): void => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile()) { files += 1; bytes += lstatSync(p).size; }
      else lines.push(`game/${e.name} is not a plain file or directory`);
    }
  };
  walk(join(root, 'game'));
  if (files > (caps.game_max_files ?? 993)) lines.push(`game/ holds ${files} files (max ${caps.game_max_files})`);
  if (bytes > (caps.game_max_bytes ?? 50331648)) lines.push(`game/ totals ${bytes} bytes (max ${caps.game_max_bytes})`);
  const shots = readdirSync(join(root, 'screenshots')).filter((n) => !n.startsWith('.'));
  if (shots.length > 4) lines.push(`screenshots/ holds ${shots.length} images (max 4)`);
  for (const name of shots) {
    const size = lstatSync(join(root, 'screenshots', name)).size;
    if (size > 262144) lines.push(`screenshots/${name} is ${size} bytes (max 262144)`);
  }
  if (lines.length === 0) lines.push('the refusal is inside the dossier text cap or a file rule; see the message above');
  return lines;
}
