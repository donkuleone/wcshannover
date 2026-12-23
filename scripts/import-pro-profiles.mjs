#!/usr/bin/env node
/**
 * Einmal-Import der kuratierten Pro-Profile aus public/data/pro-profiles.json nach D1 (`pro_profiles`, Migration 017).
 *
 * Modi:
 *   --apply            Schreibt per Cloudflare-D1-API – nur, wenn die Tabelle noch LEER ist (idempotent, überschreibt nie
 *                      spätere Admin-Pflege oder Tombstones). Mit --force auch bei gefüllter Tabelle (INSERT OR IGNORE).
 *   --sql-out <datei>  Schreibt stattdessen ein SQL-Skript (INSERT OR IGNORE) für `wrangler d1 execute`.
 * Env (nur --apply): CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, CLOUDFLARE_D1_DATABASE_ID
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { curatedProfileToRow } from '../src/lib/proProfiles.ts';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = path.join(ROOT_DIR, 'public', 'data', 'pro-profiles.json');
const argv = process.argv.slice(2);
const apply = argv.includes('--apply');
const force = argv.includes('--force');
const sqlOutIdx = argv.indexOf('--sql-out');
const sqlOut = sqlOutIdx >= 0 ? argv[sqlOutIdx + 1] : '';

function buildInsert(row) {
  const keys = Object.keys(row);
  return { sql: `INSERT OR IGNORE INTO pro_profiles (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')});`, params: Object.values(row) };
}

function sqlLiteral(v) {
  return typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`;
}

async function d1(sql, params = []) {
  const { CLOUDFLARE_ACCOUNT_ID: a, CLOUDFLARE_API_TOKEN: t, CLOUDFLARE_D1_DATABASE_ID: d } = process.env;
  if (!a || !t || !d) throw new Error('CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN / CLOUDFLARE_D1_DATABASE_ID fehlen.');
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${a}/d1/database/${d}/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql, params }),
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.success) {
    throw new Error(`D1 API Fehler (${res.status}): ${payload?.errors?.map((e) => e.message).join('; ') || res.statusText}`);
  }
  return payload.result?.[0]?.results || [];
}

async function main() {
  const data = JSON.parse(await fs.readFile(SOURCE, 'utf8'));
  const rows = Object.entries(data.profiles || {}).map(([slug, p]) => curatedProfileToRow(slug, p));
  console.log(`ℹ ${rows.length} Profile in ${path.relative(ROOT_DIR, SOURCE)} gefunden.`);

  if (sqlOut) {
    const lines = rows.map((row) => {
      const keys = Object.keys(row);
      return `INSERT OR IGNORE INTO pro_profiles (${keys.join(', ')}) VALUES (${Object.values(row).map(sqlLiteral).join(', ')});`;
    });
    await fs.writeFile(sqlOut, lines.join('\n') + '\n', 'utf8');
    console.log(`→ SQL geschrieben: ${sqlOut}`);
    return;
  }
  if (!apply) {
    console.log('Nichts zu tun: --apply oder --sql-out <datei> angeben.');
    return;
  }
  try {
    const count = Number((await d1('SELECT COUNT(*) AS n FROM pro_profiles;'))[0]?.n || 0);
    if (count > 0 && !force) {
      console.log(`ℹ pro_profiles enthält bereits ${count} Zeilen – Import übersprungen.`);
      return;
    }
  } catch (err) {
    if (String(err.message).includes('no such table')) {
      console.log('ℹ Tabelle pro_profiles existiert noch nicht (Migration 017 offen) – Import übersprungen.');
      return;
    }
    throw err;
  }
  for (const row of rows) {
    const { sql, params } = buildInsert(row);
    await d1(sql, params);
  }
  console.log(`✓ ${rows.length} Profile nach D1 importiert.`);
}

main().catch((err) => {
  console.error('✗ Import fehlgeschlagen:', err instanceof Error ? err.message : err);
  process.exit(1);
});
