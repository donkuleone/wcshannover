#!/usr/bin/env node
/**
 * WCS Hannover & Sugar Push – Read-Only-Spiegel von Cloudflare D1 → Google Sheet (via Code.gs)
 *
 * Nutzt den bestehenden Google Apps Script Endpoint (EVENTS_SOURCE_URL) mit der
 * neuen geschützten Aktion `sync_snapshot_from_d1` (SYNC_REPORT_SECRET).
 *
 * Aufruf:
 *   node scripts/sync-d1-to-sheet.mjs --dry-run
 *   node scripts/sync-d1-to-sheet.mjs --input public/data/events.json --dry-run
 *   node scripts/sync-d1-to-sheet.mjs --include-whatsapp
 *   node scripts/sync-d1-to-sheet.mjs --include-whatsapp --include-runlog   (zusätzlich Tab RunLog aus D1 sync_runs)
 *
 * Benötigte Env-Vars für den Live-Spiegel:
 *   EVENTS_SOURCE_URL (oder Standard-Apps-Script-URL)
 *   SYNC_REPORT_SECRET
 *   CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN / CLOUDFLARE_D1_DATABASE_ID (wenn ohne --input)
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mapD1RowToApiEvent } from '../src/lib/d1.ts';
import { mapRunToSheetRow } from '../src/lib/runAnalytics.ts';
import {
  chunkArray,
  mapEventToSheetRow,
} from '../src/lib/d1Mirror.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DEFAULT_INPUT_PATH = path.join(ROOT_DIR, 'public', 'data', 'events.json');
const DEFAULT_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbydXDLN5lzdJGtC9PARLYXIBQxnrPwWcIrkj4caauq8JKeaV2DmIJYcVH_F5yWmVEA6/exec';
const DEFAULT_CHUNK_SIZE = 100;

function parseArgs(argv) {
  const args = {
    input: null,
    url: process.env.EVENTS_SOURCE_URL || DEFAULT_APPS_SCRIPT_URL,
    chunkSize: DEFAULT_CHUNK_SIZE,
    includeWhatsapp: false,
    includeRunlog: false,
    dryRun: false,
    noLog: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--input' && argv[i + 1]) {
      args.input = path.resolve(argv[++i]);
    } else if (token === '--url' && argv[i + 1]) {
      args.url = argv[++i];
    } else if (token === '--chunk-size' && argv[i + 1]) {
      const parsed = Number(argv[++i]);
      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 250) {
        args.chunkSize = Math.floor(parsed);
      }
    } else if (token === '--include-whatsapp') {
      args.includeWhatsapp = true;
    } else if (token === '--include-runlog') {
      args.includeRunlog = true;
    } else if (token === '--dry-run') {
      args.dryRun = true;
    } else if (token === '--no-log') {
      args.noLog = true;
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

async function postMirrorChunk(url, body) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
    redirect: 'follow',
  });
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`Apps Script Antwort ist kein JSON (HTTP ${response.status}): ${text.slice(0, 200)}`);
  }
  if (!response.ok || !json?.ok) {
    throw new Error(`Apps Script Fehler (HTTP ${response.status}): ${json?.error || text.slice(0, 200)}`);
  }
  return json;
}

function resolveRunUrl() {
  const server = String(process.env.GITHUB_SERVER_URL || '').trim();
  const repo = String(process.env.GITHUB_REPOSITORY || '').trim();
  const runId = String(process.env.GITHUB_RUN_ID || '').trim();
  return server && repo && runId ? `${server}/${repo}/actions/runs/${runId}` : '';
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const secret = String(process.env.SYNC_REPORT_SECRET || '').trim();

  let eventRows = [];
  let whatsappRows = [];
  let runlogRows = [];

  if (args.input || (!process.env.CLOUDFLARE_D1_DATABASE_ID && args.dryRun)) {
    const inputPath = args.input || DEFAULT_INPUT_PATH;
    const raw = JSON.parse(await fs.readFile(inputPath, 'utf8'));
    const list = Array.isArray(raw) ? raw : Array.isArray(raw.events) ? raw.events : [];
    eventRows = list.map((ev) => mapEventToSheetRow(ev));
    console.log(`ℹ ${eventRows.length} Events aus lokaler Datei geladen: ${inputPath}`);
  } else {
    const accountId = String(process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
    const apiToken = String(process.env.CLOUDFLARE_API_TOKEN || '').trim();
    const databaseId = String(process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();
    if (!accountId || !apiToken || !databaseId) {
      throw new Error(
        'Cloudflare D1 Credentials fehlen (CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN / CLOUDFLARE_D1_DATABASE_ID). Für lokalen Test --input <datei> --dry-run nutzen.',
      );
    }

    const res = await executeD1Query({
      accountId,
      databaseId,
      apiToken,
      sql: 'SELECT * FROM events ORDER BY status ASC, datum ASC, titel ASC;',
    });
    const rawEvents = (res?.[0]?.results || []).map((row) => mapD1RowToApiEvent(row));
    eventRows = rawEvents.map((ev) => mapEventToSheetRow(ev));
    console.log(`✓ ${eventRows.length} Event-Zeilen aus Cloudflare D1 geladen.`);

    if (args.includeWhatsapp) {
      const waRes = await executeD1Query({
        accountId,
        databaseId,
        apiToken,
        sql: 'SELECT status, created_at, name, phone, club_level, note FROM whatsapp_requests ORDER BY created_at DESC;',
      });
      whatsappRows = (waRes?.[0]?.results || []).map((r) => [
        String(r.status || 'offen'),
        String(r.created_at || ''),
        String(r.name || ''),
        String(r.phone || ''),
        String(r.club_level || ''),
        String(r.note || ''),
      ]);
      console.log(`✓ ${whatsappRows.length} WhatsApp-Zeilen aus Cloudflare D1 geladen.`);
    }

    if (args.includeRunlog) {
      try {
        const runRes = await executeD1Query({
          accountId,
          databaseId,
          apiToken,
          sql: "SELECT * FROM sync_runs WHERE status <> 'running' ORDER BY started_at DESC;",
        });
        runlogRows = (runRes?.[0]?.results || []).map((r) => mapRunToSheetRow(r));
        console.log(`✓ ${runlogRows.length} Lauf-Zeilen (sync_runs) aus Cloudflare D1 geladen.`);
      } catch (err) {
        console.warn(
          '⚠ sync_runs nicht lesbar (Migration 004 fehlt?) – RunLog-Spiegel übersprungen:',
          err instanceof Error ? err.message : err,
        );
      }
    }
  }

  const eventChunks = chunkArray(eventRows, args.chunkSize);
  const maxChunkBytes = eventChunks.reduce((max, chunk) => {
    const size = Buffer.byteLength(
      JSON.stringify({ action: 'sync_snapshot_from_d1', secret: '***', targetSheet: 'Events', replace: true, rows: chunk }),
      'utf8',
    );
    return Math.max(max, size);
  }, 0);

  if (args.dryRun) {
    console.log(
      `ℹ Dry-Run: ${eventRows.length} Events in ${eventChunks.length} Chunk(s) à max. ${args.chunkSize} Zeilen (max. ${(maxChunkBytes / 1024).toFixed(1)} KB/Chunk).`,
    );
    if (whatsappRows.length > 0) {
      console.log(`ℹ Dry-Run: ${whatsappRows.length} WhatsApp-Zeilen würden zusätzlich gespiegelt.`);
    }
    return;
  }

  if (!secret) {
    throw new Error('SYNC_REPORT_SECRET ist nicht gesetzt – Live-Spiegel ins Google Sheet abgebrochen.');
  }

  if (eventChunks.length === 0) {
    console.log('ℹ Keine Events zum Spiegeln – sende nur leeres replace.');
    await postMirrorChunk(args.url, {
      action: 'sync_snapshot_from_d1',
      secret,
      targetSheet: 'Events',
      replace: true,
      rows: [],
      logReport: args.noLog
        ? undefined
        : {
            source: 'D1→Sheet-Mirror',
            status: 'ok',
            totalCount: 0,
            summary: 'Read-Only-Spiegel aktualisiert (0 Events)',
            runUrl: resolveRunUrl(),
          },
    });
    return;
  }

  for (let i = 0; i < eventChunks.length; i += 1) {
    const isFirst = i === 0;
    const isLast = i === eventChunks.length - 1;
    const payload = {
      action: 'sync_snapshot_from_d1',
      secret,
      targetSheet: 'Events',
      replace: isFirst,
      rows: eventChunks[i],
      ...(isLast && !args.noLog
        ? {
            logReport: {
              source: 'D1→Sheet-Mirror',
              status: 'ok',
              totalCount: eventRows.length,
              summary: `Read-Only-Spiegel aktualisiert (${eventRows.length} Events in ${eventChunks.length} Chunks)`,
              runUrl: resolveRunUrl(),
            },
          }
        : {}),
    };
    const res = await postMirrorChunk(args.url, payload);
    console.log(
      `✓ Chunk ${i + 1}/${eventChunks.length} geschrieben (${res.written} Zeilen, lastRow=${res.lastRow}).`,
    );
  }

  if (args.includeWhatsapp) {
    const waChunks = chunkArray(whatsappRows, args.chunkSize);
    if (waChunks.length === 0) {
      await postMirrorChunk(args.url, {
        action: 'sync_snapshot_from_d1',
        secret,
        targetSheet: 'WhatsApp',
        replace: true,
        rows: [],
      });
    } else {
      for (let i = 0; i < waChunks.length; i += 1) {
        const res = await postMirrorChunk(args.url, {
          action: 'sync_snapshot_from_d1',
          secret,
          targetSheet: 'WhatsApp',
          replace: i === 0,
          rows: waChunks[i],
        });
        console.log(
          `✓ WhatsApp Chunk ${i + 1}/${waChunks.length} geschrieben (${res.written} Zeilen, lastRow=${res.lastRow}).`,
        );
      }
    }
  }

  if (args.includeRunlog && runlogRows.length > 0) {
    const runChunks = chunkArray(runlogRows, args.chunkSize);
    for (let i = 0; i < runChunks.length; i += 1) {
      const res = await postMirrorChunk(args.url, {
        action: 'sync_snapshot_from_d1',
        secret,
        targetSheet: 'RunLog',
        replace: i === 0,
        rows: runChunks[i],
      });
      console.log(`✓ RunLog Chunk ${i + 1}/${runChunks.length} geschrieben (${res.written} Zeilen, lastRow=${res.lastRow}).`);
    }
  }

  console.log(`✓ D1→Sheet-Mirror abgeschlossen: ${eventRows.length} Events gespiegelt.`);
}

main().catch((err) => {
  console.error('✗ D1→Sheet-Mirror fehlgeschlagen:', err instanceof Error ? err.message : err);
  process.exit(1);
});
