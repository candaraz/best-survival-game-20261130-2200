// Emberfall Vale — the hand-in program (Node 22, standard library only). It copies this
// repository's game/ and screenshots/ beside it into /output (or MAKEFUN_OUTPUT_DIR when
// set, for a local run) and writes /output/dossier.json with the kit's vendored library,
// the summary the judge reads. It runs twice in the grader and both runs must write the
// same bytes, so it does nothing but copy files and build the dossier, deterministically.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// game/ first, then screenshots/ beside it: the exact tree the gate scores.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps, from the kit's gate: the dossier text cap shapes the bytes, and
// the rest refuse an entry the scorer would refuse — too many screenshots or one too big,
// too many files or bytes under game/, or a path under game/ too long.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  // A one-line receipt on stdout: the dossier's byte size, so a local run shows the
  // hand-in landed without opening the file. The bytes themselves are buildDossier's.
  console.log(`Emberfall Vale handed in: game/ + screenshots/ + dossier.json (${statSync(join(out, 'dossier.json')).size} bytes) in ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
