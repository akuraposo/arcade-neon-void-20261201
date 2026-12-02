// NEON VOID — hand-in program for the make.fun best-arcade-game bounty.
// Node 22, standard library only. It copies this repository's game/ and
// screenshots/ into /output (or $MAKEFUN_OUTPUT_DIR outside the grader) and
// writes /output/dossier.json with buildDossier from vendor/makefun-game.ts.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally: serve game/ with any static server and open index.html.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty: at most 4 screenshots of 256 KiB, at most
// 993 files / 48 MiB under game/, paths under game/ at most 1000 bytes, and a
// 160 KiB dossier text budget. A refusal here mirrors a refusal there, so a
// local run fails loudly instead of the entry failing silently on the grader.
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
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`NEON VOID: dossier.json written to ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('main.ts: no dossier.json written — buildDossier refused:');
    for (const line of listRefusals(out)) console.error(`  ${line}`);
    console.error(`  (buildDossier stopped at: ${err.message})`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

// Every refusal buildDossier would make of the copied tree, one line each,
// so a local run names all of them instead of only the first.
function listRefusals(dir: string): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  const walk = (path: string, rel: string) => {
    let items;
    try {
      items = readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: ${rel || 'game/'} cannot be read`);
      return;
    }
    for (const item of items) {
      const childRel = rel ? `${rel}/${item.name}` : item.name;
      entries++;
      if (Buffer.byteLength(childRel) > 1000) {
        found.push(`dossier cap: game/${childRel} is a path over 1000 bytes`);
      }
      const child = join(path, item.name);
      if (item.isDirectory()) walk(child, childRel);
      else if (item.isFile()) bytes += statSync(child).size;
      else found.push(`dossier: game/${childRel} is not a plain file`);
    }
  };
  if (!existsSync(gameDir)) found.push('dossier: game/ is missing');
  else walk(gameDir, '');
  if (entries > 993) found.push(`dossier cap: game/ has ${entries} files and directories (max 993)`);
  if (bytes > 50331648) found.push(`dossier cap: game/ files total ${bytes} bytes (max 50331648)`);
  if (!existsSync(join(gameDir, 'index.html'))) found.push('dossier: game/index.html is missing');
  else if (statSync(join(gameDir, 'index.html')).size > 1048576) {
    found.push('dossier cap: game/index.html is over 1 MiB');
  }

  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    found.push('dossier: screenshots/ is missing');
    return found;
  }
  const shots = readdirSync(shotsDir, { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
  if (shots.length > 4) found.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
  for (const name of shots) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name} has a disallowed name`);
    }
    if (statSync(join(shotsDir, name)).size > 262144) {
      found.push(`dossier cap: screenshots/${name} is over 256 KiB`);
    }
  }
  return found;
}
