#!/usr/bin/env node
/**
 * WCS Hannover & Sugar Push – Batch-Übersetzung von Cloudflare D1 Events (DE -> EN)
 *
 * Liest aktive/manuelle Events aus Cloudflare D1, prüft per SHA-256 `source_hash`
 * gegen `event_translations` (lang='en'), übersetzt ausschließlich fehlende oder
 * geänderte Texte per Gemini Flash API (Batches) und schreibt sie zurück nach D1.
 * Manuelle Admin-Korrekturen (`is_manual = 1`) werden standardmäßig nicht überschrieben.
 *
 * Aufruf:
 *   node scripts/translate-d1.mjs --dry-run
 *   node scripts/translate-d1.mjs --batch-size 10
 *   node scripts/translate-d1.mjs --limit 20 --only-priority
 *   node scripts/translate-d1.mjs --input public/data/events.json --dry-run
 *
 * Benötigte Env-Vars (Live-Betrieb):
 *   CLOUDFLARE_ACCOUNT_ID
 *   CLOUDFLARE_API_TOKEN (D1 Edit)
 *   CLOUDFLARE_D1_DATABASE_ID
 *   GEMINI_API_KEY
 * Optional:
 *   GEMINI_MODEL (Default: gemini-2.5-flash)
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_GEMINI_MODEL,
  buildTranslationBatchPrompt,
  cleanTranslationFields,
  computeTranslationSourceHash,
  hasAnyTranslationText,
  parseTranslationBatchResponse,
} from '../src/lib/translations.ts';

function parseArgs(argv) {
  const args = {
    input: null,
    batchSize: 10,
    limit: null,
    onlyPriority: false,
    force: false,
    forceManual: false,
    dryRun: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--input' && argv[i + 1]) {
      args.input = path.resolve(argv[++i]);
    } else if (token === '--batch-size' && argv[i + 1]) {
      args.batchSize = Math.max(1, Math.min(25, Number(argv[++i]) || 10));
    } else if (token === '--limit' && argv[i + 1]) {
      const n = Number(argv[++i]);
      args.limit = Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
    } else if (token === '--only-priority') {
      args.onlyPriority = true;
    } else if (token === '--force') {
      args.force = true;
    } else if (token === '--force-manual') {
      args.forceManual = true;
    } else if (token === '--dry-run') {
      args.dryRun = true;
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
    const msg =
      payload?.errors?.map((e) => e.message).join('; ') || `Cloudflare D1 API HTTP ${response.status}`;
    throw new Error(msg);
  }
  return payload.result?.[0]?.results || [];
}

async function callGeminiTranslate({ apiKey, model, items }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model,
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const prompt = buildTranslationBatchPrompt({
    sourceLang: 'de',
    targetLang: 'en',
    items,
  });

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Gemini API HTTP ${res.status}: ${text.slice(0, 200)}`);
  }

  const json = await res.json();
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const expectedIds = items.map((it) => it.id);
  const parsed = parseTranslationBatchResponse(rawText, expectedIds);
  if (!parsed) {
    throw new Error('Gemini-Antwort enthielt kein gültiges Übersetzungs-JSON.');
  }
  return parsed;
}

function isPriorityEvent(ev) {
  const cc = String(ev.country_code ?? ev.countryCode ?? '').trim().toUpperCase();
  const isWsdc = Number(ev.wsdc || 0) === 1 || ev.wsdc === true;
  const isPro = Number(ev.pro || 0) === 1 || ev.pro === true;
  return isWsdc || isPro || (cc && cc !== 'DE');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const accountId = String(process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = String(process.env.CLOUDFLARE_API_TOKEN || '').trim();
  const databaseId = String(process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();
  const geminiApiKey = String(process.env.GEMINI_API_KEY || '').trim();
  const geminiModel =
    String(process.env.GEMINI_MODEL_TRANSLATE || '').trim() ||
    String(process.env.GEMINI_MODEL || '').trim() ||
    DEFAULT_GEMINI_MODEL;

  let events = [];
  const existingMap = new Map();

  if (args.input) {
    const raw = JSON.parse(await fs.readFile(args.input, 'utf8'));
    events = Array.isArray(raw) ? raw : Array.isArray(raw.events) ? raw.events : [];
    console.log(`ℹ Lade ${events.length} Events aus lokaler Datei: ${args.input}`);
  } else {
    if (!accountId || !apiToken || !databaseId) {
      throw new Error(
        'Cloudflare D1 Credentials fehlen (CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN / CLOUDFLARE_D1_DATABASE_ID).',
      );
    }

    events = await executeD1Query({
      accountId,
      databaseId,
      apiToken,
      sql: `SELECT id, titel, status, country_code, wsdc, pro, beschreibung, highlight, mitgliedschaft, preis
            FROM events
            WHERE lower(status) IN ('aktiv', 'manuell')
            ORDER BY datum ASC, titel ASC;`,
    });

    // Tabelle & Index automatisch idempotent anlegen (kein manueller wrangler/Dashboard-Schritt nötig)
    await executeD1Query({
      accountId,
      databaseId,
      apiToken,
      sql: `CREATE TABLE IF NOT EXISTS event_translations (
              event_id TEXT NOT NULL,
              lang TEXT NOT NULL CHECK (lang IN ('en')),
              beschreibung TEXT NOT NULL DEFAULT '',
              highlight TEXT NOT NULL DEFAULT '',
              mitgliedschaft TEXT NOT NULL DEFAULT '',
              preis TEXT NOT NULL DEFAULT '',
              source_hash TEXT NOT NULL DEFAULT '',
              is_manual INTEGER NOT NULL DEFAULT 0 CHECK (is_manual IN (0, 1)),
              provider TEXT NOT NULL DEFAULT '',
              updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
              PRIMARY KEY (event_id, lang)
            );`,
    });
    await executeD1Query({
      accountId,
      databaseId,
      apiToken,
      sql: `CREATE INDEX IF NOT EXISTS idx_event_translations_lang ON event_translations (lang);`,
    });

    const existingRows = await executeD1Query({
      accountId,
      databaseId,
      apiToken,
      sql: `SELECT event_id, source_hash, is_manual FROM event_translations WHERE lang = 'en';`,
    });
    for (const row of existingRows) {
      existingMap.set(String(row.event_id), {
        sourceHash: String(row.source_hash || ''),
        isManual: Number(row.is_manual || 0) === 1,
      });
    }
    console.log(
      `✓ ${events.length} aktive Events & ${existingMap.size} vorhandene EN-Übersetzungen aus D1 geladen.`,
    );
  }

  const queue = [];
  let skippedManual = 0;
  let skippedUpToDate = 0;
  let skippedEmpty = 0;

  for (const ev of events) {
    const id = String(ev.id || '').trim();
    if (!id) continue;
    if (args.onlyPriority && !isPriorityEvent(ev)) continue;

    const fields = cleanTranslationFields({
      beschreibung: ev.beschreibung,
      highlight: ev.highlight,
      mitgliedschaft: ev.mitgliedschaft,
      preis: ev.preis,
    });
    if (!hasAnyTranslationText(fields)) {
      skippedEmpty += 1;
      continue;
    }

    const sourceHash = await computeTranslationSourceHash(fields);
    const existing = existingMap.get(id);
    if (existing?.isManual && !args.forceManual) {
      skippedManual += 1;
      continue;
    }
    if (!args.force && existing && existing.sourceHash === sourceHash) {
      skippedUpToDate += 1;
      continue;
    }

    queue.push({ id, titel: String(ev.titel || ''), fields, sourceHash });
  }

  const selected = args.limit ? queue.slice(0, args.limit) : queue;
  console.log(
    `ℹ Übersetzungs-Queue: ${selected.length} Events zu übersetzen (gesamt fällig: ${queue.length}, aktuell: ${skippedUpToDate}, manuell geschützt: ${skippedManual}, ohne Text: ${skippedEmpty}).`,
  );

  if (args.dryRun || selected.length === 0) {
    if (args.dryRun) {
      console.log('ℹ Dry-Run aktiv – keine Gemini-Aufrufe und keine D1-Schreibvorgänge.');
    }
    return;
  }

  if (!geminiApiKey) {
    throw new Error('GEMINI_API_KEY fehlt für die Übersetzung.');
  }

  let savedCount = 0;
  let failedBatches = 0;
  const totalBatches = Math.ceil(selected.length / args.batchSize);

  for (let i = 0; i < selected.length; i += args.batchSize) {
    const batch = selected.slice(i, i + args.batchSize);
    const batchIdx = Math.floor(i / args.batchSize) + 1;
    console.log(`→ Batch ${batchIdx}/${totalBatches} (${batch.length} Events) via ${geminiModel}…`);

    try {
      const translatedMap = await callGeminiTranslate({
        apiKey: geminiApiKey,
        model: geminiModel,
        items: batch.map((it) => ({ id: it.id, titel: it.titel, fields: it.fields })),
      });

      for (const item of batch) {
        const tr = translatedMap[item.id];
        if (!tr) {
          console.warn(`  ⚠ Keine Übersetzung für ${item.id} in Gemini-Antwort.`);
          continue;
        }
        await executeD1Query({
          accountId,
          databaseId,
          apiToken,
          sql: `INSERT INTO event_translations (
                  event_id, lang, beschreibung, highlight, mitgliedschaft, preis,
                  source_hash, is_manual, provider, updated_at
                ) VALUES (?, 'en', ?, ?, ?, ?, ?, 0, ?, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
                ON CONFLICT(event_id, lang) DO UPDATE SET
                  beschreibung = excluded.beschreibung,
                  highlight = excluded.highlight,
                  mitgliedschaft = excluded.mitgliedschaft,
                  preis = excluded.preis,
                  source_hash = excluded.source_hash,
                  is_manual = excluded.is_manual,
                  provider = excluded.provider,
                  updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now');`,
          params: [
            item.id,
            tr.beschreibung || '',
            tr.highlight || '',
            tr.mitgliedschaft || '',
            tr.preis || '',
            item.sourceHash,
            `gemini:${geminiModel}`,
          ],
        });
        savedCount += 1;
      }
      console.log(`  ✓ Batch ${batchIdx}/${totalBatches} gespeichert (${savedCount}/${selected.length}).`);
    } catch (err) {
      failedBatches += 1;
      console.error(
        `  ✗ Batch ${batchIdx}/${totalBatches} fehlgeschlagen:`,
        err instanceof Error ? err.message : err,
      );
    }

    // Kurze Pause zwischen Batches gegen Rate-Limits
    if (i + args.batchSize < selected.length) {
      await new Promise((r) => setTimeout(r, 800));
    }
  }

  const remainingMissing = Math.max(0, queue.length - savedCount);
  const coveredAfter = Math.max(0, events.length - skippedEmpty - remainingMissing);
  const eligibleTotal = Math.max(0, events.length - skippedEmpty);
  const coveragePct = eligibleTotal > 0 ? Math.round((coveredAfter / eligibleTotal) * 100) : 100;
  console.log(
    `✓ Fertig: ${savedCount} Übersetzungen in D1 gespeichert, ${failedBatches} fehlgeschlagene Batches · EN-Abdeckung: ${coveredAfter}/${eligibleTotal} (${coveragePct}%).`,
  );
  if (failedBatches > 0 && savedCount === 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('✗ D1-Übersetzung fehlgeschlagen:', err instanceof Error ? err.message : err);
  process.exit(1);
});
