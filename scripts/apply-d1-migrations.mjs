#!/usr/bin/env node
/**
 * Wendet ausstehende D1-Migrationen (db/migrations/*.sql) automatisch an – ohne wrangler/Handarbeit.
 *
 * - Tabelle `_migrations` merkt sich bereits angewendete Dateien.
 * - Baseline: 001/002 sind in Produktion bereits aktiv (idempotent, `IF NOT EXISTS`) und werden nur vermerkt.
 * - Jede neue Migration läuft einmalig, in Dateinamen-Reihenfolge, Statement für Statement.
 *
 * Aufruf:  node scripts/apply-d1-migrations.mjs [--dry-run]
 * Env:     CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN (D1 Edit), CLOUDFLARE_D1_DATABASE_ID
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.resolve(__dirname, '..', 'db', 'migrations');
const BASELINE = new Set(['001_event_translations.sql', '002_extract_rate_limits.sql']);
const dryRun = process.argv.includes('--dry-run');

const accountId = String(process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
const apiToken = String(process.env.CLOUDFLARE_API_TOKEN || '').trim();
const databaseId = String(process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();

async function query(sql, params = []) {
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ sql, params }),
    },
  );
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.success) {
    const msg = payload?.errors?.map((e) => e.message).join('; ') || res.statusText;
    throw new Error(`D1 API Fehler (${res.status}): ${msg}`);
  }
  return payload.result?.[0]?.results || [];
}

export function splitStatements(sqlText) {
  const withoutComments = sqlText
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');
  return withoutComments
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean);
}

async function main() {
  if (!accountId || !apiToken || !databaseId) {
    throw new Error('CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN / CLOUDFLARE_D1_DATABASE_ID fehlen.');
  }
  const files = (await fs.readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith('.sql')).sort();

  await query(
    "CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')));",
  );
  const done = new Set((await query('SELECT name FROM _migrations;')).map((r) => r.name));

  for (const file of files) {
    if (done.has(file)) continue;
    if (BASELINE.has(file)) {
      console.log(`• ${file}: Baseline (bereits live) – nur vermerkt.`);
      if (!dryRun) await query('INSERT OR IGNORE INTO _migrations (name) VALUES (?);', [file]);
      continue;
    }
    const statements = splitStatements(await fs.readFile(path.join(MIGRATIONS_DIR, file), 'utf8'));
    console.log(`→ ${file}: ${statements.length} Statements${dryRun ? ' (Dry-Run)' : ''}`);
    if (dryRun) continue;
    for (const stmt of statements) await query(`${stmt};`);
    await query('INSERT OR IGNORE INTO _migrations (name) VALUES (?);', [file]);
    console.log(`✓ ${file} angewendet.`);
  }
  console.log('✓ D1-Migrationen aktuell.');
}

main().catch((err) => {
  console.error('✗ D1-Migration fehlgeschlagen:', err instanceof Error ? err.message : err);
  process.exit(1);
});
