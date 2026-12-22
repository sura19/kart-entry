// Sunset Cove Kart GP — make.fun entry program (Node 22, standard library only).
// Hands the game in: copies game/ and screenshots/ beside this file into the
// output directory (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and
// writes dossier.json there with the vendored make.fun library, so the judge
// sees the screenshots plus an outline of the game's own source files.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

if (!existsSync(join(here, 'game', 'index.html'))) {
  console.error('game/index.html is missing beside main.ts — nothing to hand in.');
  process.exit(1);
}

// Fail early with a readable message if the screenshots break the caps,
// instead of letting the dossier builder refuse without context.
const shotDir = join(here, 'screenshots');
const shots = existsSync(shotDir)
  ? readdirSync(shotDir).filter((f) => /\.(jpe?g|png)$/i.test(f)).sort()
  : [];
if (shots.length < 3 || shots.length > 4) {
  console.error(`expected 3 or 4 screenshots, found ${shots.length}: ${shots.join(', ') || '(none)'}`);
  process.exit(1);
}
for (const shot of shots) {
  const bytes = statSync(join(shotDir, shot)).size;
  if (bytes > 262144) {
    console.error(`screenshot ${shot} is ${bytes} bytes, over the 262144-byte cap`);
    process.exit(1);
  }
}
console.log(`handing in ${shots.length} screenshots, cover first: ${shots[0]}`);

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps for this competition: dossier text budget, at most four
// screenshots of 256 KiB each, and generous game-tree limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`dossier.json written (${dossier.length} bytes) to ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('dossier refused:', err.message);
    process.exit(1);
  }
  throw err;
}
