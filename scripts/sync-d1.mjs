#!/usr/bin/env node
/**
 * WCS Hannover & Sugar Push – Sync von public/data/events.json nach Cloudflare D1
 *
 * Google-Sheet-Hybrid: Das Google Sheet bleibt Pflege- & Freigabe-UI.
 * Dieses Script spiegelt die fertig normalisierte public/data/events.json
 * idempotent per Cloudflare D1 HTTP-API (oder als SQL-Export) nach D1.
 *
 * Aufruf:
 *   node scripts/sync-d1.mjs --dry-run
 *   node scripts/sync-d1.mjs --sql-out /tmp/d1-sync.sql
 *   node scripts/sync-d1.mjs
 *
 * Benötigte Env-Vars für den Live-Sync:
 *   CLOUDFLARE_ACCOUNT_ID
 *   CLOUDFLARE_API_TOKEN (Berechtigung: D1 → Edit)
 *   CLOUDFLARE_D1_DATABASE_ID
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  D1_EVENT_COLUMNS,
  buildSyncSqlScript,
  mapEventToD1Row,
  toSqlLiteral,
} from '../src/lib/d1.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DEFAULT_INPUT_PATH = path.join(ROOT_DIR, 'public', 'data', 'events.json');
const DEFAULT_SCHEMA_PATH = path.join(ROOT_DIR, 'db', 'schema.sql');
const DEFAULT_BATCH_SIZE = 50;

function parseArgs(argv) {
  const args = {
    input: DEFAULT_INPUT_PATH,
    schemaPath: DEFAULT_SCHEMA_PATH,
    skipSchema: false,
    sqlOut: null,
    dryRun: false,
    batchSize: DEFAULT_BATCH_SIZE,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--dry-run') {
      args.dryRun = true;
    } else if (token === '--no-schema') {
      args.skipSchema = true;
    } else if (token === '--input' && argv[i + 1]) {
      args.input = path.resolve(argv[++i]);
    } else if (token === '--schema' && argv[i + 1]) {
      args.schemaPath = path.resolve(argv[++i]);
    } else if (token === '--sql-out' && argv[i + 1]) {
      args.sqlOut = path.resolve(argv[++i]);
    } else if (token === '--batch-size' && argv[i + 1]) {
      const parsed = Number(argv[++i]);
      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 200) {
        args.batchSize = Math.floor(parsed);
      }
    }
  }
  return args;
}

async function executeD1Query({ accountId, databaseId, apiToken, sql, params = [] }) {
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ sql, params }),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.success) {
    const message = payload?.errors?.map((e) => e.message).join('; ') || response.statusText;
    throw new Error(`Cloudflare D1 API Fehler (${response.status}): ${message}`);
  }
  return payload.result;
}

function buildSqlMeta(dataset) {
  const nowIso = new Date().toISOString();
  return {
    last_sync_at: nowIso,
    source_generated_at: String(dataset.generatedAt || ''),
    event_count: String(Array.isArray(dataset.events) ? dataset.events.length : 0),
    schema_version: String(dataset.schemaVersion || '2'),
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const raw = await fs.readFile(args.input, 'utf8');
  const dataset = JSON.parse(raw);

  if (!Array.isArray(dataset.events)) {
    throw new Error(`Ungültiges Format in ${args.input}: Feld "events" ist kein Array.`);
  }

  const rows = dataset.events.map((event) => mapEventToD1Row(event));
  const meta = buildSqlMeta(dataset);
  const sqlScript = buildSyncSqlScript(rows, meta);

  if (args.sqlOut) {
    await fs.mkdir(path.dirname(args.sqlOut), { recursive: true });
    await fs.writeFile(args.sqlOut, sqlScript, 'utf8');
    console.log(`✓ SQL-Export geschrieben: ${args.sqlOut} (${rows.length} Events)`);
  }

  if (args.dryRun) {
    const bytes = Buffer.byteLength(sqlScript, 'utf8');
    console.log(
      `ℹ Dry-Run abgeschlossen: ${rows.length} Events vorbereitet (${(bytes / 1024).toFixed(1)} KB SQL). Keine D1-Verbindung hergestellt.`,
    );
    return;
  }

  const accountId = String(process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = String(process.env.CLOUDFLARE_API_TOKEN || '').trim();
  const databaseId = String(process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();

  if (!accountId || !apiToken || !databaseId) {
    console.log(
      'ℹ Cloudflare D1 Credentials (CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN / CLOUDFLARE_D1_DATABASE_ID) nicht vollständig gesetzt – Live-Sync übersprungen.',
    );
    return;
  }

  // 0) Schema idempotent sicherstellen (CREATE TABLE/INDEX IF NOT EXISTS)
  if (!args.skipSchema) {
    const schemaSql = await fs.readFile(args.schemaPath, 'utf8');
    await executeD1Query({ accountId, databaseId, apiToken, sql: schemaSql });
    console.log(`✓ D1-Schema geprüft/angewendet: ${path.basename(args.schemaPath)}`);
  }

  // Idempotenter Sync in kompakten Batches über die D1 HTTP-API:
  // 1) Alle aktuellen Events per UPSERT schreiben (als Array vollständiger Statements,
  //    damit mehrzeilige Beschreibungen mit "\n" niemals zerschnitten werden!)
  // 2) Veraltete Zeilen löschen, die nicht mehr in events.json enthalten sind
  // 3) sync_meta aktualisieren
  const activeIds = rows.map((r) => r.id);
  const cols = D1_EVENT_COLUMNS.join(', ');
  const updates = D1_EVENT_COLUMNS.filter((c) => c !== 'id')
    .map((c) => `${c} = excluded.${c}`)
    .join(', ');

  const statements = rows.map((row) => {
    const values = D1_EVENT_COLUMNS.map((c) => toSqlLiteral(row[c])).join(', ');
    return `INSERT INTO events (${cols}, updated_at) VALUES (${values}, strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) ON CONFLICT(id) DO UPDATE SET ${updates}, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now');`;
  });

  for (const [key, value] of Object.entries(meta)) {
    statements.push(
      `INSERT INTO sync_meta (key, value, updated_at) VALUES (${toSqlLiteral(key)}, ${toSqlLiteral(value)}, strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now');`,
    );
  }

  let sentStatements = 0;
  for (let i = 0; i < statements.length; i += args.batchSize) {
    const batch = statements.slice(i, i + args.batchSize);
    await executeD1Query({ accountId, databaseId, apiToken, sql: batch.join('\n') });
    sentStatements += batch.length;
  }

  if (activeIds.length > 0) {
    // Lösche abgelaufene/archivierte Zeilen, die nicht mehr im Snapshot enthalten sind.
    // D1 erlaubt begrenzte Parameterzahlen, daher ID-Liste in sicheren Blöcken prüfen.
    const existingResult = await executeD1Query({
      accountId,
      databaseId,
      apiToken,
      sql: 'SELECT id FROM events;',
    });
    const existingIds = (existingResult?.[0]?.results || []).map((r) => String(r.id));
    const activeSet = new Set(activeIds);
    const obsoleteIds = existingIds.filter((id) => !activeSet.has(id));

    for (let i = 0; i < obsoleteIds.length; i += 50) {
      const chunk = obsoleteIds.slice(i, i + 50);
      const placeholders = chunk.map(() => '?').join(', ');
      await executeD1Query({
        accountId,
        databaseId,
        apiToken,
        sql: `DELETE FROM events WHERE id IN (${placeholders});`,
        params: chunk,
      });
    }
    console.log(
      `✓ Cloudflare D1 Sync abgeschlossen: ${rows.length} Events upserted, ${obsoleteIds.length} entfernt (${sentStatements} Statements).`,
    );
  } else {
    console.log('✓ Cloudflare D1 Sync abgeschlossen: 0 Events im Snapshot.');
  }
}

main().catch((err) => {
  console.error('✗ D1 Sync fehlgeschlagen:', err instanceof Error ? err.message : err);
  process.exit(1);
});
