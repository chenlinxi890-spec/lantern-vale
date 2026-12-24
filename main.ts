// Lantern Vale — hand-in program for the make.fun open-world bounty.
//
// The playable game lives beside this file in game/ as plain static files
// (game/index.html plus its ES modules, no library, no network request).
// Running this program stages exactly what the grader reads:
//
//   <output>/game/           a byte-for-byte copy of ./game
//   <output>/screenshots/    a byte-for-byte copy of ./screenshots
//   <output>/dossier.json    buildDossier's summary of the two folders above
//
// <output> is /output inside the grader's container. For a local check,
// point MAKEFUN_OUTPUT_DIR at a scratch folder instead:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Before copying anything, the program inventories the game tree and checks
// every screenshot's real pixel size from its file header, so a broken entry
// fails here with a readable reason instead of failing silently at the gate.
// Nothing time-varying is written to the output: two runs over the same
// repository produce the same bytes.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const GAME_TITLE = 'Lantern Vale';
const ENTRY_VERSION = '1.1.0';
const COMPETITION = 'best-open-world-game-20261224-0000';

// The scorer's caps for this bounty. text_max_bytes shapes the dossier text;
// the rest make this program refuse exactly what the scorer would refuse:
// at most 4 screenshots of 256 KiB, at most 993 entries and 48 MiB under
// game/ (the output folder itself is capped at 1000 entries, and game/,
// screenshots/ and dossier.json share that budget), paths up to 1000 bytes.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Screenshot gate limits from the bounty rules: 3 or 4 images, the long side
// at most 1280 px and the short side at least 480 px.
const SHOT_MIN_COUNT = 3;
const SHOT_LONG_SIDE_MAX = 1280;
const SHOT_SHORT_SIDE_MIN = 480;

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

interface TreeEntry {
  /** Path relative to the walked root, always with forward slashes. */
  relPath: string;
  bytes: number;
  isDirectory: boolean;
}

/** Every entry under `root`, depth-first in sorted name order (deterministic). */
function walkTree(root: string): TreeEntry[] {
  const entries: TreeEntry[] = [];
  const visit = (dir: string): void => {
    const children = readdirSync(dir, { withFileTypes: true })
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const child of children) {
      const full = join(dir, child.name);
      const relPath = relative(root, full).split(sep).join('/');
      if (child.isSymbolicLink()) {
        throw new Error(`${relPath} is a symbolic link; the entry holds plain files and directories only`);
      }
      if (child.isDirectory()) {
        entries.push({ relPath, bytes: 0, isDirectory: true });
        visit(full);
      } else if (child.isFile()) {
        entries.push({ relPath, bytes: statSync(full).size, isDirectory: false });
      } else {
        throw new Error(`${relPath} is neither a plain file nor a directory`);
      }
    }
  };
  visit(root);
  return entries;
}

interface ImageSize {
  format: 'PNG' | 'JPEG';
  width: number;
  height: number;
}

/** Pixel size read from the image header itself, never from the file name. */
function imageSize(path: string, label: string): ImageSize {
  const data = readFileSync(path);
  const isPng =
    data.length >= 24 &&
    data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47 &&
    data.toString('ascii', 12, 16) === 'IHDR';
  if (isPng) {
    return { format: 'PNG', width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
  }
  if (data.length >= 4 && data[0] === 0xff && data[1] === 0xd8) {
    // Walk JPEG segments until a start-of-frame marker carries the size.
    let offset = 2;
    while (offset + 9 < data.length) {
      if (data[offset] !== 0xff) break;
      const marker = data[offset + 1]!;
      const segmentLength = data.readUInt16BE(offset + 2);
      const isStartOfFrame =
        marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isStartOfFrame) {
        return {
          format: 'JPEG',
          height: data.readUInt16BE(offset + 5),
          width: data.readUInt16BE(offset + 7),
        };
      }
      if (segmentLength < 2) break;
      offset += 2 + segmentLength;
    }
  }
  throw new Error(`screenshots/${label} is neither a readable PNG nor a readable JPEG`);
}

/** Fail early, in plain words, on anything the gate would refuse anyway. */
function checkEntry(gameDir: string, shotsDir: string): { gameEntries: TreeEntry[]; shots: string[] } {
  if (!existsSync(join(gameDir, 'index.html'))) {
    throw new Error('game/index.html is missing; it is the page a browser opens');
  }
  const gameEntries = walkTree(gameDir);
  const gameBytes = gameEntries.reduce((sum, e) => sum + e.bytes, 0);
  if (gameEntries.length > CAPS.game_max_files!) {
    throw new Error(`game/ has ${gameEntries.length} entries, over the ${CAPS.game_max_files} cap`);
  }
  if (gameBytes > CAPS.game_max_bytes!) {
    throw new Error(`game/ files total ${gameBytes} bytes, over the ${CAPS.game_max_bytes} cap`);
  }
  for (const entry of gameEntries) {
    const pathBytes = Buffer.byteLength(entry.relPath);
    if (pathBytes > CAPS.game_path_max_bytes!) {
      throw new Error(`game/${entry.relPath} is a ${pathBytes}-byte path, over the ${CAPS.game_path_max_bytes} cap`);
    }
  }

  const shots = readdirSync(shotsDir, { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (shots.length < SHOT_MIN_COUNT || shots.length > CAPS.screenshots!.max!) {
    throw new Error(`screenshots/ holds ${shots.length} images; the bounty asks for ${SHOT_MIN_COUNT} or ${CAPS.screenshots!.max}`);
  }
  for (const name of shots) {
    const bytes = statSync(join(shotsDir, name)).size;
    if (bytes > CAPS.screenshots!.max_bytes!) {
      throw new Error(`screenshots/${name} is ${bytes} bytes, over the ${CAPS.screenshots!.max_bytes} cap`);
    }
    const size = imageSize(join(shotsDir, name), name);
    const longSide = Math.max(size.width, size.height);
    const shortSide = Math.min(size.width, size.height);
    if (longSide > SHOT_LONG_SIDE_MAX || shortSide < SHOT_SHORT_SIDE_MIN) {
      throw new Error(
        `screenshots/${name} is ${size.width}x${size.height}; the long side may be at most ` +
          `${SHOT_LONG_SIDE_MAX}px and the short side at least ${SHOT_SHORT_SIDE_MIN}px`,
      );
    }
    console.log(`  screenshot ${name}: ${size.format} ${size.width}x${size.height}, ${bytes} bytes`);
  }
  return { gameEntries, shots };
}

function main(): void {
  const gameDir = join(repoRoot, 'game');
  const shotsDir = join(repoRoot, 'screenshots');
  console.log(`${GAME_TITLE} ${ENTRY_VERSION} — hand-in for ${COMPETITION}`);

  const { gameEntries, shots } = checkEntry(gameDir, shotsDir);
  const gameFiles = gameEntries.filter((e) => !e.isDirectory);
  const gameBytes = gameFiles.reduce((sum, e) => sum + e.bytes, 0);
  console.log(`  game/: ${gameFiles.length} files, ${gameBytes} bytes, cover screenshot ${shots[0]}`);

  mkdirSync(outputDir, { recursive: true });
  cpSync(gameDir, join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outputDir, CAPS);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`buildDossier refused this entry: ${err.message}`);
      console.error('No dossier.json was written. Fix the named file and run again locally to re-check.');
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`  dossier.json written: ${dossier.length} bytes`);
  console.log('Hand-in complete.');
}

try {
  main();
} catch (err) {
  console.error(`main.ts: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
}
