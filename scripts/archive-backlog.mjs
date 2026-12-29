#!/usr/bin/env node
/**
 * Automatische Archivierung erledigter Einträge von docs/backlog.md → docs/backlog-archiv.md.
 *
 * Aufruf:
 *   node scripts/archive-backlog.mjs --dry-run
 *   node scripts/archive-backlog.mjs --apply
 *   node scripts/archive-backlog.mjs --check
 *   node scripts/archive-backlog.mjs --apply --backlog docs/backlog.md --archive docs/backlog-archiv.md
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_ARCHIVE_HEADER,
  archiveCompletedBacklog,
} from '../src/lib/backlogArchive.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const args = {
    mode: 'dry-run',
    backlogPath: path.join(REPO_ROOT, 'docs', 'backlog.md'),
    archivePath: path.join(REPO_ROOT, 'docs', 'backlog-archiv.md'),
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--apply') {
      args.mode = 'apply';
    } else if (arg === '--check') {
      args.mode = 'check';
    } else if (arg === '--dry-run') {
      args.mode = 'dry-run';
    } else if (arg === '--backlog' && argv[i + 1]) {
      args.backlogPath = path.resolve(argv[i + 1]);
      i += 1;
    } else if (arg === '--archive' && argv[i + 1]) {
      args.archivePath = path.resolve(argv[i + 1]);
      i += 1;
    } else {
      throw new Error(`Unbekanntes Argument: ${arg}`);
    }
  }

  return args;
}

async function readFileIfExists(filePath, fallback = '') {
  try {
    return await fs.readFile(filePath, 'utf8');
  } catch (err) {
    if (err && typeof err === 'object' && 'code' in err && err.code === 'ENOENT') {
      return fallback;
    }
    throw err;
  }
}

async function main() {
  const { mode, backlogPath, archivePath } = parseArgs(process.argv.slice(2));
  const backlogMd = await fs.readFile(backlogPath, 'utf8');
  const archiveMd = await readFileIfExists(archivePath, `${DEFAULT_ARCHIVE_HEADER}`);

  const result = archiveCompletedBacklog(backlogMd, archiveMd);

  if (result.archived.length === 0) {
    console.log('Backlog-Archiv: Keine erledigten Einträge zu verschieben (OK).');
    return;
  }

  console.log(`Gefundene erledigte Backlog-Einträge (${result.archived.length}):`);
  for (const entry of result.archived) {
    console.log(`  - [${entry.section}] ${entry.title}`);
  }

  if (mode === 'check') {
    console.error(
      `\nFEHLER: ${result.archived.length} erledigte Einträge stehen noch in ${path.relative(REPO_ROOT, backlogPath)}. Führe "npm run backlog:archive" aus.`,
    );
    process.exitCode = 1;
    return;
  }

  if (mode === 'dry-run') {
    console.log('\nDry-Run: Keine Dateien wurden verändert. Zum Anwenden "--apply" nutzen.');
    return;
  }

  if (result.changed) {
    await fs.mkdir(path.dirname(archivePath), { recursive: true });
    await fs.writeFile(backlogPath, result.updatedBacklog, 'utf8');
    await fs.writeFile(archivePath, result.updatedArchive, 'utf8');
    console.log(
      `\nArchivierung abgeschlossen: ${result.archived.length} Einträge nach ${path.relative(REPO_ROOT, archivePath)} verschoben.`,
    );
  } else {
    console.log('\nKeine Dateiänderungen erforderlich.');
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
