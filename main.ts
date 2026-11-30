// Emberkeep — the entrypoint (Node 22, standard library only). It hands the game
// in: it copies game/ and screenshots/ from beside this file into /output (or
// MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json with
// the vendored make.fun library.
//
// Grader safety, learned the hard way: /output is a root-owned mount point in
// the grader, and the program runs as uid 65534. This program therefore NEVER
// removes, renames or chmods the output directory itself — it only clears its
// contents. Repository copies can arrive with read-only modes (0444 files,
// 0555 directories), so before deleting any child it chmods that child writable
// first; a read-only directory would otherwise refuse to let its children go.
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, rmdirSync, rmSync, writeFileSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Make a path writable, then remove it. Directories go first so their children
// can be removed; files are unlinked once their parent is writable.
// A chmod that fails (a file this user does not own) is not fatal: unlinking a
// file needs write permission on its parent, not on the file itself, so the
// removal is still attempted and only a real failure surfaces.
function removeChild(path: string): void {
  const st = lstatSync(path);
  if (st.isDirectory() && !st.isSymbolicLink()) {
    try { chmodSync(path, 0o755); } catch { /* not ours to chmod; try anyway */ }
    for (const entry of readdirSync(path)) removeChild(join(path, entry));
    rmdirSync(path);
  } else {
    rmSync(path, { force: true });
  }
}

// Clear the contents of a directory, never the directory itself. The directory
// is chmodded writable first: removing a child needs write permission on the
// directory that holds it, and a previous run may have left it read-only.
function clearContents(dir: string): void {
  if (!existsSync(dir)) return;
  try { chmodSync(dir, 0o755); } catch { /* not ours to chmod; try anyway */ }
  for (const entry of readdirSync(dir)) removeChild(join(dir, entry));
}

function main(): void {
  mkdirSync(out, { recursive: true });
  clearContents(join(out, 'game'));
  clearContents(join(out, 'screenshots'));
  const oldDossier = join(out, 'dossier.json');
  if (existsSync(oldDossier)) removeChild(oldDossier);

  mkdirSync(join(out, 'game'), { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }

  // The scorer's own caps: only text_max_bytes shapes the bytes; the others
  // refuse an entry the scorer would refuse (4 screenshots at most, each at
  // most 256 KiB; game/ at most 993 entries and 48 MiB; a path at most 1000
  // bytes). game/ counts beside /output's own 1000-entry cap, so leave room.
  const caps: DossierCaps = {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}

main();
